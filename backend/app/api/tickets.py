from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from uuid import UUID

from app.database import get_db
from app.models import Ticket
from app.models.customer import Customer
from app.schemas import TicketCreate, TicketResponse, TicketUpdate
from app.services.ticket_service import serialize_ticket
from app.websocket.chat_handler import sio

router = APIRouter(prefix="/api/tickets", tags=["tickets"])


@router.get("", response_model=list[TicketResponse])
async def list_tickets(
    status: str = Query(None, description="Filter by status"),
    priority: str = Query(None, description="Filter by priority"),
    category: str = Query(None, description="Filter by category"),
    customer_id: UUID = Query(None, description="Filter by customer"),
    skip: int = 0,
    limit: int = 50,
    db: AsyncSession = Depends(get_db),
):
    query = select(Ticket)
    if status:
        query = query.where(Ticket.status == status)
    if priority:
        query = query.where(Ticket.priority == priority)
    if category:
        query = query.where(Ticket.category == category)
    if customer_id:
        query = query.where(Ticket.customer_id == customer_id)
    query = query.order_by(Ticket.created_at.desc()).offset(skip).limit(limit)
    result = await db.execute(query)
    tickets = result.scalars().all()

    ticket_responses = []
    for ticket in tickets:
        customer_name = None
        if ticket.customer_id:
            cust_result = await db.execute(
                select(Customer.name).where(Customer.id == ticket.customer_id)
            )
            cust_row = cust_result.first()
            if cust_row:
                customer_name = cust_row[0]
        ticket_responses.append(
            TicketResponse(
                id=ticket.id,
                session_id=ticket.session_id,
                customer_id=ticket.customer_id,
                booking_id=ticket.booking_id,
                subject=ticket.subject,
                description=ticket.description,
                priority=ticket.priority,
                category=ticket.category,
                status=ticket.status,
                resolution=ticket.resolution,
                ai_summary=ticket.ai_summary,
                suggested_resolution=ticket.suggested_resolution,
                owner_notes=ticket.owner_notes,
                customer_name=customer_name,
                created_at=ticket.created_at,
                updated_at=ticket.updated_at,
            )
        )
    return ticket_responses


@router.get("/{ticket_id}", response_model=TicketResponse)
async def get_ticket(ticket_id: UUID, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(Ticket).where(Ticket.id == ticket_id))
    ticket = result.scalar_one_or_none()
    if not ticket:
        raise HTTPException(status_code=404, detail="Ticket not found")
    return ticket


@router.patch("/{ticket_id}", response_model=TicketResponse)
async def update_ticket(
    ticket_id: UUID,
    ticket_update: TicketUpdate,
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(Ticket).where(Ticket.id == ticket_id))
    ticket = result.scalar_one_or_none()
    if not ticket:
        raise HTTPException(status_code=404, detail="Ticket not found")

    update_data = ticket_update.model_dump(exclude_unset=True)
    for key, value in update_data.items():
        setattr(ticket, key, value)

    await db.commit()
    await db.refresh(ticket)

    customer_name = None
    if ticket.customer_id:
        cust_result = await db.execute(
            select(Customer.name).where(Customer.id == ticket.customer_id)
        )
        cust_row = cust_result.first()
        if cust_row:
            customer_name = cust_row[0]

    ticket_data = {
        **serialize_ticket(ticket),
        "customer_name": customer_name,
    }
    await sio.emit("ticket:updated", ticket_data, room="tms")

    return ticket


@router.post("/{ticket_id}/reply", response_model=TicketResponse)
async def reply_to_ticket(
    ticket_id: UUID,
    reply: dict,
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(Ticket).where(Ticket.id == ticket_id))
    ticket = result.scalar_one_or_none()
    if not ticket:
        raise HTTPException(status_code=404, detail="Ticket not found")

    owner_notes = reply.get("owner_notes")
    if owner_notes:
        existing = ticket.owner_notes or ""
        ticket.owner_notes = (
            f"{existing}\n{owner_notes}".strip() if existing else owner_notes
        )

    status = reply.get("status")
    if status:
        ticket.status = status

    resolution = reply.get("resolution")
    if resolution:
        ticket.resolution = resolution

    await db.commit()
    await db.refresh(ticket)

    customer_name = None
    if ticket.customer_id:
        cust_result = await db.execute(
            select(Customer.name).where(Customer.id == ticket.customer_id)
        )
        cust_row = cust_result.first()
        if cust_row:
            customer_name = cust_row[0]

    ticket_data = {
        **serialize_ticket(ticket),
        "customer_name": customer_name,
    }
    await sio.emit("ticket:updated", ticket_data, room="tms")

    return ticket
