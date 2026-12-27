import os

# Must run before the app is imported: tests use their own database and a throwaway secret.
os.environ["DB_NAME"] = "ghartak_test"
os.environ["JWT_SECRET"] = "test-only-secret-" + "x" * 32
os.environ["LLM_MODE"] = "mock"  # tests never call a real AI
os.environ["GOOGLE_CLIENT_ID"] = os.environ["TURNSTILE_SECRET"] = os.environ["AZURE_SPEECH_KEY"] = os.environ["ACCESS_CODE"] = ""  # ignore the developer's own .env

import pytest
from fastapi.testclient import TestClient
from pymongo import MongoClient

from app.config import settings


@pytest.fixture(scope="session")
def client():
    MongoClient(settings.mongodb_uri).drop_database(settings.db_name)
    from app.main import app
    with TestClient(app) as c:  # "with" runs the startup (DB connect) and shutdown hooks
        yield c
    MongoClient(settings.mongodb_uri).drop_database(settings.db_name)