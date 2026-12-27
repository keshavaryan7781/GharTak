from beanie.operators import In
from fastapi import APIRouter, Depends, Response

from app.auth import current_user
from app.config import settings
from app.demo import PATIENT_PHONE
from app.errors import ApiError
from app.models import Doctor, Patient, Visit
from app.schemas import JoinVisit
from app.visits import (OPEN_STATUSES, doctor_card, next_token, patient_card, require_doctor,
                        require_patient, role_of, visit_for, visit_view)

router = APIRouter(prefix="/api", tags=["visits"])


def quick_check_brief(v: Visit) -> dict | None:
    """For the queue row: how the patient's latest say-it-back went."""
    if not v.quick_checks:
        return None
    last = v.quick_checks[-1]
    return {"allHighSeverityCorrect": last.all_high_severity_correct,
            "correct": sum(i.status == "correct" for i in last.items), "total": len(last.items)}


@router.post("/visits", status_code=201)
async def join_visit(body: JoinVisit, response: Response, patient: Patient = Depends(require_patient)):
    doctor = await Doctor.find_one(Doctor.doctor_code == body.doctor_code.strip().upper())
    if doctor is None:
        raise ApiError(404, "DOCTOR_CODE_NOT_FOUND", "No doctor has this code. Please check the code on the door.")

    # Joining twice (double tap, app reopened) returns the same open visit instead of a second token.
    # On a public site many visitors share the sample patient: each gets a new visit, never a stranger's half-finished one.
    shared = settings.access_code and patient.phone == PATIENT_PHONE
    visit = None if shared else await Visit.find_one(
        Visit.patient_id == patient.id, Visit.doctor_id == doctor.id, In(Visit.status, OPEN_STATUSES))
    if visit:
        response.status_code = 200
    else:
        visit = await Visit(
            patient_id=patient.id, doctor_id=doctor.id, hospital=doctor.hospital,
            token_number=await next_token(doctor.id),
            patient_language=patient.language, doctor_language=doctor.preferred_language,
        ).insert()
    return {**visit_view(visit, "patient"), "doctor": doctor_card(doctor)}


@router.get("/visits/{visit_id}")
async def get_visit(visit: Visit = Depends(visit_for), user: Doctor | Patient = Depends(current_user)):
    role = role_of(user)
    if role == "doctor":
        patient = await Patient.get(visit.patient_id)
        return {**visit_view(visit, role), "patient": patient_card(patient)}
    doctor = await Doctor.get(visit.doctor_id)
    return {**visit_view(visit, role), "doctor": doctor_card(doctor)}


@router.get("/doctor/queue")
async def doctor_queue(doctor: Doctor = Depends(require_doctor)):
    visits = await Visit.find(Visit.doctor_id == doctor.id, In(Visit.status, OPEN_STATUSES)).sort(+Visit.created_at).to_list()
    patients = {p.id: p for p in await Patient.find(In(Patient.id, [v.patient_id for v in visits])).to_list()}
    return {"queue": [
        {"id": str(v.id), "tokenNumber": v.token_number, "status": v.status, "summaryReady": v.intake.confirmed,
         "patientLanguage": v.patient_language, "patient": patient_card(patients[v.patient_id]),
         "chiefComplaint": v.intake.summary.chief_complaint if v.intake.confirmed and v.intake.summary else None,
         "flagCount": len(v.intake.summary.flags) if v.intake.confirmed and v.intake.summary else 0,
         "lastQuickCheck": quick_check_brief(v)}
        for v in visits
    ]}


@router.get("/patient/visits")
async def patient_visits(patient: Patient = Depends(require_patient)):
    visits = await Visit.find(Visit.patient_id == patient.id).sort(-Visit.created_at).to_list()
    doctors = {d.id: d for d in await Doctor.find(In(Doctor.id, list({v.doctor_id for v in visits}))).to_list()}
    return {"visits": [
        {"id": str(v.id), "tokenNumber": v.token_number, "status": v.status,
         "createdAt": v.created_at.isoformat(), "doctor": doctor_card(doctors[v.doctor_id])}
        for v in visits
    ]}