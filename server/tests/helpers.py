def register_doctor(client, email):
    r = client.post("/api/auth/register/doctor", json={
        "name": "Dr. Test (synthetic)", "email": email, "password": "password123",
        "hospital": "Demo Medical College", "department": "Cardiology"})
    return r.json()["token"], r.json()["user"]["doctorCode"]


def register_patient(client, phone):
    r = client.post("/api/auth/register/patient", json={
        "name": "Test Patient (synthetic)", "phone": phone, "pin": "1234", "language": "bn", "consent": True})
    return r.json()["token"]


def auth(token):
    return {"Authorization": f"Bearer {token}"}
