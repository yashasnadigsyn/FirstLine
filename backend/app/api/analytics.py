from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, case, and_
from datetime import datetime, timedelta

from app.database import get_db
from app.models import Ticket, ChatSession, Message
from app.schemas.analytics import DashboardStatsResponse, RecentMessage

router = APIRouter(prefix="/api/analytics", tags=["analytics"])


@router.get("/dashboard", response_model=DashboardStatsResponse)
async def get_dashboard_stats(db: AsyncSession = Depends(get_db)):
    now = datetime.utcnow()
    today_start = now.replace(hour=0, minute=0, second=0, microsecond=0)

    open_tickets_count = await db.execute(
        select(func.count(Ticket.id)).where(
            Ticket.status.in_(["open", "in_progress", "waiting"])
        )
    )
    open_tickets = open_tickets_count.scalar() or 0

    priority_counts = await db.execute(
        select(Ticket.priority, func.count(Ticket.id))
        .where(Ticket.status.in_(["open", "in_progress", "waiting"]))
        .group_by(Ticket.priority)
    )
    priority_map = dict(priority_counts.all())

    resolved_today_count = await db.execute(
        select(func.count(Ticket.id)).where(
            and_(
                Ticket.status.in_(["resolved", "closed"]),
                Ticket.updated_at >= today_start,
            )
        )
    )
    resolved_today = resolved_today_count.scalar() or 0

    total_today_count = await db.execute(
        select(func.count(Ticket.id)).where(Ticket.created_at >= today_start)
    )
    total_today = total_today_count.scalar() or 0

    avg_resolution = await db.execute(
        select(
            func.avg(
                func.extract("epoch", Ticket.updated_at - Ticket.created_at) / 3600
            )
        ).where(
            and_(
                Ticket.status.in_(["resolved", "closed"]),
                Ticket.resolution.isnot(None),
            )
        )
    )
    avg_resolution_hours = avg_resolution.scalar()
    avg_resolution_hours = float(avg_resolution_hours) if avg_resolution_hours else None

    active_sessions_count = await db.execute(
        select(func.count(ChatSession.id)).where(ChatSession.status == "active")
    )
    active_sessions = active_sessions_count.scalar() or 0

    recent_tickets_result = await db.execute(
        select(Ticket).order_by(Ticket.created_at.desc()).limit(5)
    )
    recent_tickets = recent_tickets_result.scalars().all()
    recent_tickets_data = [
        {
            "id": str(t.id),
            "session_id": str(t.session_id),
            "customer_id": str(t.customer_id),
            "booking_id": str(t.booking_id) if t.booking_id else None,
            "subject": t.subject,
            "description": t.description,
            "priority": t.priority,
            "category": t.category,
            "status": t.status,
            "resolution": t.resolution,
            "ai_summary": t.ai_summary,
            "suggested_resolution": t.suggested_resolution,
            "owner_notes": t.owner_notes,
            "created_at": t.created_at.isoformat() if t.created_at else None,
            "updated_at": t.updated_at.isoformat() if t.updated_at else None,
        }
        for t in recent_tickets
    ]

    recent_messages_result = await db.execute(
        select(Message).order_by(Message.created_at.desc()).limit(5)
    )
    recent_messages = recent_messages_result.scalars().all()
    recent_messages_data = [
        RecentMessage(
            id=str(m.id),
            session_id=str(m.session_id),
            sender_type=m.sender_type,
            content=m.content[:100],
            created_at=m.created_at,
            customer_name=m.sender_name,
        )
        for m in recent_messages
    ]

    return DashboardStatsResponse(
        open_tickets=open_tickets,
        urgent_tickets=priority_map.get("urgent", 0),
        high_tickets=priority_map.get("high", 0),
        normal_tickets=priority_map.get("normal", 0),
        low_tickets=priority_map.get("low", 0),
        avg_resolution_time_hours=avg_resolution_hours,
        total_tickets_today=total_today,
        resolved_tickets_today=resolved_today,
        active_chat_sessions=active_sessions,
        recent_tickets=recent_tickets_data,
        recent_messages=recent_messages_data,
    )
