from pydantic import BaseModel
from typing import Optional, List
from uuid import UUID
from datetime import datetime


class MessageBase(BaseModel):
    content: str
    content_type: str = "text"


class MessageCreate(MessageBase):
    pass


class MessageResponse(MessageBase):
    id: UUID
    session_id: UUID
    sender_type: str
    sender_name: Optional[str] = None
    attachments: Optional[List[dict]] = None
    ai_metadata: Optional[dict] = None
    is_internal: bool
    created_at: datetime

    class Config:
        from_attributes = True


class ChatSessionBase(BaseModel):
    customer_id: Optional[UUID] = None
    channel: str = "web"


class ChatSessionCreate(ChatSessionBase):
    pass


class ChatSessionResponse(ChatSessionBase):
    id: UUID
    status: str
    current_agent: Optional[str] = None
    is_ai_handled: bool
    customer_name: Optional[str] = None
    last_message: Optional[str] = None
    last_message_at: Optional[datetime] = None
    message_count: int = 0
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


class ChatSessionDetailResponse(ChatSessionResponse):
    messages: List[MessageResponse]
    customer_name: Optional[str] = None


class ChatSessionListResponse(BaseModel):
    sessions: List[ChatSessionResponse]
    total: int
