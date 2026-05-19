import uuid
import asyncio
from datetime import datetime
from typing import Dict

import socketio
from sqlalchemy import select

from app.database import async_session_maker
from app.models.customer import Customer
from app.services.chat_service import (
    create_message,
    get_session,
    get_session_detail,
    update_session_agent,
)
from app.services.ticket_service import (
    create_ticket_from_agent,
    get_ticket_for_session,
    serialize_ticket,
)
from app.services.ai_service import stream_response
from app.agents.orchestrator import get_orchestrator, OrchestratorResult
from app.agents.vision import analyze_photo

sio = socketio.AsyncServer(async_mode="asgi", cors_allowed_origins="*")

connected_sessions: Dict[str, str] = {}


async def _build_conversation_history(session_id: uuid.UUID) -> list[dict]:
    async with async_session_maker() as db:
        session_detail = await get_session_detail(db, session_id)
    if not session_detail or not session_detail.messages:
        return []
    history = []
    messages = session_detail.messages[:-1]
    role_map = {
        "customer": "user",
        "ai": "assistant",
        "owner": "assistant",
        "system": "system",
    }
    for msg in messages:
        if msg.content_type != "text":
            continue
        role = role_map.get(msg.sender_type, msg.sender_type)
        history.append({"role": role, "content": msg.content})
    return history[-20:]


async def _build_customer_context(
    session_id: uuid.UUID, customer_id_str: str | None, customer_name: str
) -> dict:
    context = {"name": customer_name}
    async with async_session_maker() as db:
        session = await get_session(db, session_id)
        if session and session.customer_id:
            result = await db.execute(
                select(Customer).where(Customer.id == session.customer_id)
            )
            customer = result.scalar_one_or_none()
            if customer:
                context["customer_id"] = str(customer.id)
                context["name"] = customer.name
                if customer.phone:
                    context["phone"] = customer.phone
                if customer.email:
                    context["email"] = customer.email

    if "customer_id" not in context and customer_id_str:
        context["customer_id"] = customer_id_str

    return context


@sio.event
async def connect(sid, environ):
    print(f"Client connected: {sid}")


@sio.event
async def disconnect(sid, environ):
    print(f"Client disconnected: {sid}")
    session_id_str = connected_sessions.pop(sid, None)
    if session_id_str:
        print(f"Socket {sid} left session {session_id_str}")
        try:
            session_id = uuid.UUID(session_id_str)
            async with async_session_maker() as db:
                session = await get_session(db, session_id)
                if session and session.status == "active":
                    session.status = "closed"
                    session.updated_at = datetime.utcnow()
                    await db.commit()
                    await db.refresh(session)
            await sio.emit(
                "chat:session_update",
                {"session_id": session_id_str, "status": "closed"},
                room="tms",
            )
        except (ValueError, Exception) as e:
            print(f"Error closing session on disconnect: {e}")


@sio.on("tms:join")
async def handle_tms_join(sid, data=None):
    await sio.enter_room(sid, "tms")
    print(f"TMS client joined tms room: {sid}")


@sio.on("chat:join")
async def handle_chat_join(sid, data):
    session_id = data.get("session_id")
    if not session_id:
        return

    customer_id_str = data.get("customer_id")
    customer_name = data.get("customer_name", "Customer")

    connected_sessions[sid] = session_id
    await sio.enter_room(sid, f"session_{session_id}")
    print(f"Client {sid} joined session room: session_{session_id}")

    try:
        session_uuid = uuid.UUID(session_id)
        async with async_session_maker() as db:
            session = await get_session(db, session_uuid)
            if session:
                if customer_id_str and not session.customer_id:
                    try:
                        session.customer_id = uuid.UUID(customer_id_str)
                    except (ValueError, TypeError):
                        pass
                if session.status == "closed":
                    session.status = "active"
                    session.updated_at = datetime.utcnow()
                    await db.commit()
                    print(f"Reopened closed session {session_id}")
                await update_session_agent(
                    db, session_uuid, "router", is_ai_handled=True
                )
    except (ValueError, Exception) as e:
        print(f"Error in chat:join: {e}")

    await sio.emit(
        "chat:joined", {"session_id": session_id, "status": "active"}, room=sid
    )


@sio.on("chat:message")
async def handle_chat_message(sid, data):
    session_id_str = data.get("session_id")
    content = data.get("content", "")
    customer_id_str = data.get("customer_id")
    customer_name = data.get("customer_name", "Customer")

    if not session_id_str or not content:
        return

    try:
        session_id = uuid.UUID(session_id_str)
    except ValueError:
        return

    room = f"session_{session_id_str}"

    async with async_session_maker() as db:
        session = await get_session(db, session_id)
        if not session:
            return

        customer_message = await create_message(
            db,
            session_id=session_id,
            sender_type="customer",
            content=content,
            sender_name=customer_name,
        )

    message_data = {
        "id": str(customer_message.id),
        "session_id": session_id_str,
        "sender_type": "customer",
        "sender_name": customer_name,
        "content": content,
        "content_type": "text",
        "created_at": customer_message.created_at.isoformat(),
    }
    await sio.emit("chat:new_message", message_data, room=room)
    await sio.emit("chat:new_message", message_data, room="tms")

    if session and not session.is_ai_handled:
        return

    conversation_history = await _build_conversation_history(session_id)
    customer_context = await _build_customer_context(
        session_id, customer_id_str, customer_name
    )

    orchestrator = get_orchestrator()

    try:
        result = await asyncio.to_thread(
            lambda: orchestrator(
                conversation_history=conversation_history,
                customer_message=content,
                customer_context=customer_context,
            )
        )
    except Exception as e:
        print(f"Orchestrator error: {e}")
        from app.services.ai_service import get_mock_response

        mock = get_mock_response(content)
        result = OrchestratorResult(
            response=mock["response"],
            agent=mock["agent"],
            intent=mock["intent"],
            confidence=mock["confidence"],
            reasoning=f"Fallback: orchestrator error - {str(e)}",
        )

    agent = result.agent
    intent = result.intent
    confidence = result.confidence
    reasoning = result.reasoning

    agent_info_data = {
        "session_id": session_id_str,
        "agent": agent,
        "intent": intent,
        "confidence": confidence,
    }
    await sio.emit("chat:agent_info", agent_info_data, room=room)
    await sio.emit("chat:agent_info", agent_info_data, room="tms")

    async with async_session_maker() as db:
        await update_session_agent(db, session_id, agent, is_ai_handled=True)

    full_response = ""
    async for token in stream_response(result.response):
        full_response += token
        await sio.emit(
            "chat:response",
            {"session_id": session_id_str, "token": token},
            room=room,
        )

    async with async_session_maker() as db:
        ai_message = await create_message(
            db,
            session_id=session_id,
            sender_type="ai",
            content=full_response,
            sender_name="FirstLine",
            ai_metadata={
                "agent": agent,
                "intent": intent,
                "confidence": confidence,
                "reasoning": reasoning,
            },
        )

    await sio.emit(
        "chat:response_end",
        {
            "session_id": session_id_str,
            "message": {
                "id": str(ai_message.id),
                "session_id": str(session_id),
                "sender_type": "ai",
                "sender_name": "FirstLine",
                "content": full_response,
                "content_type": "text",
                "ai_metadata": {
                    "agent": agent,
                    "intent": intent,
                    "confidence": confidence,
                    "reasoning": reasoning,
                },
                "created_at": ai_message.created_at.isoformat(),
            },
            "agent": agent,
            "intent": intent,
            "confidence": confidence,
        },
        room=room,
    )
    await sio.emit(
        "chat:response_end",
        {
            "session_id": session_id_str,
            "agent": agent,
            "intent": intent,
            "confidence": confidence,
        },
        room="tms",
    )

    if result.needs_ticket and result.ticket_data:
        effective_customer_id = None
        if session and session.customer_id:
            effective_customer_id = session.customer_id
        elif customer_id_str:
            try:
                effective_customer_id = uuid.UUID(customer_id_str)
            except (ValueError, TypeError):
                pass

        if effective_customer_id:
            ticket_info = result.ticket_data
            booking_id = None

            async with async_session_maker() as db:
                try:
                    existing_ticket = await get_ticket_for_session(db, session_id)
                    if existing_ticket:
                        print(
                            f"Ticket already exists for session {session_id}, skipping duplicate"
                        )
                    else:
                        ticket = await create_ticket_from_agent(
                            db=db,
                            session_id=session_id,
                            customer_id=effective_customer_id,
                            ticket_title=ticket_info["ticket_title"],
                            ticket_description=ticket_info["ticket_description"],
                            priority=ticket_info["priority"],
                            category=ticket_info["category"],
                            booking_id=booking_id,
                            ai_summary=reasoning,
                            suggested_resolution=result.response,
                        )

                        await sio.emit(
                            "ticket:new",
                            {
                                **serialize_ticket(ticket),
                                "session_id": str(session_id),
                            },
                            room="tms",
                        )
                except Exception as e:
                    print(f"Error creating ticket: {e}")

    if result.needs_photo:
        await sio.emit(
            "chat:request_photo",
            {
                "session_id": session_id_str,
                "message": "Could you please share a photo of the issue? This will help me assist you better.",
            },
            room=room,
        )


@sio.on("chat:typing")
async def handle_chat_typing(sid, data):
    session_id = data.get("session_id")
    is_typing = data.get("is_typing", False)
    if session_id:
        await sio.emit(
            "chat:typing",
            {"session_id": session_id, "is_typing": is_typing},
            room=f"session_{session_id}",
            skip_sid=sid,
        )


@sio.on("chat:photo")
async def handle_chat_photo(sid, data):
    session_id_str = data.get("session_id")
    file_url = data.get("file_url", "")
    filename = data.get("filename", "")
    content_type = data.get("content_type", "image")
    customer_name = data.get("customer_name", "Customer")
    customer_id_str = data.get("customer_id")

    if not session_id_str:
        return

    try:
        session_id = uuid.UUID(session_id_str)
    except ValueError:
        return

    room = f"session_{session_id_str}"

    async with async_session_maker() as db:
        session = await get_session(db, session_id)
        if not session:
            return

        message = await create_message(
            db,
            session_id=session_id,
            sender_type="customer",
            content=f"Sent a photo: {filename}",
            content_type="image",
            sender_name=customer_name,
            attachments=[{"url": file_url, "type": content_type, "filename": filename}],
        )

    photo_msg_data = {
        "id": str(message.id),
        "session_id": session_id_str,
        "sender_type": "customer",
        "sender_name": customer_name,
        "content": f"Sent a photo: {filename}",
        "content_type": "image",
        "attachments": [{"url": file_url, "type": content_type, "filename": filename}],
        "created_at": message.created_at.isoformat(),
    }
    await sio.emit("chat:new_message", photo_msg_data, room=room)
    await sio.emit("chat:new_message", photo_msg_data, room="tms")

    vision_result = await asyncio.to_thread(analyze_photo, file_url, "")
    vision_analysis = vision_result.get("analysis", "")
    vision_severity = vision_result.get("severity", "unknown")

    conversation_history = await _build_conversation_history(session_id)
    customer_context = await _build_customer_context(
        session_id, customer_id_str, customer_name
    )

    agent_info_photo = {
        "session_id": session_id_str,
        "agent": "resolution",
        "intent": "support_complaint",
        "confidence": 0.90,
    }
    await sio.emit("chat:agent_info", agent_info_photo, room=room)
    await sio.emit("chat:agent_info", agent_info_photo, room="tms")

    async with async_session_maker() as db:
        await update_session_agent(db, session_id, "resolution", is_ai_handled=True)

    orchestrator = get_orchestrator()

    customer_message_for_orchestrator = (
        f"Customer sent a photo: {filename}. "
        f"Vision model analysis of the photo: {vision_analysis}"
    )

    try:
        result = await asyncio.to_thread(
            lambda: orchestrator(
                conversation_history=conversation_history,
                customer_message=customer_message_for_orchestrator,
                customer_context=customer_context,
                vision_context=vision_analysis,
            )
        )
    except Exception as e:
        print(f"Orchestrator error (photo): {e}")
        result = OrchestratorResult(
            response=(
                "Thank you for sharing the photo. I've reviewed it and want to help. "
                "Could you please describe the issue in a bit more detail so I can assist you better?"
            ),
            agent="resolution",
            intent="support_complaint",
            confidence=0.80,
            reasoning=f"Fallback: orchestrator error after vision analysis - {str(e)}",
        )

    agent = result.agent
    intent = result.intent
    confidence = result.confidence
    reasoning = result.reasoning

    full_response = ""
    async for token in stream_response(result.response):
        full_response += token
        await sio.emit(
            "chat:response",
            {"session_id": session_id_str, "token": token},
            room=room,
        )

    ai_metadata = {
        "agent": agent,
        "intent": intent,
        "confidence": confidence,
        "reasoning": reasoning,
        "vision_analysis": vision_analysis,
        "vision_severity": vision_severity,
    }

    async with async_session_maker() as db:
        ai_message = await create_message(
            db,
            session_id=session_id,
            sender_type="ai",
            content=full_response,
            sender_name="FirstLine",
            ai_metadata=ai_metadata,
        )

    response_end_data = {
        "session_id": session_id_str,
        "message": {
            "id": str(ai_message.id),
            "session_id": str(session_id),
            "sender_type": "ai",
            "sender_name": "FirstLine",
            "content": full_response,
            "content_type": "text",
            "ai_metadata": ai_metadata,
            "created_at": ai_message.created_at.isoformat(),
        },
        "agent": agent,
        "intent": intent,
        "confidence": confidence,
    }
    await sio.emit("chat:response_end", response_end_data, room=room)
    await sio.emit(
        "chat:response_end",
        {
            "session_id": session_id_str,
            "agent": agent,
            "intent": intent,
            "confidence": confidence,
        },
        room="tms",
    )

    if result.needs_ticket and result.ticket_data:
        effective_customer_id = None
        if session and session.customer_id:
            effective_customer_id = session.customer_id
        elif customer_id_str:
            try:
                effective_customer_id = uuid.UUID(customer_id_str)
            except (ValueError, TypeError):
                pass

        if effective_customer_id:
            ticket_info = result.ticket_data
            booking_id = None

            async with async_session_maker() as db:
                try:
                    existing_ticket = await get_ticket_for_session(db, session_id)
                    if existing_ticket:
                        print(
                            f"Ticket already exists for session {session_id}, skipping duplicate (photo)"
                        )
                    else:
                        ticket = await create_ticket_from_agent(
                            db=db,
                            session_id=session_id,
                            customer_id=effective_customer_id,
                            ticket_title=ticket_info["ticket_title"],
                            ticket_description=ticket_info["ticket_description"],
                            priority=ticket_info["priority"],
                            category=ticket_info["category"],
                            booking_id=booking_id,
                            ai_summary=f"{reasoning}\n\nVision analysis: {vision_analysis}",
                            suggested_resolution=result.response,
                        )

                        await sio.emit(
                            "ticket:new",
                            {
                                **serialize_ticket(ticket),
                                "session_id": str(session_id),
                            },
                            room="tms",
                        )
                except Exception as e:
                    print(f"Error creating ticket (photo): {e}")


@sio.on("chat:owner_takeover")
async def handle_owner_takeover(sid, data):
    session_id_str = data.get("session_id")
    if not session_id_str:
        return

    try:
        session_id = uuid.UUID(session_id_str)
    except ValueError:
        return

    async with async_session_maker() as db:
        await update_session_agent(db, session_id, "owner", is_ai_handled=False)

    takeover_message = (
        "I'm connecting you with the StayNest team. They'll be with you shortly."
    )

    async with async_session_maker() as db:
        message = await create_message(
            db,
            session_id=session_id,
            sender_type="system",
            content=takeover_message,
            sender_name="System",
        )

    session_update_data = {
        "session_id": session_id_str,
        "status": "active",
        "current_agent": "owner",
        "is_ai_handled": False,
    }
    await sio.emit(
        "chat:session_update", session_update_data, room=f"session_{session_id_str}"
    )
    await sio.emit("chat:session_update", session_update_data, room="tms")

    await sio.emit(
        "chat:response",
        {"session_id": session_id_str, "token": takeover_message},
        room=f"session_{session_id_str}",
    )

    await sio.emit(
        "chat:response_end",
        {
            "session_id": session_id_str,
            "message": {
                "id": str(message.id),
                "session_id": str(session_id),
                "sender_type": "system",
                "sender_name": "System",
                "content": takeover_message,
                "content_type": "text",
                "created_at": message.created_at.isoformat(),
            },
            "agent": "system",
            "intent": "owner_takeover",
            "confidence": 1.0,
        },
        room=f"session_{session_id_str}",
    )


@sio.on("chat:owner_message")
async def handle_owner_message(sid, data):
    session_id_str = data.get("session_id")
    content = data.get("content", "")

    if not session_id_str or not content:
        return

    try:
        session_id = uuid.UUID(session_id_str)
    except ValueError:
        return

    async with async_session_maker() as db:
        session = await get_session(db, session_id)
        if not session:
            return

        message = await create_message(
            db,
            session_id=session_id,
            sender_type="owner",
            content=content,
            sender_name="Owner",
        )

    message_data = {
        "id": str(message.id),
        "session_id": session_id_str,
        "sender_type": "owner",
        "sender_name": "Owner",
        "content": content,
        "content_type": "text",
        "created_at": message.created_at.isoformat(),
    }

    await sio.emit("chat:new_message", message_data, room=f"session_{session_id_str}")
    await sio.emit("chat:new_message", message_data, room="tms")
    await sio.emit(
        "chat:response",
        {"session_id": session_id_str, "token": content},
        room=f"session_{session_id_str}",
    )
    await sio.emit(
        "chat:response_end",
        {
            "session_id": session_id_str,
            "message": message_data,
            "agent": "owner",
            "intent": "owner_message",
            "confidence": 1.0,
        },
        room=f"session_{session_id_str}",
    )


@sio.on("chat:return_to_ai")
async def handle_return_to_ai(sid, data):
    session_id_str = data.get("session_id")
    if not session_id_str:
        return

    try:
        session_id = uuid.UUID(session_id_str)
    except ValueError:
        return

    async with async_session_maker() as db:
        await update_session_agent(db, session_id, "router", is_ai_handled=True)

    return_message = "You're now chatting with FirstLine AI again. How can I help you?"

    async with async_session_maker() as db:
        message = await create_message(
            db,
            session_id=session_id,
            sender_type="system",
            content=return_message,
            sender_name="System",
        )

    return_session_update = {
        "session_id": session_id_str,
        "status": "active",
        "current_agent": "router",
        "is_ai_handled": True,
    }
    await sio.emit(
        "chat:session_update", return_session_update, room=f"session_{session_id_str}"
    )
    await sio.emit("chat:session_update", return_session_update, room="tms")

    await sio.emit(
        "chat:response",
        {"session_id": session_id_str, "token": return_message},
        room=f"session_{session_id_str}",
    )
    await sio.emit(
        "chat:response_end",
        {
            "session_id": session_id_str,
            "message": {
                "id": str(message.id),
                "session_id": str(session_id),
                "sender_type": "system",
                "sender_name": "System",
                "content": return_message,
                "content_type": "text",
                "created_at": message.created_at.isoformat(),
            },
            "agent": "system",
            "intent": "return_to_ai",
            "confidence": 1.0,
        },
        room=f"session_{session_id_str}",
    )
