from pydantic import BaseModel, PlainSerializer
from typing import Optional
from uuid import UUID
from datetime import datetime
from decimal import Decimal
from typing import Annotated

DecimalFloat = Annotated[
    Decimal,
    PlainSerializer(lambda v: float(v) if v is not None else None, return_type=float)
]


class RoomTypeBase(BaseModel):
    name: str
    description: Optional[str] = None
    property_name: Optional[str] = None
    property_address: Optional[str] = None
    category: Optional[str] = None
    monthly_rent: DecimalFloat
    security_deposit: Optional[DecimalFloat] = None
    capacity: Optional[int] = None
    amenities: Optional[dict] = None
    furnishing_type: Optional[str] = None
    floor_area_sqft: Optional[int] = None
    available_from: Optional[datetime] = None
    image_url: Optional[str] = None
    available: bool = True


class RoomTypeCreate(RoomTypeBase):
    pass


class RoomTypeUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    property_name: Optional[str] = None
    property_address: Optional[str] = None
    category: Optional[str] = None
    monthly_rent: Optional[DecimalFloat] = None
    security_deposit: Optional[DecimalFloat] = None
    capacity: Optional[int] = None
    amenities: Optional[dict] = None
    furnishing_type: Optional[str] = None
    floor_area_sqft: Optional[int] = None
    available_from: Optional[datetime] = None
    image_url: Optional[str] = None
    available: Optional[bool] = None


class RoomTypeResponse(RoomTypeBase):
    id: UUID
    created_at: datetime

    class Config:
        from_attributes = True
