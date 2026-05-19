import socketio
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from app.config import settings
from app.database import engine, Base
from app.api import api_router


def create_app() -> FastAPI:
    app = FastAPI(title="StayNest API", version="1.0.0")

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.CORS_ORIGINS,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    app.include_router(api_router)

    return app


app = create_app()

from app.websocket.chat_handler import sio

# Use `uvicorn app.main:asgi_app` to start with Socket.IO support.
# The ASGIApp wraps both Socket.IO and FastAPI, routing
# /socket.io/ requests to the Socket.IO server
# and everything else to FastAPI.
asgi_app = socketio.ASGIApp(sio, app)


@app.on_event("startup")
async def startup():
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)


@app.get("/health")
async def health():
    return {"status": "healthy"}


app.mount("/uploads", StaticFiles(directory=settings.UPLOAD_DIR), name="uploads")
