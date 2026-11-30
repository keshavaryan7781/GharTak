from datetime import datetime
from zoneinfo import ZoneInfo

from beanie import PydanticObjectId
from fastapi import Depends
from pymongo import ReturnDocument

from app.auth import current_user
from app.errors import ApiError
from app.lang import LANGUAGES
from app.models import Doctor, Patient, Visit, VisitStatus, now

OPEN_STATUSES = ["waiting", "summary_ready", "in_consultation", "plan_draft", "plan_approved", "patient_accepted", "in_hospital_steps"]
IST = ZoneInfo("Asia/Kolkata")


# ---------- who is calling
def role_of(user: Doctor | Patient) -> str:
    return "doctor" if isinstance(user, Doctor) else "patient"


async def require_patient(user: Doctor | Patient = Depends(current_user)) -> Patient:
    if not isinstance(user, Patient):
        raise ApiError(403, "FORBIDDEN", "Only a patient can do this.")
    return user


async def require_doctor(user: Doctor | Patient = Depends(current_user)) -> Doctor:
    if not isinstance(user, Doctor):
        raise ApiError(403, "FORBIDDEN", "Only a doctor can do this.")
    return user


async def visit_for(visit_id: PydanticObjectId, user: Doctor | Patient = Depends(current_user)) -> Visit:
    """Route dependency: loads the visit in the URL, but only for that visit's own patient or doctor."""
    visit = await Visit.get(visit_id)
    if visit is None:
        raise ApiError(404, "NOT_FOUND", "Visit not found.")
    owner_id = visit.doctor_id if isinstance(user, Doctor) else visit.patient_id
    if owner_id != user.id:
        raise ApiError(403, "FORBIDDEN", "This is not your visit.")
    return visit


# ---------- visit rules
def ensure_status(visit: Visit, *allowed: VisitStatus) -> None:
    """Refuse a step done out of order, e.g. accepting a plan before the doctor approved it."""
    if visit.status not in allowed:
        raise ApiError(409, "INVALID_STATUS", f"Not possible while the visit is '{visit.status}'.")


async def save(visit: Visit) -> None:
    visit.updated_at = now()
    await visit.save()


async def next_token(doctor_id: PydanticObjectId) -> int:
    """OPD token: 1, 2, 3... per doctor per day (India time). Atomic, so two patients never get the same number."""
    day = datetime.now(IST).date().isoformat()
    counters = Visit.get_pymongo_collection().database["counters"]
    doc = await counters.find_one_and_update(
        {"_id": f"{doctor_id}:{day}"}, {"$inc": {"n": 1}}, upsert=True, return_document=ReturnDocument.AFTER
    )
    return doc["n"]


# ---------- what each side may see
def doctor_card(doctor: Doctor) -> dict:
    return {"name": doctor.name, "department": doctor.department, "hospital": doctor.hospital}


def patient_card(patient: Patient) -> dict:
    return {"name": patient.name, "age": patient.age, "sex": patient.sex,
            "language": patient.language, "homeDistrict": patient.home_district,
            "localDoctorName": patient.local_doctor.name if patient.local_doctor else None,
            "ashaName": patient.asha.name if patient.asha else None}


def visit_view(visit: Visit, role: str) -> dict:
    data = visit.model_dump(mode="json", by_alias=True)
    data["id"] = data.pop("_id")
    data["patientLanguageTier"] = LANGUAGES.get(visit.patient_language, {}).get("tier", "experimental")
    if role == "patient":
        data["intake"]["summary"] = None  # the doctor's English card is for the doctor; the patient gets the read-back
        if not visit.plan.approved:  # the patient never sees a plan the doctor hasn't approved
            data["plan"]["doctorPlan"] = None
            data["plan"]["patientPlan"] = None
    return data