import asyncio
import json
import sys
import os
from pathlib import Path
from datetime import datetime

sys.path.append(str(Path(__file__).resolve().parents[1]))

from decimal import Decimal

from app.database import async_session_maker, engine, Base
from app.models import RoomType, KnowledgeBase, Customer, Booking
from app.agents.lm import generate_embedding


async def seed_room_types(session):
    rooms_file = Path(__file__).parent / "room_types.json"
    with open(rooms_file) as f:
        rooms_data = json.load(f)

    for room_data in rooms_data:
        available_from = room_data.get("available_from")
        if available_from:
            available_from = datetime.strptime(available_from, "%Y-%m-%d").date()

        room = RoomType(
            name=room_data["name"],
            description=room_data.get("description"),
            property_name=room_data.get("property_name"),
            property_address=room_data.get("property_address"),
            category=room_data.get("category"),
            monthly_rent=room_data["monthly_rent"],
            security_deposit=room_data.get("security_deposit"),
            capacity=room_data.get("capacity"),
            amenities=room_data.get("amenities"),
            furnishing_type=room_data.get("furnishing_type"),
            floor_area_sqft=room_data.get("floor_area_sqft"),
            available_from=available_from,
            image_url=room_data.get("image_url"),
            available=room_data.get("available", True),
        )
        session.add(room)

    await session.commit()
    print(f"Seeded {len(rooms_data)} room types")


async def seed_knowledge_base(session):
    policies_file = Path(__file__).parent / "policies.json"
    faq_file = Path(__file__).parent / "faq.json"
    property_kb_file = Path(__file__).parent / "property_knowledge.json"

    with open(policies_file) as f:
        policies_data = json.load(f)

    with open(faq_file) as f:
        faq_data = json.load(f)

    with open(property_kb_file) as f:
        property_kb_data = json.load(f)

    all_entries = policies_data + faq_data + property_kb_data

    for entry in all_entries:
        embedding_text = f"{entry['title']}: {entry['content']}"
        embedding = generate_embedding(embedding_text)

        kb_entry = KnowledgeBase(
            category=entry["category"],
            title=entry["title"],
            content=entry["content"],
            kb_metadata=entry.get("metadata"),
            embedding=embedding,
        )
        session.add(kb_entry)

    await session.commit()
    print(f"Seeded {len(all_entries)} knowledge base entries (with embeddings)")


async def seed_customers_and_bookings(session):
    customers_file = Path(__file__).parent / "customers_bookings.json"
    with open(customers_file) as f:
        customers_data = json.load(f)

    room_map = {}
    result = await session.execute(RoomType.__table__.select())
    for row in result:
        room_map[row.name] = row.id

    customer_count = 0
    booking_count = 0

    for customer_data in customers_data:
        customer = Customer(
            name=customer_data["name"],
            email=customer_data.get("email"),
            phone=customer_data.get("phone"),
        )
        session.add(customer)
        await session.flush()
        customer_count += 1

        for booking_data in customer_data.get("bookings", []):
            room_id = room_map.get(booking_data["room_name"])
            if room_id is None:
                print(
                    f"  WARNING: Room '{booking_data['room_name']}' not found, skipping booking"
                )
                continue

            check_in = booking_data.get("check_in_date")
            check_out = booking_data.get("check_out_date")
            if check_in:
                check_in = datetime.strptime(check_in, "%Y-%m-%d").date()
            if check_out:
                check_out = datetime.strptime(check_out, "%Y-%m-%d").date()

            monthly_rent = Decimal(str(booking_data["monthly_rent"]))
            security_deposit = Decimal(str(booking_data["security_deposit"]))
            total = security_deposit + monthly_rent

            booking = Booking(
                booking_number=booking_data["booking_number"],
                customer_id=customer.id,
                room_type_id=room_id,
                status=booking_data.get("status", "confirmed"),
                monthly_rent=monthly_rent,
                security_deposit=security_deposit,
                total=total,
                check_in_date=check_in,
                check_out_date=check_out,
            )
            session.add(booking)
            booking_count += 1

    await session.commit()
    print(f"Seeded {customer_count} customers and {booking_count} bookings")


async def main():
    async with engine.begin() as conn:
        # Drop all tables with CASCADE to handle old schema remnants
        await conn.execute(
            __import__("sqlalchemy").text(
                "DROP TABLE IF EXISTS order_items, orders, products CASCADE"
            )
        )
        await conn.run_sync(Base.metadata.drop_all)
        await conn.execute(
            __import__("sqlalchemy").text("CREATE EXTENSION IF NOT EXISTS vector")
        )
        await conn.run_sync(Base.metadata.create_all)

    async with async_session_maker() as session:
        await seed_room_types(session)
        await seed_customers_and_bookings(session)
        await seed_knowledge_base(session)

    print("Seeding complete!")


if __name__ == "__main__":
    asyncio.run(main())
