import uuid
from typing import Optional

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.ticket import Ticket


async def get_ticket_for_session(
    db: AsyncSession, session_id: uuid.UUID
) -> Optional[Ticket]:
    result = await db.execute(
        select(Ticket)
        .where(Ticket.session_id == session_id)
        .order_by(Ticket.created_at.desc())
    )
    return result.scalar_one_or_none()


async def create_ticket_from_agent(
    db: AsyncSession,
    session_id: uuid.UUID,
    customer_id: uuid.UUID,
    ticket_title: str,
    ticket_description: str,
    priority: str,
    category: str,
    booking_id: Optional[uuid.UUID] = None,
    ai_summary: Optional[str] = None,
    suggested_resolution: Optional[str] = None,
) -> Ticket:
    ticket = Ticket(
        session_id=session_id,
        customer_id=customer_id,
        booking_id=booking_id,
        subject=ticket_title,
        description=ticket_description,
        priority=priority,
        category=category,
        status="open",
        ai_summary=ai_summary,
        suggested_resolution=suggested_resolution,
    )
    db.add(ticket)
    await db.commit()
    await db.refresh(ticket)
    return ticket


def serialize_ticket(ticket: Ticket) -> dict:
    return {
        "id": str(ticket.id),
        "session_id": str(ticket.session_id),
        "customer_id": str(ticket.customer_id),
        "booking_id": str(ticket.booking_id) if ticket.booking_id else None,
        "subject": ticket.subject,
        "description": ticket.description,
        "priority": ticket.priority,
        "category": ticket.category,
        "status": ticket.status,
        "resolution": ticket.resolution,
        "ai_summary": ticket.ai_summary,
        "suggested_resolution": ticket.suggested_resolution,
        "owner_notes": ticket.owner_notes,
        "created_at": ticket.created_at.isoformat(),
        "updated_at": ticket.updated_at.isoformat(),
    }
