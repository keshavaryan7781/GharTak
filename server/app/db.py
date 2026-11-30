from beanie import init_beanie
from pymongo import AsyncMongoClient

from app.config import settings
from app.models import Doctor, Patient, Visit


async def connect_db() -> AsyncMongoClient:
    client = AsyncMongoClient(settings.mongodb_uri, tz_aware=True)
    await init_beanie(database=client[settings.db_name], document_models=[Doctor, Patient, Visit])
    return client