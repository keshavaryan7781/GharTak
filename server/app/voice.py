"""Speech in through Gemini; speech out through Azure Speech (14 languages), then Gemini (every language).

transcribe(audio) -> the words exactly as spoken. Verbatim mode only: the "smart" mode may edit what was said.
speak(text, lang) -> MP3 from Azure, or WAV from Gemini when Azure has no key, no voice for the language, or fails.
Audio and text are never stored in the database and never logged.
"""
import asyncio
import base64
import io
import logging
import re
import wave
from collections import OrderedDict
from xml.sax.saxutils import escape

import httpx
from google.genai import types

from app import gemini
from app.config import settings
from app.errors import ApiError

LISTEN_S, SPEAK_S = 15, 28  # per model, up to three. A whole care plan takes about 16 s to speak; the browser waits 90 s
CACHE_SIZE = 20  # last spoken sentences kept in memory (about 1 MB each), so a replay costs nothing
log = logging.getLogger("ghartak.voice")
_spoken: OrderedDict[tuple[str, str], bytes] = OrderedDict()

AZURE_VOICES = {
    "en": "en-IN-NeerjaNeural", "bn": "bn-IN-TanishaaNeural", "hi": "hi-IN-SwaraNeural", "as": "as-IN-YashicaNeural",
    "gu": "gu-IN-DhwaniNeural", "kn": "kn-IN-SapnaNeural", "ml": "ml-IN-SobhanaNeural", "mr": "mr-IN-AarohiNeural",
    "ne": "ne-NP-HemkalaNeural", "or": "or-IN-SubhasiniNeural", "pa": "pa-IN-VaaniNeural", "ta": "ta-IN-PallaviNeural",
    "te": "te-IN-ShrutiNeural", "ur": "ur-IN-GulNeural"}

# Heard in tests on 2026-12-25: the Assamese voice says "650 mg" like 150, the Bengali and Nepali voices garble "mg".
# Digits and units in the patient's own script are said correctly. Only the sound changes, never the text on screen.
SAY = {
    "as": ("০১২৩৪৫৬৭৮৯", {"mg": "মিলিগ্ৰাম", "mcg": "মাইক্ৰ'গ্ৰাম", "ml": "মিলিলিটাৰ", "g": "গ্ৰাম"}),
    "bn": ("০১২৩৪৫৬৭৮৯", {"mg": "মিলিগ্রাম", "mcg": "মাইক্রোগ্রাম", "ml": "মিলিলিটার", "g": "গ্রাম"}),
    "ne": ("०१२३४५६७८९", {"mg": "मिलिग्राम", "mcg": "माइक्रोग्राम", "ml": "मिलिलिटर", "g": "ग्राम"}),
}


def _as_spoken(text: str, lang: str) -> str:
    if lang not in SAY:
        return text
    digits, units = SAY[lang]
    text = re.sub(r"(\d)\s*(mcg|mg|ml|g)(?![A-Za-z])", lambda m: f"{m[1]} {units[m[2].lower()]}", text, flags=re.I)
    return text.translate(str.maketrans("0123456789", digits))


def voice_languages() -> list[str]:
    """Languages where the website should ask the server first, instead of using the device's own voice."""
    return list(AZURE_VOICES) if settings.azure_speech_key else []


async def _first_that_works(models: str, seconds: int, call):
    """Try each model in the comma-separated list; an ApiError if none answers."""
    if not gemini.live():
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
            if gemini.visitor_client.get() and gemini.key_refused(e):
                raise gemini.refused_key_error()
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


async def _azure(text: str, lang: str) -> bytes | None:
    """None = no key, no voice for this language, or Azure failed (free limit: 20 a minute, 500,000 letters a month)."""
    name = AZURE_VOICES.get(lang)
    if not (settings.azure_speech_key and name):
        return None
    ssml = (f"<speak version='1.0' xml:lang='{name[:5]}'><voice name='{name}'>"
            f"<prosody rate='-8%'>{escape(_as_spoken(text, lang))}</prosody></voice></speak>")
    try:
        async with httpx.AsyncClient(timeout=10) as http:
            answer = await http.post(
                f"https://{settings.azure_speech_region}.tts.speech.microsoft.com/cognitiveservices/v1",
                content=ssml.encode(), headers={
                    "Ocp-Apim-Subscription-Key": settings.azure_speech_key, "Content-Type": "application/ssml+xml",
                    "X-Microsoft-OutputFormat": "audio-24khz-48kbitrate-mono-mp3", "User-Agent": "speech-client"})
    except httpx.HTTPError as e:
        log.warning("azure: %s", type(e).__name__)
        return None
    if answer.status_code != 200 or not answer.content:
        log.warning("azure: %s, %d bytes", answer.status_code, len(answer.content))
        return None
    return answer.content


async def speak(text: str, lang: str = "") -> bytes:
    lang = lang.lower().split("-")[0]
    key = (lang, text)
    if key in _spoken:
        _spoken.move_to_end(key)
        return _spoken[key]

    config = types.GenerateContentConfig(
        response_modalities=["AUDIO"],
        http_options=types.HttpOptions(api_version="v1beta", retry_options=types.HttpRetryOptions(attempts=1)),
        speech_config=types.SpeechConfig(voice_config=types.VoiceConfig(
            prebuilt_voice_config=types.PrebuiltVoiceConfig(voice_name="Kore"))))

    async def call(model: str) -> bytes | None:
        answer = await gemini.client().aio.models.generate_content(model=model, contents=text, config=config)
        blob = next((p.inline_data for p in answer.parts or [] if p.inline_data and p.inline_data.data), None)
        return _as_wav(blob.data, blob.mime_type) if blob else None

    audio = await _azure(text, lang) or await _first_that_works(settings.gemini_model_speak, SPEAK_S, call)
    _spoken[key] = audio
    if len(_spoken) > CACHE_SIZE:
        _spoken.popitem(last=False)
    return audio
