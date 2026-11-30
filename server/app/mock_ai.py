"""Fixed demo answers (synthetic patient Ratan M.), validated with the same models as real AI output."""
import json
from functools import lru_cache

from app.config import DATA_DIR
from app.schemas import (DoctorPlan, IdText, IntakeResult, PatientPlanDraft, ReadbackResult, TeachbackDraft,
                         VisitDocuments)


@lru_cache
def demo() -> dict:
    return json.loads((DATA_DIR / "demo_case.json").read_text(encoding="utf-8"))


def summarize_story(transcripts: list[str]) -> IntakeResult:
    if len(" ".join(transcripts).strip()) < 20:  # too little to work with
        return IntakeResult(status="insufficient", insufficient_message=demo()["insufficientMessage"])
    return IntakeResult.model_validate(demo()["summary"])


def read_back() -> ReadbackResult:
    return ReadbackResult(summary_patient_lang=demo()["readback"])


def structure_plan() -> DoctorPlan:
    return DoctorPlan.model_validate(demo()["doctorPlan"])


def patient_version(plan: DoctorPlan) -> PatientPlanDraft:
    """Demo sentences for unchanged demo items; a placeholder (with the real numbers) for anything the doctor added or edited."""
    d = demo()["patientPlanDraft"]
    demo_meds = {m.medicine_id: m for m in DoctorPlan.model_validate(demo()["doctorPlan"]).medicines}
    med = {x["id"]: x["textPatientLang"] for x in d["medicines"]}
    test = {x["id"]: x["textPatientLang"] for x in d["tests"]}
    sign = {x["id"]: x["textPatientLang"] for x in d["warningSigns"]}

    def med_text(m):
        if demo_meds.get(m.medicine_id) == m:  # unchanged demo medicine: use the demo sentence
            return med[m.medicine_id]
        return f"[mock] {m.name} {m.dose_amount or ''} {m.dose_unit} {', '.join(m.timing)}".strip()

    return PatientPlanDraft(
        medicines=[IdText(id=m.medicine_id, text_patient_lang=med_text(m)) for m in plan.medicines],
        tests=[IdText(id=t.test_id, text_patient_lang=test.get(t.test_id, f"[mock] {t.name}")) for t in plan.tests],
        warning_signs=[IdText(id=w.sign_id, text_patient_lang=sign.get(w.sign_id, f"[mock] {w.text}")) for w in plan.warning_signs],
        next_steps_patient_lang=(d["nextStepsPatientLang"] + [f"[mock] {s}" for s in plan.next_steps])[:len(plan.next_steps)],
        lifestyle_patient_lang=(d["lifestylePatientLang"] + [f"[mock] {s}" for s in plan.lifestyle])[:len(plan.lifestyle)],
        follow_up_patient_lang=d["followUpPatientLang"],
        back_translation_doctor_lang=d["backTranslationDoctorLang"],
    )


def quick_check(transcript: str) -> TeachbackDraft:
    """Attempt 1 (aspirin at night, danger sign missing) unless the patient now says 'afternoon'/'lunch'."""
    attempts = demo()["quickCheckAttempts"]
    fixed = any(w in transcript.lower() for w in ("দুপুর", "lunch", "afternoon", "dupur"))
    return TeachbackDraft.model_validate(attempts[1] if fixed else attempts[0])


def write_documents() -> VisitDocuments:
    return VisitDocuments.model_validate(demo()["documents"])