from fastapi import APIRouter

from app.api import (
    customers,
    rooms,
    bookings,
    chat,
    upload,
    tickets,
    knowledge,
    analytics,
)

api_router = APIRouter()

api_router.include_router(customers.router)
api_router.include_router(rooms.router)
api_router.include_router(bookings.router)
api_router.include_router(chat.router)
api_router.include_router(upload.router)
api_router.include_router(tickets.router)
api_router.include_router(knowledge.router)
api_router.include_router(analytics.router)
