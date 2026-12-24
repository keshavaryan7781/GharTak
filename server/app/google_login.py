"""Sign in with Google: checks the signed note (ID token) that Google's button gives the website.
Off until GOOGLE_CLIENT_ID is set. Google never tells us the person's password."""
import asyncio

import requests
from google.auth.exceptions import GoogleAuthError, TransportError
from google.auth.transport.requests import Request
from google.oauth2 import id_token
from pydantic import BaseModel

from app.config import settings
from app.errors import ApiError


class GoogleUser(BaseModel):
    sub: str  # Google's permanent id for this person; the email address can change
    email: str
    name: str = ""


async def google_user(credential: str) -> GoogleUser:
    if not settings.google_client_id:
        raise ApiError(503, "GOOGLE_OFF", "Google sign-in is not set up on this server.")

    def check() -> dict:  # signature, expiry, issuer, and that the note was made for OUR app
        with requests.Session() as http:
            return id_token.verify_oauth2_token(credential, Request(http), settings.google_client_id, clock_skew_in_seconds=10)

    try:
        claims = await asyncio.to_thread(check)
    except TransportError:
        raise ApiError(503, "GOOGLE_UNAVAILABLE", "Google could not be reached. Please try again.")
    except (ValueError, GoogleAuthError):
        raise ApiError(401, "GOOGLE_REJECTED", "Google sign-in failed or expired. Please try again.")
    if claims.get("email_verified") is not True:
        raise ApiError(401, "GOOGLE_REJECTED", "Google has not verified this email address.")
    return GoogleUser(sub=claims["sub"], email=claims["email"].lower(), name=claims.get("name", ""))
