"""The steps of one hospital visit (Must list): story, read-back, plan, approval, quick check, accept, documents."""
from fastapi import APIRouter, Depends, Request

from app import ai
from app.access import visit_ai_access
from app.auth import current_user
from app.errors import ApiError
from app.limiter import limiter
from app.models import Acceptance, Doctor, Patient, PlanState, Visit, now
from app.safety import complete_quick_check, draft_issues, merge_patient_plan, plan_issues, tidy_plan
from app.schemas import DictationIn, DoctorPlan, PlanEdit, QuickCheckIn, StoryIn
from app.visits import ensure_status, require_doctor, require_patient, role_of, save, visit_for, visit_view

router = APIRouter(prefix="/api/visits/{visit_id}", tags=["visit steps"])

AI_LIMIT = "30/minute"  # every AI call costs money and quota
PLAN_EDITABLE = ("waiting", "summary_ready", "in_consultation", "plan_draft", "plan_approved", "patient_accepted")


# ---------- Stage 1: before the OPD (patient)
@router.post("/intake", dependencies=[Depends(visit_ai_access)])
@limiter.limit(AI_LIMIT)
async def tell_story(request: Request, body: StoryIn, visit: Visit = Depends(visit_for), _: Patient = Depends(require_patient)):
    """P1 + P2. The first story and every correction come here; the server keeps all of them."""
    ensure_status(visit, "waiting", "summary_ready")
    visit.intake.transcripts.append(body.transcript.strip())
    summary = await ai.summarize_story(visit.intake.transcripts, visit.patient_language, visit.doctor_language)
    visit.intake.summary = summary
    visit.intake.language = visit.patient_language
    visit.intake.confirmed = False  # a changed story must be confirmed again
    visit.status = "waiting"
    if summary.status == "ok":
        visit.intake.readback = (await ai.read_back(summary, visit.patient_language)).summary_patient_lang
        visit.intake.insufficient_message = None
    else:
        visit.intake.readback = None
        visit.intake.insufficient_message = summary.insufficient_message
    await save(visit)
    return visit_view(visit, "patient")


@router.post("/confirm-story")
async def confirm_story(visit: Visit = Depends(visit_for), _: Patient = Depends(require_patient)):
    """Gate 1: the patient taps 'Yes, that's right'. Only now does the doctor's queue show 'summary ready'."""
    ensure_status(visit, "waiting")
    if not visit.intake.readback:
        raise ApiError(409, "INVALID_STATUS", "Please tell your story first.")
    visit.intake.confirmed = True
    visit.status = "summary_ready"
    await save(visit)
    return visit_view(visit, "patient")


# ---------- Stage 2: in the room (doctor)
async def set_plan(visit: Visit, plan: DoctorPlan, source: str, dictation: str | None) -> None:
    """Store a new plan version, make the patient version (numbers copied by code), check it.
    Any new version cancels the old approval and the patient's old 'yes'."""
    visit.plan = PlanState(version=visit.plan.version + 1, source=source, dictation=dictation, doctor_plan=plan)
    visit.acceptance = Acceptance()
    visit.status = "plan_draft"

    issues, problems = [], None
    for _ in range(2):  # one retry, telling the model what was wrong
        draft = await ai.patient_version(plan, visit.patient_language, visit.doctor_language, problems)
        issues = draft_issues(plan, draft)
        if not issues:
            patient_plan = merge_patient_plan(plan, draft)
            issues = plan_issues(plan, patient_plan)  # belt and braces: must be empty after a merge
            if not issues:
                visit.plan.patient_plan = patient_plan
                visit.plan.consistency_ok = True
                break
        problems = issues
    await save(visit)
    if issues:
        raise ApiError(422, "PLAN_MISMATCH", issues)


@router.post("/plan/dictation", dependencies=[Depends(visit_ai_access)])
@limiter.limit(AI_LIMIT)
async def dictate_plan(request: Request, body: DictationIn, visit: Visit = Depends(visit_for), _: Doctor = Depends(require_doctor)):
    """P4 + P6. The doctor's spoken plan becomes a structured table plus the patient's version."""
    ensure_status(visit, *PLAN_EDITABLE)
    plan = tidy_plan(await ai.structure_plan(body.dictation, visit.doctor_language))
    await set_plan(visit, plan, "dictation", body.dictation.strip())
    return visit_view(visit, "doctor")


@router.patch("/plan", dependencies=[Depends(visit_ai_access)])
@limiter.limit(AI_LIMIT)
async def edit_plan(request: Request, body: PlanEdit, visit: Visit = Depends(visit_for), _: Doctor = Depends(require_doctor)):
    """The doctor saves the edited table. The patient version is regenerated from the new numbers."""
    ensure_status(visit, *PLAN_EDITABLE)
    await set_plan(visit, body.doctor_plan, visit.plan.source or "dictation", visit.plan.dictation)
    return visit_view(visit, "doctor")


@router.post("/plan/approve")
async def approve_plan(visit: Visit = Depends(visit_for), _: Doctor = Depends(require_doctor)):
    """Gate 2: only an approved plan ever reaches the patient."""
    ensure_status(visit, "plan_draft")
    if not (visit.plan.consistency_ok and visit.plan.patient_plan):
        raise ApiError(422, "PLAN_MISMATCH", ["The patient version is missing or does not match the plan. Save the plan again."])
    visit.plan.approved = True
    visit.plan.approved_at = now()
    visit.status = "plan_approved"
    await save(visit)
    return visit_view(visit, "doctor")


# ---------- Stage 2: understanding the plan (patient)
@router.post("/played")
async def plan_played(visit: Visit = Depends(visit_for), _: Patient = Depends(require_patient)):
    """The patient pressed Play on the plan. Counted, so the doctor can see blind 'yes' taps."""
    ensure_status(visit, "plan_approved", "patient_accepted")
    visit.acceptance.times_played += 1
    await save(visit)
    return {"timesPlayed": visit.acceptance.times_played}


@router.post("/quick-check", dependencies=[Depends(visit_ai_access)])
@limiter.limit(AI_LIMIT)
async def quick_check(request: Request, body: QuickCheckIn, visit: Visit = Depends(visit_for), _: Patient = Depends(require_patient)):
    """P7. The patient says the plan back; every item is checked; wrong ones are re-explained."""
    ensure_status(visit, "plan_approved")
    plan = visit.plan.doctor_plan
    draft = await ai.quick_check(plan, body.transcript, visit.patient_language)
    result = complete_quick_check(plan, visit.plan.patient_plan, draft, body.transcript.strip())
    visit.quick_checks.append(result)
    await save(visit)
    return result.model_dump(mode="json", by_alias=True)


@router.post("/accept")
async def accept_plan(visit: Visit = Depends(visit_for), _: Patient = Depends(require_patient)):
    """'Yes, I understood' counts only after a quick check with every serious item right."""
    ensure_status(visit, "plan_approved")
    if not (visit.quick_checks and visit.quick_checks[-1].all_high_severity_correct):
        raise ApiError(409, "QUICK_CHECK_NEEDED", "Please say the plan back first, so we know it is clear.")
    visit.acceptance.accepted = True
    visit.acceptance.plan_version = visit.plan.version
    visit.status = "patient_accepted"
    await save(visit)
    return visit_view(visit, "patient")


# ---------- Stage 4: end of visit
@router.post("/documents", dependencies=[Depends(visit_ai_access)])
@limiter.limit(AI_LIMIT)
async def make_documents(request: Request, visit: Visit = Depends(visit_for), user: Doctor | Patient = Depends(current_user)):
    """P12. Local-doctor letter, ASHA report, patient schedule, only from approved content."""
    ensure_status(visit, "plan_approved", "patient_accepted", "in_hospital_steps", "completed")
    patient = await Patient.get(visit.patient_id)
    summary = visit.intake.summary if visit.intake.confirmed else None  # never an unconfirmed story
    visit.documents = await ai.write_documents(patient, summary, visit.plan.doctor_plan, visit.hospital,
                                               visit.patient_language, visit.doctor_language)
    await save(visit)
    return visit_view(visit, role_of(user))


@router.post("/complete")
async def complete_visit(visit: Visit = Depends(visit_for), _: Doctor = Depends(require_doctor)):
    ensure_status(visit, "patient_accepted", "in_hospital_steps")
    visit.status = "completed"
    await save(visit)
    return visit_view(visit, "doctor")