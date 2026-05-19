from pydantic import BaseModel
from typing import Optional
from datetime import datetime


class RecentMessage(BaseModel):
    id: str
    session_id: str
    sender_type: str
    content: str
    created_at: datetime
    customer_name: Optional[str] = None


class DashboardStatsResponse(BaseModel):
    open_tickets: int
    urgent_tickets: int
    high_tickets: int
    normal_tickets: int
    low_tickets: int
    avg_resolution_time_hours: Optional[float] = None
    total_tickets_today: int
    resolved_tickets_today: int
    active_chat_sessions: int
    recent_tickets: list[dict]
    recent_messages: list[RecentMessage]
