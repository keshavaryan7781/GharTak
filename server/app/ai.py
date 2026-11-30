"""One function per AI pipeline. Routes call only these.

LLM_MODE=mock answers from data/demo_case.json (no API key, no cost; also used by every test).
LLM_MODE=live builds the prompt (prompts.py) and asks Gemini (gemini.py), which validates the answer.
Fast model for simple rewriting, strong model where meaning matters.
"""
import json
from functools import lru_cache

from app import gemini, mock_ai, prompts
from app.config import DATA_DIR, settings
from app.lang import LANGUAGES
from app.models import Patient
from app.schemas import (DoctorPlan, IntakeResult, PatientPlanDraft, ReadbackResult, TeachbackDraft,
                         VisitDocuments)


def name(code: str) -> str:
    return LANGUAGES.get(code, {}).get("name", code)


@lru_cache
def idiom_hints() -> list[dict]:
    return json.loads((DATA_DIR / "symptom_idioms.json").read_text(encoding="utf-8"))


def live() -> bool:
    return settings.llm_mode == "live"


async def summarize_story(transcripts: list[str], patient_lang: str, doctor_lang: str) -> IntakeResult:  # P1
    if not live():
        return mock_ai.summarize_story(transcripts)
    hints = [h for h in idiom_hints() if h["lang"] == patient_lang]
    prompt = prompts.story(transcripts, name(patient_lang), name(doctor_lang), hints)
    return await gemini.generate(prompt, IntakeResult, "strong", prompts.SYSTEM)


async def read_back(summary: IntakeResult, patient_lang: str) -> ReadbackResult:  # P2
    if not live():
        return mock_ai.read_back()
    return await gemini.generate(prompts.read_back(summary, name(patient_lang)), ReadbackResult, "fast", prompts.SYSTEM)


async def structure_plan(dictation: str, doctor_lang: str) -> DoctorPlan:  # P4
    if not live():
        return mock_ai.structure_plan()
    return await gemini.generate(prompts.plan(dictation, name(doctor_lang)), DoctorPlan, "fast", prompts.SYSTEM)


async def patient_version(plan: DoctorPlan, patient_lang: str, doctor_lang: str, problems: list[str] | None = None) -> PatientPlanDraft:  # P6
    if not live():
        return mock_ai.patient_version(plan)
    prompt = prompts.patient_version(plan, name(patient_lang), name(doctor_lang), problems)
    return await gemini.generate(prompt, PatientPlanDraft, "strong", prompts.SYSTEM)


async def quick_check(plan: DoctorPlan, transcript: str, patient_lang: str) -> TeachbackDraft:  # P7
    if not live():
        return mock_ai.quick_check(transcript)
    return await gemini.generate(prompts.quick_check(plan, transcript, name(patient_lang)), TeachbackDraft, "strong", prompts.SYSTEM)


async def write_documents(patient: Patient, summary: IntakeResult | None, plan: DoctorPlan, hospital: str,
                          patient_lang: str, doctor_lang: str) -> VisitDocuments:  # P12
    if not live():
        return mock_ai.write_documents()
    info = {"name": patient.name, "age": patient.age, "sex": patient.sex, "homeDistrict": patient.home_district,
            "homeState": patient.home_state, "localDoctor": patient.local_doctor.name if patient.local_doctor else None,
            "asha": patient.asha.name if patient.asha else None}
    prompt = prompts.documents(info, summary, plan, hospital, name(patient_lang), name(doctor_lang))
    return await gemini.generate(prompt, VisitDocuments, "fast", prompts.SYSTEM)
