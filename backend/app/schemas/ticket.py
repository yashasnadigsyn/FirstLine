from pydantic import BaseModel
from typing import Optional
from uuid import UUID
from datetime import datetime


class TicketBase(BaseModel):
    subject: str
    description: Optional[str] = None
    priority: str = "normal"
    category: Optional[str] = None


class TicketCreate(TicketBase):
    session_id: UUID
    customer_id: UUID
    booking_id: Optional[UUID] = None


class TicketUpdate(BaseModel):
    status: Optional[str] = None
    priority: Optional[str] = None
    resolution: Optional[str] = None
    owner_notes: Optional[str] = None


class TicketResponse(TicketBase):
    id: UUID
    session_id: UUID
    customer_id: UUID
    booking_id: Optional[UUID] = None
    status: str
    resolution: Optional[str] = None
    ai_summary: Optional[str] = None
    suggested_resolution: Optional[str] = None
    owner_notes: Optional[str] = None
    customer_name: Optional[str] = None
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True
