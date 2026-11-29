from pathlib import Path
from typing import Literal

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict

SERVER_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = SERVER_DIR / "data"
CONTRACT_DIR = SERVER_DIR.parent / "contract"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=SERVER_DIR / ".env", extra="ignore")

    llm_mode: Literal["live", "mock"] = "mock"
    gemini_api_key: str = ""
    gemini_model_fast: str = "gemini-3.5-flash-lite"
    gemini_model_strong: str = "gemini-3.8-flash"
    allowed_origin: str = "http://localhost:5173"  # comma-separated for several
    mongodb_uri: str = "mongodb://localhost:27017"
    db_name: str = "ghartak"
    jwt_secret: str = Field(min_length=32)  # no default on purpose: the server refuses to start without one
    token_days: int = 30  # patients use the app at home for weeks


settings = Settings()