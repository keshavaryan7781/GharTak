import asyncio

from pymongo.errors import DuplicateKeyError

from app.db import connect_db
from app.models import Doctor


async def main():
    client = await connect_db()
    fields = dict(name="Dr. Check (synthetic)", password_hash="not-a-real-hash", hospital="Demo Medical College", department="Cardiology")

    doc = await Doctor(**fields, email="check@demo.test", doctor_code="DR-CHECK").insert()
    found = await Doctor.find_one(Doctor.doctor_code == "DR-CHECK")
    assert found.id == doc.id, "id did not survive the round-trip"
    print("saved and found:", found.name, found.id)
    try:
        await Doctor(**fields, email="check@demo.test", doctor_code="DR-CHECK2").insert()
        print("PROBLEM: duplicate email was allowed")
    except DuplicateKeyError:
        print("duplicate email refused: OK")

    await doc.delete()
    await client.close()


asyncio.run(main())