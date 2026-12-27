"""The only place that talks to Gemini (LLM_MODE=live).

generate(prompt, Model, tier) -> a validated Model, or an ApiError. Never returns unchecked AI output:
  JSON mode -> Pydantic validation -> on failure ONE retry with the problems listed -> else 502.
Each tier is a list of models (GEMINI_MODEL_FAST / GEMINI_MODEL_STRONG, comma-separated). If a model is
overloaded or too slow, the next one is tried; after the last one, the list starts again until the deadline. The safety checks after this
(safety.py) are code, so they apply whichever model answered.
Patient text is never logged.
"""
import asyncio
import logging
from contextvars import ContextVar
from typing import Literal, TypeVar

import httpx2
from google import genai
from google.genai import errors, types
from pydantic import BaseModel, ValidationError

from app.config import settings
from app.errors import ApiError

T = TypeVar("T", bound=BaseModel)
DEADLINE_S = 27  # per AI call; a step makes at most 3 calls and the browser waits 90 s
PER_MODEL_S = 12  # how long to wait for one model before moving to the next one in the list
ROUND_PAUSE_S = 1.5  # all models busy: overloads often pass within seconds, so wait a little and start the list again
BUSY = {429, 500, 502, 503, 504}  # Gemini is overloaded, out of quota or failing: try the next model
log = logging.getLogger("ghartak.ai")
_client = None
# Set for one request only, by access.py
visitor_client: ContextVar[genai.Client | None] = ContextVar("visitor_client", default=None)
sample_visit: ContextVar[bool] = ContextVar("sample_visit", default=False)


def refused_key_error() -> ApiError:
    return ApiError(403, "AI_KEY_INVALID", "Google did not accept this Gemini key. Please check it, or paste a new one.")


def live() -> bool:
    """Real AI for this request? False = the prepared answers of the demo case."""
    if visitor_client.get():
        return True
    return settings.ai_mode == "live" and not sample_visit.get()


def new_client(key: str) -> genai.Client:
    # attempts=1: no hidden SDK retries; our own deadline and fallback list stay in charge
    return genai.Client(api_key=key, http_options=types.HttpOptions(retry_options=types.HttpRetryOptions(attempts=1)))


def key_refused(e: Exception) -> bool:
    """Google's two APIs report a bad key in different classes. The message is only read here, never logged."""
    code = getattr(e, "code", None) or getattr(e, "status_code", None)
    return code in (401, 403) or (code == 400 and "API_KEY_INVALID" in str(e))


async def check_key(key: str) -> None:
    visitor = new_client(key)
    try:
        await asyncio.wait_for(visitor.aio.models.list(config={"page_size": 1}), 10)
    except Exception as e:
        if key_refused(e):
            raise refused_key_error()
        log.warning("key check: %s", type(e).__name__)
        raise ApiError(503, "AI_UNAVAILABLE", "Could not check the key with Google. Please try again in a minute.")
    finally:
        await visitor.aio.aclose()


def client() -> genai.Client:
    global _client
    if visitor := visitor_client.get():
        return visitor
    if _client is None:
        if not settings.gemini_api_key:
            raise ApiError(503, "AI_UNAVAILABLE", "GEMINI_API_KEY is not set on the server.")
        _client = new_client(settings.gemini_api_key)
    return _client


def models_for(tier: str) -> list[str]:
    raw = settings.gemini_model_strong if tier == "strong" else settings.gemini_model_fast
    return [m.strip() for m in raw.split(",") if m.strip()]


def _problems(e: ValidationError) -> list[str]:
    # field + message only; include_input=False keeps patient text out of the retry note and the logs
    return [f"{'.'.join(map(str, x['loc'])) or 'answer'}: {x['msg']}" for x in e.errors(include_input=False)][:10]


async def generate(prompt: str, model_cls: type[T], tier: Literal["fast", "strong"], system: str) -> T:
    models = models_for(tier)
    config = types.GenerateContentConfig(system_instruction=system, response_mime_type="application/json", temperature=0)
    loop = asyncio.get_running_loop()
    deadline = loop.time() + DEADLINE_S
    text, i, fixes_left, last_failure = prompt, 0, 1, "busy"

    while True:
        time_left = deadline - loop.time()
        if time_left < 2:
            break
        model, is_last = models[i], i == len(models) - 1
        try:
            response = await asyncio.wait_for(
                client().aio.models.generate_content(model=model, contents=text, config=config),
                timeout=time_left if is_last else min(time_left, PER_MODEL_S))
        except asyncio.TimeoutError:
            log.warning("gemini %s: too slow", model)
            last_failure = "slow"
            if is_last:
                break
            i += 1
            continue
        except httpx2.TransportError as e:  # the connection dropped (httpx2 is what google-genai uses)
            log.warning("gemini %s: %s", model, type(e).__name__)
            last_failure = "busy"
            if is_last:
                await asyncio.sleep(ROUND_PAUSE_S)
            i = (i + 1) % len(models)
            continue
        except errors.APIError as e:
            log.warning("gemini %s: HTTP %s", model, e.code)
            if visitor_client.get() and key_refused(e):
                raise refused_key_error()
            last_failure = "busy"
            if e.code == 429 and len(models) > 1:  # out of quota: asking this model again now is useless
                models.pop(i)
                i %= len(models)
                continue
            if e.code in BUSY - {429}:
                if is_last:
                    await asyncio.sleep(ROUND_PAUSE_S)
                i = (i + 1) % len(models)
                continue
            raise ApiError(503, "AI_UNAVAILABLE", f"The AI service is busy or failing ({e.code}). Please try again in a minute.")

        try:
            result = model_cls.model_validate_json(response.text or "")
            log.info("gemini %s answered %s", model, model_cls.__name__)
            return result
        except ValidationError as e:
            problems = _problems(e)
            log.warning("gemini %s: invalid %s (%d problems)", model, model_cls.__name__, len(problems))
            if fixes_left == 0:
                raise ApiError(502, "AI_OUTPUT_INVALID", "The AI gave an unusable answer twice. Please try again.")
            fixes_left -= 1  # retry the same model once, telling it what to fix
            text = (f"{prompt}\n\nYour previous answer did not match the schema. "
                    "Answer again with the whole JSON object, fixing exactly these problems:\n- " + "\n- ".join(problems))

    if last_failure == "slow":
        raise ApiError(504, "AI_TIMEOUT", "The AI took too long. Please try again.")
    raise ApiError(503, "AI_UNAVAILABLE", "The AI service is busy. Please try again in a minute.")
