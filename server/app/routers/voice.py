"""Voice for every screen: the mic button (listen) and the Play button's voice (speak)."""
from fastapi import APIRouter, Depends, Request, Response

from app import gemini, voice
from app.access import ai_access
from app.errors import ApiError
from app.limiter import limiter
from app.schemas import SpeakIn

router = APIRouter(prefix="/api/voice", tags=["voice"], dependencies=[Depends(ai_access)])

MAX_AUDIO_BYTES = 3_000_000  # the mic button stops at 90 seconds, which is well under this
AUDIO_TYPES = {"audio/webm": "audio/webm", "audio/ogg": "audio/ogg", "audio/mp4": "audio/m4a",  # Safari records mp4
               "audio/m4a": "audio/m4a", "audio/wav": "audio/wav", "audio/mpeg": "audio/mp3"}


@router.post("/listen")
@limiter.limit("15/minute")
async def listen(request: Request):
    """Body: the recording itself (not JSON). Answers {"text"}, "" if no speech was heard."""
    if gemini.sample_visit.get():
        raise ApiError(403, "SAMPLE_ONLY", "The sample cannot listen. Use the sample words, or choose a Gemini key or an access code.")
    mime_type = AUDIO_TYPES.get(request.headers.get("content-type", "").split(";")[0].strip().lower())
    if mime_type is None:
        raise ApiError(415, "BAD_AUDIO", f"Send one of: {', '.join(AUDIO_TYPES)}")
    audio = await request.body()
    if not audio:
        raise ApiError(400, "BAD_AUDIO", "The recording is empty.")
    return {"text": await voice.transcribe(audio, mime_type)}


@router.post("/speak")
@limiter.limit("20/minute")
async def speak(request: Request, body: SpeakIn):
    audio = await voice.speak(body.text.strip(), body.lang)
    return Response(audio, media_type="audio/wav" if audio[:4] == b"RIFF" else "audio/mpeg")
