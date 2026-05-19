from pydantic_settings import BaseSettings
from typing import List
import os


class Settings(BaseSettings):
    DATABASE_URL: str = (
        "postgresql+asyncpg://firstline:firstline@localhost:5432/firstline"
    )
    DATABASE_URL_SYNC: str = "postgresql://firstline:firstline@localhost:5432/firstline"

    OPENAI_API_KEY: str = ""
    EMBEDDING_MODEL: str = "openai/text-embedding-3-small"
    EMBEDDING_API_BASE: str = "https://openrouter.ai/api/v1"

    OPENROUTER_API_KEY: str = ""
    OPENROUTER_BASE_URL: str = "https://openrouter.ai/api/v1"
    OPENROUTER_MODEL_ROUTER: str = "meta-llama/llama-3.1-8b-instruct"
    OPENROUTER_MODEL_RESOLUTION: str = "meta-llama/llama-3.2-11b-vision-instruct"
    OPENROUTER_MODEL_VISION: str = "meta-llama/llama-3.2-11b-vision-instruct"

    CORS_ORIGINS: List[str] = ["http://localhost:5173", "http://localhost:1420"]

    BACKEND_HOST: str = "0.0.0.0"
    BACKEND_PORT: int = 8000

    UPLOAD_DIR: str = os.path.join(
        os.path.dirname(os.path.dirname(__file__)), "uploads"
    )

    class Config:
        env_file = ".env"
        case_sensitive = True


settings = Settings()

os.makedirs(settings.UPLOAD_DIR, exist_ok=True)
