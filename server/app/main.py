import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from slowapi.errors import RateLimitExceeded
from slowapi.middleware import SlowAPIMiddleware
from starlette.exceptions import HTTPException

from app import access
from app.config import settings
from app.db import connect_db
from app.demo import create_demo_accounts
from app.errors import ApiError
from app.lang import LANGUAGES
from app.limiter import limiter
from app.routers import auth, visit_steps, visits, voice
from app.voice import voice_languages

MAX_BODY_BYTES = 200_000


@asynccontextmanager
async def lifespan(_: FastAPI):
    client = await connect_db()  # runs once, when the server starts
    if settings.seed_demo and await create_demo_accounts(replace=False):
        logging.getLogger("ghartak").warning("created the synthetic demo accounts (doctor@demo.test, 9000000001)")
    yield                         # the server handles requests while paused here
    await client.close()          # runs once, when the server stops


app = FastAPI(title="HUMDUM API", version="0.1.0", lifespan=lifespan)
app.state.limiter = limiter


def error(status: int, code: str, detail=None) -> JSONResponse:
    return JSONResponse({"error": code, "detail": detail}, status_code=status)


# ---------- middleware: the LAST one added runs FIRST on each request
@app.middleware("http")
async def limit_body_size(request: Request, call_next):
    # shortcut: trusts Content-Length; a chunked upload without it slips through. Fine for a browser client.
    limit = voice.MAX_AUDIO_BYTES if request.url.path == "/api/voice/listen" else MAX_BODY_BYTES
    if int(request.headers.get("content-length") or 0) > limit:
        return error(413, "BODY_TOO_LARGE", f"Max {limit} bytes")
    return await call_next(request)


app.add_middleware(SlowAPIMiddleware)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.allowed_origin.split(","),
    allow_methods=["GET", "POST", "PATCH", "DELETE"],
    allow_headers=["Content-Type", "Authorization", "X-Captcha-Token", "X-Gemini-Key", "X-Access-Code", "X-Sample-Visit"],
)


# ---------- every error leaves as {"error": CODE, "detail": ...}; patient text is never logged or echoed
@app.exception_handler(ApiError)
async def on_api_error(_: Request, e: ApiError):
    return error(e.status, e.code, e.detail)


@app.exception_handler(RequestValidationError)
async def on_bad_request(_: Request, e: RequestValidationError):
    return error(400, "BAD_REQUEST", [{"loc": x["loc"], "msg": x["msg"]} for x in e.errors()])


@app.exception_handler(RateLimitExceeded)
def on_rate_limit(_: Request, e: RateLimitExceeded):  # must stay plain def: slowapi ignores async handlers
    return error(429, "RATE_LIMITED", "Too many requests. Please wait a minute.")


@app.exception_handler(HTTPException)
async def on_http_error(_: Request, e: HTTPException):
    return error(e.status_code, "NOT_FOUND" if e.status_code == 404 else "HTTP_ERROR", e.detail)


@app.exception_handler(Exception)
async def on_crash(_: Request, e: Exception):
    return error(500, "INTERNAL", type(e).__name__)


# ---------- routes
@app.get("/api/health")
@limiter.exempt
async def health():
    # llmMode "mock" = no Gemini key: the screens show a "demo mode / key not set" notice
    return {"ok": True, "llmMode": settings.ai_mode, "aiKeySet": bool(settings.gemini_api_key),
            "googleClientId": settings.google_client_id,  # public by design: the Google button needs it
            "voiceLanguages": voice_languages(),
            "accessCodeNeeded": bool(settings.access_code)}  # true = the website asks: sample, own key or code


@app.get("/api/languages")
async def languages():
    return {"languages": [{"code": code, **info} for code, info in LANGUAGES.items()]}


app.include_router(access.router)
app.include_router(auth.router)
app.include_router(visits.router)
app.include_router(visit_steps.router)
app.include_router(voice.router)