from typing import Literal

from pydantic import BaseModel, ConfigDict, Field
from pydantic.alias_generators import to_camel


class Camel(BaseModel):
    # snake_case in Python, camelCase on the wire. Always dump with by_alias=True.
    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True)


Slot = Literal["morning", "afternoon", "night"]
Food = Literal["before_food", "after_food", "with_food", "not_specified"]
Sex = Literal["M", "F", "O"]


# ---------- F1: intake + read-back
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


class IntakeRequest(Camel):
    transcripts: list[str] = Field(min_length=1)
    patient_language: str | None = None  # None = auto-detect
    doctor_language: str = "en"
    age: int | None = None
    sex: Sex | None = None
    home_district: str | None = None


class ReadbackRequest(Camel):
    intake: IntakeResult
    patient_language: str


class ReadbackResult(Camel):
    summary_patient_lang: str


# ---------- F2: doctor plan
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
    lifestyle: list[str] = []
    warning_signs: list[WarningSign] = []
    follow_up: FollowUp
    unclear_items: list[str] = []


class PlanRequest(Camel):
    dictation: str = Field(min_length=1)
    doctor_language: str = "en"


# ---------- F2: patient plan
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


class PatientPlanRequest(Camel):
    doctor_plan: DoctorPlan
    patient_language: str
    doctor_language: str = "en"


# ---------- F3: teach-back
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


class TeachbackRequest(Camel):
    doctor_plan: DoctorPlan
    transcript: str = Field(min_length=1)
    patient_language: str


# ---------- F5: home summary
class Patient(Camel):
    display_name: str
    age: int | None = None
    sex: Sex | None = None
    home_district: str | None = None
    language: str


class HomeSummary(Camel):
    local_doctor_letter_doctor_lang: str
    patient_care_plan_patient_lang: str


class HomeSummaryRequest(Camel):
    patient: Patient
    intake: IntakeResult
    doctor_plan: DoctorPlan
    doctor_language: str = "en"
    hospital_info: str = "Demo Medical College"


# ---------- the client's saved Case (for Import validation)
class Case(Camel):
    id: str
    created_at: str
    patient: Patient
    doctor_language: str = "en"
    intake: IntakeResult | None = None
    intake_transcripts: list[str] = []
    patient_confirmed: bool = False
    doctor_plan: DoctorPlan | None = None
    patient_plan: PatientPlan | None = None
    plan_approved: bool = False
    teachback_attempts: list[TeachbackResult] = []
    home_summary: HomeSummary | None = None