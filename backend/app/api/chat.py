import uuid
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.database import get_db
from app.models.customer import Customer
from app.schemas.chat import (
    ChatSessionCreate,
    ChatSessionResponse,
    ChatSessionDetailResponse,
    ChatSessionListResponse,
)
from app.services.chat_service import (
    create_session,
    get_session,
    get_session_detail,
    list_sessions,
)

router = APIRouter(prefix="/api/chat", tags=["chat"])


@router.post("/sessions", response_model=ChatSessionResponse)
async def create_chat_session(
    session_data: ChatSessionCreate, db: AsyncSession = Depends(get_db)
):
    session = await create_session(db, session_data)
    return session


@router.get("/sessions", response_model=ChatSessionListResponse)
async def list_chat_sessions(
    status: str = None,
    skip: int = 0,
    limit: int = 50,
    db: AsyncSession = Depends(get_db),
):
    return await list_sessions(db, status=status, skip=skip, limit=limit)


@router.get("/sessions/{session_id}", response_model=ChatSessionDetailResponse)
async def get_chat_session(session_id: str, db: AsyncSession = Depends(get_db)):
    try:
        sid = uuid.UUID(session_id)
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid session ID")

    session = await get_session_detail(db, sid)
    if not session:
        raise HTTPException(status_code=404, detail="Chat session not found")

    customer_name = None
    if session.customer_id:
        cust_result = await db.execute(
            select(Customer.name).where(Customer.id == session.customer_id)
        )
        cust_row = cust_result.first()
        if cust_row:
            customer_name = cust_row[0]

    return ChatSessionDetailResponse(
        id=session.id,
        customer_id=session.customer_id,
        channel=session.channel,
        status=session.status,
        current_agent=session.current_agent,
        is_ai_handled=session.is_ai_handled,
        customer_name=customer_name,
        messages=[
            {
                "id": m.id,
                "session_id": m.session_id,
                "sender_type": m.sender_type,
                "sender_name": m.sender_name,
                "content": m.content,
                "content_type": m.content_type,
                "attachments": m.attachments,
                "ai_metadata": m.ai_metadata,
                "is_internal": m.is_internal,
                "created_at": m.created_at,
            }
            for m in session.messages
        ],
        created_at=session.created_at,
        updated_at=session.updated_at,
    )
