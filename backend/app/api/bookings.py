from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from sqlalchemy.orm import selectinload
from uuid import UUID
from datetime import datetime
import random

from app.database import get_db
from app.models import Booking, RoomType, Customer
from app.schemas import BookingCreate, BookingResponse, BookingDetailResponse

router = APIRouter(prefix="/api", tags=["bookings"])


def generate_booking_number() -> str:
    year = datetime.utcnow().year
    random_part = random.randint(1000, 9999)
    return f"SN-{year}-{random_part:04d}"


@router.post("/bookings", response_model=BookingResponse)
async def create_booking(booking: BookingCreate, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(Customer).where(Customer.id == booking.customer_id))
    customer = result.scalar_one_or_none()
    if not customer:
        raise HTTPException(status_code=404, detail="Customer not found")

    result = await db.execute(select(RoomType).where(RoomType.id == booking.room_type_id))
    room_type = result.scalar_one_or_none()
    if not room_type:
        raise HTTPException(status_code=404, detail="Room type not found")

    total = (booking.security_deposit or 0) + (booking.monthly_rent or 0)

    db_booking = Booking(
        booking_number=generate_booking_number(),
        customer_id=booking.customer_id,
        room_type_id=booking.room_type_id,
        status="confirmed",
        monthly_rent=booking.monthly_rent,
        security_deposit=booking.security_deposit,
        total=total,
        check_in_date=booking.check_in_date,
        check_out_date=booking.check_out_date,
    )
    db.add(db_booking)
    await db.commit()
    await db.refresh(db_booking)
    return db_booking


@router.get("/customers/{customer_id}/bookings", response_model=list[BookingResponse])
async def get_customer_bookings(customer_id: UUID, db: AsyncSession = Depends(get_db)):
    result = await db.execute(
        select(Booking)
        .where(Booking.customer_id == customer_id)
        .order_by(Booking.created_at.desc())
    )
    bookings = result.scalars().all()
    return bookings


@router.get("/bookings/{booking_id}", response_model=BookingDetailResponse)
async def get_booking(booking_id: UUID, db: AsyncSession = Depends(get_db)):
    result = await db.execute(
        select(Booking)
        .options(selectinload(Booking.room_type), selectinload(Booking.customer))
        .where(Booking.id == booking_id)
    )
    booking = result.scalar_one_or_none()
    if not booking:
        raise HTTPException(status_code=404, detail="Booking not found")
    return booking
