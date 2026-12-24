import secrets

from fastapi import APIRouter, Depends, Request
from pymongo.errors import DuplicateKeyError

from app.auth import check_secret, current_user, hash_secret, public, session
from app.captcha import human_check
from app.config import settings
from app.errors import ApiError
from app.google_login import google_user
from app.lang import LANGUAGES
from app.limiter import limiter
from app.models import Doctor, Patient, Visit, now
from app.schemas import GoogleLogin, LanguageIn, Login, RegisterDoctor, RegisterPatient
from app.visits import require_patient, save

router = APIRouter(prefix="/api", tags=["auth"])

CODE_LETTERS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"  # no 0/O or 1/I: easy to read off a door sign


def check_languages(*codes: str) -> None:
    for code in codes:
        if code not in LANGUAGES:
            raise ApiError(400, "UNKNOWN_LANGUAGE", f"'{code}' is not a supported language")


@router.post("/auth/google")
@limiter.limit("20/minute")
async def login_with_google(request: Request, body: GoogleLogin):
    """Signs in an existing account. A new person gets NO_ACCOUNT and continues on the sign-up form with the same credential."""
    person = await google_user(body.credential)
    model = Doctor if body.role == "doctor" else Patient
    user = await model.find_one(model.google_sub == person.sub)
    if user:
        return session(user)
    if model is Doctor and await Doctor.find_one(Doctor.email == person.email):
        # Not linked silently: that old account's email was never checked, so someone else may have made it.
        raise ApiError(409, "ALREADY_REGISTERED", "This email already has an account. Please sign in with its password.")
    other = Patient if model is Doctor else Doctor
    raise ApiError(404, "NO_ACCOUNT", {
        "name": person.name, "email": person.email,
        # they may have picked the wrong tab; safe to say, Google just proved who they are
        "otherRole": ("patient" if other is Patient else "doctor") if await other.find_one(other.google_sub == person.sub) else None})


@router.post("/auth/register/doctor", status_code=201, dependencies=[Depends(human_check)])
async def register_doctor(body: RegisterDoctor):
    check_languages(body.preferred_language, *body.languages)
    fields = body.model_dump(exclude={"password", "email", "google_credential"})
    if body.google_credential:
        person = await google_user(body.google_credential)
        if existing := await Doctor.find_one(Doctor.google_sub == person.sub):
            return session(existing)  # Google proved who this is: sign in, don't make a second account
        fields |= {"email": person.email, "google_sub": person.sub}
    elif settings.google_client_id:  # an email typed by hand proves nothing
        raise ApiError(400, "GOOGLE_REQUIRED", "Doctors create their account with Google, so we know the email is real.")
    elif body.email and body.password:
        fields |= {"email": body.email.lower(), "password_hash": hash_secret(body.password)}
    else:
        raise ApiError(400, "BAD_REQUEST", "Email and password are required.")
    for _ in range(5):  # a random doctor code can collide; try a new one
        code = "DR-" + "".join(secrets.choice(CODE_LETTERS) for _ in range(4))
        try:
            doctor = await Doctor(**fields, doctor_code=code).insert()
            return session(doctor)
        except DuplicateKeyError as e:
            if "email" in (e.details or {}).get("keyPattern", {}):
                raise ApiError(409, "ALREADY_REGISTERED", "This email already has an account.")
    raise ApiError(500, "INTERNAL", "Could not create a doctor code. Try again.")


@router.post("/auth/register/patient", status_code=201, dependencies=[Depends(human_check)])
async def register_patient(body: RegisterPatient):
    check_languages(body.language)
    fields = body.model_dump(exclude={"pin", "consent", "google_credential"})
    if body.google_credential:
        person = await google_user(body.google_credential)
        if existing := await Patient.find_one(Patient.google_sub == person.sub):
            return session(existing)
        fields["google_sub"] = person.sub
    elif body.pin:
        fields["pin_hash"] = hash_secret(body.pin)
    else:
        raise ApiError(400, "BAD_REQUEST", "Choose a PIN or use Google.")
    try:
        patient = await Patient(**fields, consent_at=now()).insert()
    except DuplicateKeyError:
        raise ApiError(409, "ALREADY_REGISTERED", "This phone number already has an account. Sign in the way you did the first time: "
                       "with the same Google account, or with your PIN.")
    return session(patient)


@router.post("/auth/login", dependencies=[Depends(human_check)])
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


@router.patch("/me/language")
async def change_language(body: LanguageIn, patient: Patient = Depends(require_patient)):
    """The patient switches language. Visits without a plan yet follow; an existing plan stays in the language the doctor approved."""
    check_languages(body.language)
    patient.language = body.language
    await patient.save()
    async for visit in Visit.find(Visit.patient_id == patient.id, {"status": {"$in": ["waiting", "summary_ready", "in_consultation"]}}):
        if visit.patient_language == body.language:
            continue
        visit.patient_language = body.language
        if visit.status == "waiting":  # not confirmed yet: the read-back must be made again in the new language
            visit.intake.readback = visit.intake.insufficient_message = None
        await save(visit)
    return public(patient)
