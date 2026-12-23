"""Speech in and speech out through Gemini's speech models (same key and client as gemini.py).

transcribe(audio) -> the words exactly as spoken. Verbatim mode only: the "smart" mode may edit what was said.
speak(text)       -> a WAV file. The browser uses this only when the phone has no voice for the language.
Audio and text are never stored in the database and never logged.
"""
import asyncio
import base64
import io
import logging
import re
import wave
from collections import OrderedDict

from google.genai import types

from app import gemini
from app.config import settings
from app.errors import ApiError

LISTEN_S, SPEAK_S = 15, 28  # per model, up to three. A whole care plan takes about 16 s to speak; the browser waits 90 s
CACHE_SIZE = 20  # last spoken sentences kept in memory (about 1 MB each), so a replay costs nothing
log = logging.getLogger("ghartak.voice")
_spoken: OrderedDict[str, bytes] = OrderedDict()


async def _first_that_works(models: str, seconds: int, call):
    """Try each model in the comma-separated list; an ApiError if none answers."""
    if settings.ai_mode != "live":
        raise ApiError(503, "VOICE_UNAVAILABLE", "Voice needs GEMINI_API_KEY on the server.")
    for model in filter(None, (m.strip() for m in models.split(","))):
        try:
            result = await asyncio.wait_for(call(model), seconds)
            if result is not None:
                return result
            log.warning("%s: empty answer", model)
        except ApiError:
            raise
        except Exception as e:  # the SDK's two APIs raise unrelated error classes; any failure means: try the next model
            code = getattr(e, "status_code", None) or getattr(e, "code", "")
            log.warning("%s: %s %s", model, type(e).__name__, code)  # never the message: it may hold patient text
    raise ApiError(503, "VOICE_UNAVAILABLE", "The voice service is busy. Please try again in a minute.")


async def transcribe(audio: bytes, mime_type: str) -> str:
    """Returns "" when nobody spoke."""
    async def call(model: str) -> str:
        answer = await gemini.client().aio.interactions.create(
            model=model,
            input=[{"type": "audio", "data": base64.b64encode(audio).decode(), "mime_type": mime_type}],
            generation_config={"transcription_config": {"mode": {"type": "verbatim"}}},
            api_version="v1beta",  # the transcription models are only there
            store=False,  # patient speech must not be kept in Google's interaction history
        )
        return (answer.output_text or "").strip()

    return await _first_that_works(settings.gemini_model_listen, LISTEN_S, call)


def _as_wav(data: bytes, mime_type: str) -> bytes:
    if data[:4] == b"RIFF":
        return data
    rate = re.search(r"rate=(\d+)", mime_type or "")  # raw 16-bit mono samples: add the WAV header
    out = io.BytesIO()
    with wave.open(out, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(int(rate[1]) if rate else 24000)
        w.writeframes(data)
    return out.getvalue()


async def speak(text: str) -> bytes:
    if text in _spoken:
        _spoken.move_to_end(text)
        return _spoken[text]

    config = types.GenerateContentConfig(
        response_modalities=["AUDIO"],
        http_options=types.HttpOptions(api_version="v1beta", retry_options=types.HttpRetryOptions(attempts=1)),
        speech_config=types.SpeechConfig(voice_config=types.VoiceConfig(
            prebuilt_voice_config=types.PrebuiltVoiceConfig(voice_name="Kore"))))

    async def call(model: str) -> bytes | None:
        answer = await gemini.client().aio.models.generate_content(model=model, contents=text, config=config)
        blob = next((p.inline_data for p in answer.parts or [] if p.inline_data and p.inline_data.data), None)
        return _as_wav(blob.data, blob.mime_type) if blob else None

    audio = await _first_that_works(settings.gemini_model_speak, SPEAK_S, call)
    _spoken[text] = audio
    if len(_spoken) > CACHE_SIZE:
        _spoken.popitem(last=False)
    return audio
