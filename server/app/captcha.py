"""Human check (Cloudflare Turnstile, free) for sign-in and sign-up. Off until TURNSTILE_SECRET is set."""
import httpx
from fastapi import Request

from app.config import settings
from app.errors import ApiError

VERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify"


async def human_check(request: Request) -> None:
    """Route dependency. The website sends the widget's one-time token in the X-Captcha-Token header."""
    if not settings.turnstile_secret:
        return
    token = request.headers.get("x-captcha-token", "")
    if not token:
        raise ApiError(403, "CAPTCHA_FAILED", "Please complete the human check.")
    try:
        async with httpx.AsyncClient(timeout=10) as http:
            answer = await http.post(VERIFY_URL, data={"secret": settings.turnstile_secret, "response": token})
        passed = answer.json().get("success") is True
    except (httpx.HTTPError, ValueError):
        raise ApiError(503, "CAPTCHA_UNAVAILABLE", "The human check is not reachable. Please try again.")
    if not passed:
        raise ApiError(403, "CAPTCHA_FAILED", "The human check failed or expired. Please try again.")
