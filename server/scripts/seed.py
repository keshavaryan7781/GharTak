"""Recreates the SYNTHETIC demo accounts (old demo visits are deleted). Never put real people here."""
import asyncio

from app.db import connect_db
from app.demo import DOCTOR_EMAIL, DOCTOR_PASSWORD, PATIENT_PHONE, PATIENT_PIN, create_demo_accounts


async def main():
    client = await connect_db()
    await create_demo_accounts(replace=True)
    print(f"doctor : {DOCTOR_EMAIL} / {DOCTOR_PASSWORD}  (code DR-DEMO1)")
    print(f"patient: {PATIENT_PHONE} / PIN {PATIENT_PIN}")
    await client.close()


asyncio.run(main())
