from datetime import datetime, timezone
from typing import Annotated, Literal

from beanie import Document, Indexed, PydanticObjectId
from pydantic import ConfigDict, Field
from pydantic.alias_generators import to_camel

from app.schemas import Asha, Camel, DoctorPlan, IntakeResult, LocalDoctor, PatientPlan, Sex, TeachbackResult, VisitDocuments

def now() -> datetime:
    return datetime.now(timezone.utc)


class Base(Document):
    # Same camelCase rule as schemas.py, so stored documents look like the API JSON.
    model_config = ConfigDict(alias_generator=lambda f: "_id" if f == "id" else to_camel(f), populate_by_name=True)
    created_at: datetime = Field(default_factory=now)


# ---------- people
class Doctor(Base):
    name: str
    email: Annotated[str, Indexed(unique=True)]
    password_hash: str | None = None  # None = signs in with Google
    google_sub: Annotated[str | None, Indexed()] = None
    hospital: str
    department: str
    languages: list[str] = ["en"]
    preferred_language: str = "en"
    doctor_code: Annotated[str, Indexed(unique=True)]  # e.g. DR-7K3Q, shown at the OPD door
    registration_number: str | None = None  # not verified

    class Settings:
        name = "doctors"





class Patient(Base):
    name: str
    phone: Annotated[str, Indexed(unique=True)]
    pin_hash: str | None = None  # None = signs in with Google
    google_sub: Annotated[str | None, Indexed()] = None
    age: int | None = None
    sex: Sex | None = None
    home_district: str | None = None
    home_state: str | None = None
    language: str
    local_doctor: LocalDoctor | None = None
    asha: Asha | None = None
    caregiver_name: str | None = None
    consent_at: datetime  # registration is refused without consent

    class Settings:
        name = "patients"


# ---------- one hospital visit
VisitStatus = Literal[
    "waiting", "summary_ready", "in_consultation", "plan_draft", "plan_approved",
    "patient_accepted", "in_hospital_steps", "completed", "home_care",
]


class Intake(Camel):
    transcripts: list[str] = []
    summary: IntakeResult | None = None  # the doctor's English card (hidden from the patient)
    readback: str | None = None
    language: str | None = None  # the patient's language when this summary was written (they may switch later)
    insufficient_message: str | None = None  # "please tell us more", in the patient's language
    confirmed: bool = False


class PlanState(Camel):
    version: int = 0
    source: Literal["dictation", "photo"] | None = None
    dictation: str | None = None  # what the doctor said, kept so the plan screen can show it again
    doctor_plan: DoctorPlan | None = None
    patient_plan: PatientPlan | None = None
    consistency_ok: bool = False
    approved: bool = False
    approved_at: datetime | None = None


class Acceptance(Camel):
    accepted: bool = False
    plan_version: int | None = None
    times_played: int = 0


class Visit(Base):
    patient_id: PydanticObjectId
    doctor_id: PydanticObjectId
    hospital: str
    token_number: int
    status: VisitStatus = "waiting"
    patient_language: str
    doctor_language: str = "en"
    intake: Intake = Intake()
    plan: PlanState = PlanState()
    quick_checks: list[TeachbackResult] = []
    acceptance: Acceptance = Acceptance()
    documents: VisitDocuments | None = None
    updated_at: datetime = Field(default_factory=now)

    class Settings:
        name = "visits"