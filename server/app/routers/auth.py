import secrets

from fastapi import APIRouter, Depends, Request
from pymongo.errors import DuplicateKeyError

from app.auth import check_secret, current_user, hash_secret, public, session
from app.errors import ApiError
from app.lang import LANGUAGES
from app.limiter import limiter
from app.models import Doctor, Patient, now
from app.schemas import Login, RegisterDoctor, RegisterPatient

router = APIRouter(prefix="/api", tags=["auth"])

CODE_LETTERS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"  # no 0/O or 1/I: easy to read off a door sign


def check_languages(*codes: str) -> None:
    for code in codes:
        if code not in LANGUAGES:
            raise ApiError(400, "UNKNOWN_LANGUAGE", f"'{code}' is not a supported language")


@router.post("/auth/register/doctor", status_code=201)
async def register_doctor(body: RegisterDoctor):
    check_languages(body.preferred_language, *body.languages)
    fields = body.model_dump(exclude={"password", "email"})
    for _ in range(5):  # a random doctor code can collide; try a new one
        code = "DR-" + "".join(secrets.choice(CODE_LETTERS) for _ in range(4))
        try:
            doctor = await Doctor(**fields, email=body.email.lower(), password_hash=hash_secret(body.password), doctor_code=code).insert()
            return session(doctor)
        except DuplicateKeyError as e:
            if "email" in (e.details or {}).get("keyPattern", {}):
                raise ApiError(409, "ALREADY_REGISTERED", "This email already has an account.")
    raise ApiError(500, "INTERNAL", "Could not create a doctor code. Try again.")


@router.post("/auth/register/patient", status_code=201)
async def register_patient(body: RegisterPatient):
    check_languages(body.language)
    fields = body.model_dump(exclude={"pin", "consent"})
    try:
        patient = await Patient(**fields, pin_hash=hash_secret(body.pin), consent_at=now()).insert()
    except DuplicateKeyError:
        raise ApiError(409, "ALREADY_REGISTERED", "This phone number already has an account.")
    return session(patient)


@router.post("/auth/login")
@limiter.limit("5/minute")  # a 4-digit PIN must not be guessable by trying fast
async def login(request: Request, body: Login):
    if body.role == "doctor":
        user = await Doctor.find_one(Doctor.email == body.login.strip().lower())
        hashed = user.password_hash if user else None
    else:
        user = await Patient.find_one(Patient.phone == body.login.strip())
        hashed = user.pin_hash if user else None
    if not hashed or not check_secret(body.secret, hashed):
        raise ApiError(401, "WRONG_LOGIN", "Phone/email or PIN/password is wrong.")  # same message: don't reveal which
    return session(user)


@router.get("/me")
async def me(user: Doctor | Patient = Depends(current_user)):
    return public(user)