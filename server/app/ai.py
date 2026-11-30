"""One function per AI pipeline. Routes call only these.

Mock mode (LLM_MODE=mock) answers from data/demo_case.json so the frontend can be built without Gemini.
Live mode is added in Stage 8; until then it answers 503 AI_UNAVAILABLE.
"""
from app import mock_ai
from app.config import settings
from app.errors import ApiError
from app.models import Patient
from app.schemas import (DoctorPlan, IntakeResult, PatientPlanDraft, ReadbackResult, TeachbackDraft,
                         VisitDocuments)


def _live_not_ready():
    raise ApiError(503, "AI_UNAVAILABLE", "Live AI is not connected yet. Set LLM_MODE=mock.")


async def summarize_story(transcripts: list[str], patient_lang: str, doctor_lang: str) -> IntakeResult:  # P1
    if settings.llm_mode == "mock":
        return mock_ai.summarize_story(transcripts)
    _live_not_ready()


async def read_back(summary: IntakeResult, patient_lang: str) -> ReadbackResult:  # P2
    if settings.llm_mode == "mock":
        return mock_ai.read_back()
    _live_not_ready()


async def structure_plan(dictation: str, doctor_lang: str) -> DoctorPlan:  # P4
    if settings.llm_mode == "mock":
        return mock_ai.structure_plan()
    _live_not_ready()


async def patient_version(plan: DoctorPlan, patient_lang: str, doctor_lang: str, problems: list[str] | None = None) -> PatientPlanDraft:  # P6
    if settings.llm_mode == "mock":
        return mock_ai.patient_version(plan)
    _live_not_ready()


async def quick_check(plan: DoctorPlan, transcript: str, patient_lang: str) -> TeachbackDraft:  # P7
    if settings.llm_mode == "mock":
        return mock_ai.quick_check(transcript)
    _live_not_ready()


async def write_documents(patient: Patient, summary: IntakeResult | None, plan: DoctorPlan, hospital: str,
                          patient_lang: str, doctor_lang: str) -> VisitDocuments:  # P12
    if settings.llm_mode == "mock":
        return mock_ai.write_documents()
    _live_not_ready()