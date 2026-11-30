"""Creates the SYNTHETIC demo accounts (re-running replaces them). Never put real people here."""
import asyncio

from app.auth import hash_secret
from app.db import connect_db
from app.models import Doctor, Patient, Visit, now
from app.schemas import Asha, LocalDoctor

DOCTOR_EMAIL, DOCTOR_PASSWORD = "doctor@demo.test", "demo-doctor-1"
PATIENT_PHONE, PATIENT_PIN = "9000000001", "1234"


async def main():
    client = await connect_db()
    for old in await Doctor.find(Doctor.email == DOCTOR_EMAIL).to_list():
        await Visit.find(Visit.doctor_id == old.id).delete()
        await old.delete()
    for old in await Patient.find(Patient.phone == PATIENT_PHONE).to_list():
        await Visit.find(Visit.patient_id == old.id).delete()
        await old.delete()

    await Doctor(
        name="Dr. Priya (synthetic)", email=DOCTOR_EMAIL, password_hash=hash_secret(DOCTOR_PASSWORD),
        hospital="Demo Medical College, Vellore", department="Cardiology",
        languages=["en", "ta"], doctor_code="DR-DEMO1",
    ).insert()
    await Patient(
        name="Ratan M. (synthetic)", phone=PATIENT_PHONE, pin_hash=hash_secret(PATIENT_PIN),
        age=52, sex="M", home_district="Murshidabad", home_state="West Bengal", language="bn",
        local_doctor=LocalDoctor(name="Dr. Local (synthetic)", clinic="Murshidabad PHC"),
        asha=Asha(name="Rina (synthetic)"), caregiver_name="Sujoy (synthetic)", consent_at=now(),
    ).insert()

    print(f"doctor : {DOCTOR_EMAIL} / {DOCTOR_PASSWORD}  (code DR-DEMO1)")
    print(f"patient: {PATIENT_PHONE} / PIN {PATIENT_PIN}")
    await client.close()


asyncio.run(main())