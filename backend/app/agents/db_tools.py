import json
import re
from sqlalchemy import create_engine, text
from sqlalchemy.orm import sessionmaker, Session

from app.config import settings

_sync_engine = None
_SyncSession = None


def _get_sync_engine():
    global _sync_engine
    if _sync_engine is None:
        _sync_engine = create_engine(settings.DATABASE_URL_SYNC, echo=False)
    return _sync_engine


def _get_sync_session() -> Session:
    global _SyncSession
    if _SyncSession is None:
        engine = _get_sync_engine()
        _SyncSession = sessionmaker(bind=engine)
    return _SyncSession()


STATIC_SQL_PATTERN = re.compile(
    r"\b(INSERT|UPDATE|DELETE|DROP|ALTER|CREATE|TRUNCATE|EXEC|EXECUTE)\b",
    re.IGNORECASE,
)


def validate_read_only(sql: str) -> bool:
    stripped = sql.strip().rstrip(";").strip()
    if not stripped.upper().startswith("SELECT"):
        return False
    if STATIC_SQL_PATTERN.search(stripped):
        return False
    return True


def execute_readonly_query(sql: str) -> list[dict]:
    if not validate_read_only(sql):
        raise ValueError(
            f"Query rejected - only SELECT queries are allowed. Got: {sql[:100]}"
        )

    session = _get_sync_session()
    try:
        result = session.execute(text(sql))
        rows = result.fetchall()
        columns = result.keys()

        records = []
        for row in rows:
            record = {}
            for col, val in zip(columns, row):
                if hasattr(val, "isoformat"):
                    val = val.isoformat()
                elif isinstance(val, bytes):
                    val = val.decode("utf-8", errors="replace")
                record[col] = val
            records.append(record)

        return records
    except Exception:
        session.rollback()
        raise
    finally:
        session.close()


def lookup_customer(phone: str) -> str:
    """Look up a customer by their phone number. Returns customer details
    including their ID, name, email, and phone number.

    Args:
        phone: The customer's phone number (e.g., '+919876543210')
    """
    sql = """
        SELECT id, name, email, phone, created_at
        FROM customers
        WHERE phone = :phone
        LIMIT 1
    """
    session = _get_sync_session()
    try:
        result = session.execute(text(sql), {"phone": phone})
        row = result.fetchone()
        if row:
            columns = result.keys()
            record = dict(zip(columns, row))
            for key, val in record.items():
                if hasattr(val, "isoformat"):
                    record[key] = val.isoformat()
            return json.dumps(record, default=str)
        return "Customer not found."
    except Exception:
        session.rollback()
        return f"Error looking up customer."
    finally:
        session.close()


def lookup_booking(customer_id: str) -> str:
    """Look up bookings for a customer by their customer ID.
    Returns booking details including booking number, status, total, room type, and dates.

    Args:
        customer_id: The customer's UUID
    """
    sql = """
        SELECT b.id, b.booking_number, b.status, b.total, b.monthly_rent, b.security_deposit,
               b.check_in_date, b.check_out_date, b.created_at,
               r.name as room_name, r.property_name
        FROM bookings b
        JOIN room_types r ON b.room_type_id = r.id
        WHERE b.customer_id = :customer_id
        ORDER BY b.created_at DESC
        LIMIT 5
    """
    session = _get_sync_session()
    try:
        result = session.execute(text(sql), {"customer_id": customer_id})
        bookings = []
        columns = result.keys()
        for row in result.fetchall():
            record = dict(zip(columns, row))
            for key, val in record.items():
                if hasattr(val, "isoformat"):
                    record[key] = val.isoformat()
            bookings.append(record)

        if not bookings:
            return "No bookings found for this customer."

        return json.dumps(bookings, default=str, indent=2)
    except Exception:
        session.rollback()
        return f"Error looking up bookings."
    finally:
        session.close()


def search_rooms(query: str) -> str:
    """Search for room types by category, amenities, property name, or rent range.
    Returns matching rooms with their details including amenities, pricing, and property info.

    Args:
        query: Room category, amenities, property name, or rent range to search for
              (e.g., 'single', 'wifi', 'Koramangala', 'furnished', 'studio')
    """
    query_lower = query.lower()
    extra_conditions = ""
    params = {
        "name_pattern": f"%{query}%",
        "category_pattern": f"%{query}%",
        "property_pattern": f"%{query}%",
        "desc_pattern": f"%{query}%",
    }

    amenity_keywords = {
        "wifi": "amenities->>'wifi' = 'true'",
        "ac": "amenities->>'ac' = 'true'",
        "meals": "amenities->>'meals' = 'true'",
        "laundry": "amenities->>'laundry' = 'true'",
        "housekeeping": "amenities->>'housekeeping' = 'true'",
        "parking": "amenities->>'parking' = 'true'",
    }

    for keyword, condition in amenity_keywords.items():
        if keyword in query_lower:
            extra_conditions = f" OR ({condition})"
            break

    sql = f"""
        SELECT id, name, description, property_name, property_address, category,
               monthly_rent, security_deposit, capacity, amenities,
               furnishing_type, floor_area_sqft, available_from, available
        FROM room_types
        WHERE available = TRUE
        AND (
            name ILIKE :name_pattern
            OR category ILIKE :category_pattern
            OR property_name ILIKE :property_pattern
            OR description ILIKE :desc_pattern
            {extra_conditions}
        )
        ORDER BY name
        LIMIT 10
    """
    session = _get_sync_session()
    try:
        result = session.execute(text(sql), params)
        rooms = []
        columns = result.keys()
        for row in result.fetchall():
            record = dict(zip(columns, row))
            for key, val in record.items():
                if hasattr(val, "isoformat"):
                    record[key] = val.isoformat()
            rooms.append(record)

        if not rooms:
            return f"No rooms found matching '{query}'."

        return json.dumps(rooms, default=str, indent=2)
    except Exception:
        session.rollback()
        return f"Error searching rooms."
    finally:
        session.close()
