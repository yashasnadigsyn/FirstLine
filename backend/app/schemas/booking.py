from pydantic import BaseModel, PlainSerializer
from typing import Optional, Annotated
from uuid import UUID
from datetime import datetime
from decimal import Decimal

from app.schemas.room import RoomTypeResponse
from app.schemas.customer import CustomerResponse

DecimalFloat = Annotated[
    Decimal,
    PlainSerializer(lambda v: float(v) if v is not None else None, return_type=float)
]


class BookingBase(BaseModel):
    customer_id: UUID
    room_type_id: UUID
    monthly_rent: DecimalFloat
    security_deposit: Optional[DecimalFloat] = None
    total: DecimalFloat
    check_in_date: Optional[datetime] = None
    check_out_date: Optional[datetime] = None


class BookingCreate(BookingBase):
    total: Optional[DecimalFloat] = None


class BookingResponse(BookingBase):
    id: UUID
    booking_number: str
    status: str
    created_at: datetime

    class Config:
        from_attributes = True


class BookingDetailResponse(BookingResponse):
    room_type: Optional[RoomTypeResponse] = None
    customer: Optional[CustomerResponse] = None
