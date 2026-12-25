from typing import Literal

from pydantic import BaseModel, ConfigDict, Field
from pydantic.alias_generators import to_camel


class Camel(BaseModel):
    # snake_case in Python, camelCase on the wire. Always dump with by_alias=True.
    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True)


Slot = Literal["morning", "afternoon", "evening", "night"]
Food = Literal["before_food", "after_food", "with_food", "not_specified"]
Sex = Literal["M", "F", "O"]


# ---------- P1/P2: the patient's story -> doctor summary + read-back
class OriginalPhrase(Camel):
    original: str = Field(description="Exactly as the patient said it, in their script")
    literal: str
    possible_meanings: list[str] = Field(description="Symptom level only, never a disease")


class Flag(Camel):
    type: Literal["ambiguity", "missing", "red_flag_mentioned"]
    text: str
    reason: str
    suggested_question_doctor_lang: str
    suggested_question_patient_lang: str


class IntakeResult(Camel):
    status: Literal["ok", "insufficient"]
    insufficient_message: str | None = None
    chief_complaint: str = ""
    hpi: list[str] = []
    current_medicines: list[str] = []
    allergies: list[str] | Literal["not_mentioned"] = "not_mentioned"
    original_phrases: list[OriginalPhrase] = []
    flags: list[Flag] = []
    detected_language: str | None = None
    language_confidence: float = Field(0.0, ge=0, le=1)


class ReadbackResult(Camel):
    summary_patient_lang: str


# ---------- P4: the doctor's plan
class Medicine(Camel):
    medicine_id: str
    name: str
    dose_amount: float | None  # None = not dictated -> also in unclearItems
    dose_unit: str
    times_per_day: int | None
    timing: list[Slot]
    food_relation: Food
    duration_days: int | None
    notes: str | None = None


class Test(Camel):
    test_id: str
    name: str
    when: str | None = None
    where: str | None = None


class WarningSign(Camel):
    sign_id: str
    text: str
    action: str


class FollowUp(Camel):
    when: str | None
    where: str | None = None


class DoctorPlan(Camel):
    medicines: list[Medicine] = []
    tests: list[Test] = []
    next_steps: list[str] = []
    lifestyle: list[str] = []  # the doctor's own advice; the only "tips" the patient ever gets
    warning_signs: list[WarningSign] = []
    follow_up: FollowUp
    unclear_items: list[str] = []


# ---------- P6: the patient's plan
class IdText(Camel):
    id: str
    text_patient_lang: str


class PatientPlanDraft(Camel):
    # What the LLM returns: text only, keyed by id. Numbers are never asked for.
    medicines: list[IdText]
    tests: list[IdText]
    warning_signs: list[IdText]
    next_steps_patient_lang: list[str]
    lifestyle_patient_lang: list[str]
    follow_up_patient_lang: str
    back_translation_doctor_lang: str


class PatientMedicine(Medicine):
    text_patient_lang: str


class PatientTest(Test):
    text_patient_lang: str


class PatientWarningSign(WarningSign):
    text_patient_lang: str


class PatientPlan(Camel):
    # What the API returns: draft text merged onto fields COPIED by code from DoctorPlan.
    medicines: list[PatientMedicine]
    tests: list[PatientTest]
    warning_signs: list[PatientWarningSign]
    next_steps_patient_lang: list[str]
    lifestyle_patient_lang: list[str]
    follow_up: FollowUp
    follow_up_patient_lang: str
    back_translation_doctor_lang: str


# ---------- P7: quick check (teach-back)
class TeachbackItem(Camel):
    ref_id: str  # medicineId | testId | signId | "followUp"
    status: Literal["correct", "wrong", "missing", "unclear"]
    severity: Literal["high", "low"]
    what_patient_said: str | None = None
    re_explanation_patient_lang: str | None = None


class TeachbackDraft(Camel):
    items: list[TeachbackItem]
    extras: list[str] = []


class TeachbackResult(TeachbackDraft):
    at: str
    transcript: str
    all_high_severity_correct: bool  # computed by server, not the model


# ---------- P12: end-of-visit documents
class VisitDocuments(Camel):
    local_doctor_letter_doctor_lang: str
    asha_report_patient_lang: str
    patient_schedule_patient_lang: str


# ---------- accounts
class LocalDoctor(Camel):
    name: str
    clinic: str | None = None
    phone: str | None = None


class Asha(Camel):
    name: str
    phone: str | None = None


class RegisterDoctor(Camel):
    name: str = Field(min_length=1)
    google_credential: str | None = None  # from the Google button; replaces email and password
    email: str | None = Field(None, pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
    password: str | None = Field(None, min_length=8, max_length=72)  # bcrypt reads at most 72 bytes
    hospital: str = Field(min_length=1)
    department: str = Field(min_length=1)
    languages: list[str] = ["en"]
    preferred_language: str = "en"
    registration_number: str | None = None


class RegisterPatient(Camel):
    name: str = Field(min_length=1)
    phone: str = Field(pattern=r"^\d{10}$")
    google_credential: str | None = None  # from the Google button; replaces the PIN
    pin: str | None = Field(None, pattern=r"^\d{4,6}$")
    language: str
    age: int | None = Field(None, ge=0, le=120)
    sex: Sex | None = None
    home_district: str | None = None
    home_state: str | None = None
    local_doctor: LocalDoctor | None = None
    asha: Asha | None = None
    caregiver_name: str | None = None
    consent: Literal[True]  # registration is refused unless the patient agreed


class GoogleLogin(Camel):
    role: Literal["doctor", "patient"]
    credential: str = Field(min_length=1, max_length=5_000)


class LanguageIn(Camel):
    language: str


class Login(Camel):
    role: Literal["doctor", "patient"]
    login: str = Field(min_length=1)  # email for doctors, phone for patients
    secret: str = Field(min_length=1, max_length=72)  # password for doctors, PIN for patients


# ---------- visit steps (request bodies)
class JoinVisit(Camel):
    doctor_code: str = Field(min_length=1)  # the code on the OPD door, e.g. DR-DEMO1


class StoryIn(Camel):
    transcript: str = Field(min_length=1, max_length=20_000)  # what the mic button heard or the user typed; corrections are sent the same way


class SpeakIn(Camel):
    text: str = Field(min_length=1, max_length=2_000)
    lang: str = Field("", max_length=10)  # "bn" or "bn-IN": picks the Azure voice


class DictationIn(Camel):
    dictation: str = Field(min_length=1, max_length=20_000)


class PlanEdit(Camel):
    doctor_plan: DoctorPlan  # the whole edited table


class QuickCheckIn(Camel):
    transcript: str = Field(min_length=1, max_length=20_000)