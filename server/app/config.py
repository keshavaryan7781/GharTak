import logging
import secrets
from pathlib import Path
from typing import Literal

from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

SERVER_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = SERVER_DIR / "data"
CONTRACT_DIR = SERVER_DIR.parent / "contract"


class Settings(BaseSettings):
    # Every value has a safe default: the app must start with no .env file and no keys (hackathon rule).
    model_config = SettingsConfigDict(env_file=SERVER_DIR / ".env", extra="ignore")

    llm_mode: Literal["auto", "live", "mock"] = "auto"  # auto: real Gemini if a key is set, else demo answers
    gemini_api_key: str = ""
    # Comma-separated fallback lists: the next model is tried when one is busy (see gemini.py).
    gemini_model_fast: str = "gemini-3.1-flash-lite,gemini-3.5-flash-lite"
    gemini_model_strong: str = "gemini-3.1-flash-lite,gemini-3.8-flash,gemini-3.5-flash-lite"
    # Speech models, same rule. Listening = speech to text, speaking = text to speech.
    gemini_model_listen: str = "gemini-transcribe-1,gemini-3.5-transcribe"
    gemini_model_speak: str = "gemini-3.8-flash-lite-tts,gemini-3.8-flash-tts,gemini-3.1-flash-tts-preview"
    # Azure Speech (free tier F0): the same voice on every phone and computer. Empty key = off, see voice.py.
    azure_speech_key: str = ""
    azure_speech_region: str = "centralindia"
    allowed_origin: str = "http://localhost:5173,http://localhost:3000"  # comma-separated for several
    mongodb_uri: str = "mongodb://localhost:27017"
    db_name: str = "ghartak"
    jwt_secret: str = Field("", validate_default=True)
    token_days: int = 30  # patients use the app at home for weeks
    google_client_id: str = ""  # Sign in with Google (not a secret); empty = email/password sign-up for doctors
    turnstile_secret: str = ""  # Cloudflare Turnstile secret key; empty = no human check at sign-in
    access_code: str = ""  # public site: only visitors with this code use our Gemini key (access.py); empty = everyone
    seed_demo: bool = False  # create the synthetic demo accounts at startup if they don't exist

    @field_validator("jwt_secret")
    @classmethod
    def secret_or_random(cls, value: str) -> str:
        if not value:
            logging.getLogger("ghartak").warning(
                "JWT_SECRET not set: using a random one, so logins reset when the server restarts")
            return secrets.token_urlsafe(48)
        if len(value) < 32:
            raise ValueError("JWT_SECRET must be at least 32 characters")
        return value

    @field_validator("access_code")
    @classmethod
    def long_enough(cls, value: str) -> str:
        value = value.strip()
        if value and (len(value) < 10 or not value.isascii()):
            raise ValueError("ACCESS_CODE must be at least 10 plain letters or digits")
        return value

    @property
    def ai_mode(self) -> Literal["live", "mock"]:
        """What the app actually uses. 'live' without a key answers 'AI_UNAVAILABLE: key not set'."""
        if self.llm_mode == "auto":
            return "live" if self.gemini_api_key else "mock"
        return self.llm_mode


settings = Settings()
