from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from uuid import UUID

from app.database import get_db
from app.models import RoomType
from app.schemas import RoomTypeCreate, RoomTypeResponse, RoomTypeUpdate

router = APIRouter(prefix="/api/rooms", tags=["rooms"])


@router.get("", response_model=list[RoomTypeResponse])
async def list_rooms(
    property_name: str = None,
    category: str = None,
    max_rent: float = None,
    db: AsyncSession = Depends(get_db)
):
    query = select(RoomType)
    if property_name:
        query = query.where(RoomType.property_name == property_name)
    if category:
        query = query.where(RoomType.category == category)
    if max_rent:
        query = query.where(RoomType.monthly_rent <= max_rent)
    result = await db.execute(query)
    rooms = result.scalars().all()
    return rooms


@router.get("/{room_id}", response_model=RoomTypeResponse)
async def get_room(room_id: UUID, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(RoomType).where(RoomType.id == room_id))
    room = result.scalar_one_or_none()
    if not room:
        raise HTTPException(status_code=404, detail="Room type not found")
    return room


@router.post("", response_model=RoomTypeResponse)
async def create_room(room: RoomTypeCreate, db: AsyncSession = Depends(get_db)):
    db_room = RoomType(
        name=room.name,
        description=room.description,
        property_name=room.property_name,
        property_address=room.property_address,
        category=room.category,
        monthly_rent=room.monthly_rent,
        security_deposit=room.security_deposit,
        capacity=room.capacity,
        amenities=room.amenities,
        furnishing_type=room.furnishing_type,
        floor_area_sqft=room.floor_area_sqft,
        available_from=room.available_from,
        image_url=room.image_url,
        available=room.available,
    )
    db.add(db_room)
    await db.commit()
    await db.refresh(db_room)
    return db_room


@router.put("/{room_id}", response_model=RoomTypeResponse)
async def update_room(
    room_id: UUID,
    room_update: RoomTypeUpdate,
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(RoomType).where(RoomType.id == room_id))
    room = result.scalar_one_or_none()
    if not room:
        raise HTTPException(status_code=404, detail="Room type not found")

    update_data = room_update.model_dump(exclude_unset=True)
    for key, value in update_data.items():
        setattr(room, key, value)

    await db.commit()
    await db.refresh(room)
    return room


@router.delete("/{room_id}", status_code=204)
async def delete_room(room_id: UUID, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(RoomType).where(RoomType.id == room_id))
    room = result.scalar_one_or_none()
    if not room:
        raise HTTPException(status_code=404, detail="Room type not found")

    await db.delete(room)
    await db.commit()
    return None
