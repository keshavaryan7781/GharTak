"""Who pays for the AI? Matters only on a public site, where ACCESS_CODE is set. The website sends one of:
  X-Gemini-Key: <key>     the visitor's own key, used for this one request; never stored and never logged
  X-Access-Code: <code>   people we invited: the server's own key
  X-Sample-Visit: 1       prepared answers, only between the two sample accounts, never in a real person's visit
ACCESS_CODE empty = no gate: everyone uses the server's key.
"""
import re
import secrets

from fastapi import APIRouter, Depends, Request

from app import gemini
from app.auth import current_user
from app.config import settings
from app.demo import DOCTOR_EMAIL, PATIENT_PHONE
from app.errors import ApiError
from app.limiter import limiter
from app.mock_ai import demo
from app.models import Doctor, Patient, Visit
from app.visits import visit_for

router = APIRouter(prefix="/api", tags=["AI access"])


def sample_only() -> ApiError:
    return ApiError(403, "SAMPLE_ONLY", "Ready-made answers work only between the sample patient and the sample doctor. "
                                        "For your own visit, use a Gemini key or an access code.")


def visitor_key(request: Request) -> str:
    key = request.headers.get("x-gemini-key", "").strip()
    if key and not re.fullmatch(r"[\w.\-]{20,200}", key, re.ASCII):
        raise gemini.refused_key_error()
    return key


def check_code(request: Request) -> None:
    code = request.headers.get("x-access-code", "").strip()
    if not secrets.compare_digest(code.encode(), settings.access_code.encode()):
        raise ApiError(403, "ACCESS_CODE_WRONG", "This access code is not right. Please check it.")


async def ai_access(request: Request, user: Doctor | Patient = Depends(current_user)):
    """Route dependency for every AI and voice call."""
    key = visitor_key(request)
    if key:
        client = gemini.new_client(key)
        gemini.visitor_client.set(client)  # each request has its own context, so no other request can see this
        try:
            yield
        finally:
            await client.aio.aclose()
        return
    if request.headers.get("x-sample-visit"):
        if (user.email if isinstance(user, Doctor) else user.phone) not in (DOCTOR_EMAIL, PATIENT_PHONE):
            raise sample_only()
        gemini.sample_visit.set(True)
    elif settings.access_code:
        if not request.headers.get("x-access-code"):
            raise ApiError(403, "AI_KEY_NEEDED", "Please choose how to use the AI first.")
        check_code(request)
    yield


async def visit_ai_access(visit: Visit = Depends(visit_for), _: None = Depends(ai_access)) -> None:
    """The same for a visit's steps. The sample patient with a real doctor (or the reverse) gets no prepared answers."""
    if gemini.sample_visit.get():
        doctor, patient = await Doctor.get(visit.doctor_id), await Patient.get(visit.patient_id)
        if not (doctor and patient and doctor.email == DOCTOR_EMAIL and patient.phone == PATIENT_PHONE):
            raise sample_only()


@router.post("/ai-access")
@limiter.limit("10/minute")
async def check_ai_access(request: Request):
    """The popup asks: does this key or code work? Listing models is free, so checking a key costs its owner nothing."""
    key = visitor_key(request)
    if key:
        await gemini.check_key(key)
    elif settings.access_code:
        check_code(request)
    return {"ok": True}


@router.get("/sample")
async def sample_texts():
    """What the sample patient and doctor say, for the 'Use the sample words' button."""
    return {"story": demo()["storyTranscript"], "dictation": demo()["doctorDictation"], "recall": demo()["quickCheckTranscripts"]}
