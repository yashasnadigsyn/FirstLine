import uuid
from datetime import datetime
from typing import Optional
from sqlalchemy import select, func, exists
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.models.chat import ChatSession, Message
from app.models.customer import Customer
from app.schemas.chat import (
    ChatSessionCreate,
    ChatSessionResponse,
    ChatSessionDetailResponse,
    MessageCreate,
    MessageResponse,
    ChatSessionListResponse,
)


async def create_session(
    db: AsyncSession, session_data: ChatSessionCreate
) -> ChatSession:
    session = ChatSession(
        customer_id=session_data.customer_id,
        channel=session_data.channel,
        status="active",
        current_agent=None,
        is_ai_handled=True,
    )
    db.add(session)
    await db.commit()
    await db.refresh(session)
    return session


async def get_session(db: AsyncSession, session_id: uuid.UUID) -> Optional[ChatSession]:
    result = await db.execute(select(ChatSession).where(ChatSession.id == session_id))
    return result.scalar_one_or_none()


async def get_session_detail(
    db: AsyncSession, session_id: uuid.UUID
) -> Optional[ChatSession]:
    result = await db.execute(
        select(ChatSession)
        .options(selectinload(ChatSession.messages))
        .options(selectinload(ChatSession.customer))
        .where(ChatSession.id == session_id)
    )
    return result.scalar_one_or_none()


async def list_sessions(
    db: AsyncSession,
    status: Optional[str] = None,
    skip: int = 0,
    limit: int = 50,
) -> ChatSessionListResponse:
    has_messages = exists(
        select(Message.id).where(Message.session_id == ChatSession.id)
    )

    query = (
        select(ChatSession).where(has_messages).order_by(ChatSession.updated_at.desc())
    )
    if status:
        query = query.where(ChatSession.status == status)
    query = query.offset(skip).limit(limit)

    result = await db.execute(query)
    sessions = result.scalars().all()

    count_query = select(func.count()).select_from(ChatSession).where(has_messages)
    if status:
        count_query = count_query.where(ChatSession.status == status)
    count_result = await db.execute(count_query)
    total = count_result.scalar() or 0

    session_responses = []
    for session in sessions:
        customer_name = None
        if session.customer_id:
            cust_result = await db.execute(
                select(Customer.name).where(Customer.id == session.customer_id)
            )
            row = cust_result.first()
            if row:
                customer_name = row[0]

        last_message = None
        last_message_at = None
        msg_result = await db.execute(
            select(Message.content, Message.created_at)
            .where(Message.session_id == session.id)
            .order_by(Message.created_at.desc())
            .limit(1)
        )
        msg_row = msg_result.first()
        if msg_row:
            last_message = msg_row[0]
            last_message_at = msg_row[1]

        msg_count_result = await db.execute(
            select(func.count())
            .select_from(Message)
            .where(Message.session_id == session.id)
        )
        message_count = msg_count_result.scalar() or 0

        session_responses.append(
            ChatSessionResponse(
                id=session.id,
                customer_id=session.customer_id,
                channel=session.channel,
                status=session.status,
                current_agent=session.current_agent,
                is_ai_handled=session.is_ai_handled,
                customer_name=customer_name,
                last_message=last_message,
                last_message_at=last_message_at,
                message_count=message_count,
                created_at=session.created_at,
                updated_at=session.updated_at,
            )
        )

    return ChatSessionListResponse(sessions=session_responses, total=total)


async def close_session(
    db: AsyncSession, session_id: uuid.UUID
) -> Optional[ChatSession]:
    session = await get_session(db, session_id)
    if session:
        session.status = "closed"
        session.updated_at = datetime.utcnow()
        await db.commit()
        await db.refresh(session)
    return session


async def create_message(
    db: AsyncSession,
    session_id: uuid.UUID,
    sender_type: str,
    content: str,
    content_type: str = "text",
    sender_name: Optional[str] = None,
    attachments: Optional[list] = None,
    ai_metadata: Optional[dict] = None,
    is_internal: bool = False,
) -> Message:
    message = Message(
        session_id=session_id,
        sender_type=sender_type,
        sender_name=sender_name,
        content=content,
        content_type=content_type,
        attachments=attachments,
        ai_metadata=ai_metadata,
        is_internal=is_internal,
    )
    db.add(message)
    await db.commit()
    await db.refresh(message)
    return message


async def update_session_agent(
    db: AsyncSession,
    session_id: uuid.UUID,
    agent: str,
    is_ai_handled: bool = True,
) -> Optional[ChatSession]:
    session = await get_session(db, session_id)
    if session:
        session.current_agent = agent
        session.is_ai_handled = is_ai_handled
        session.updated_at = datetime.utcnow()
        await db.commit()
        await db.refresh(session)
    return session
