from app.models import Visit
from app.schemas import DoctorPlan, FollowUp
from app.visits import ensure_status, visit_view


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


def test_join_queue_and_access(client):
    doc_token, code = register_doctor(client, "d1@demo.test")
    other_doc_token, _ = register_doctor(client, "d2@demo.test")
    p1, p2, p3 = (register_patient(client, f"900000010{i}") for i in range(3))

    r = client.post("/api/visits", json={"doctorCode": f" {code.lower()} "}, headers=auth(p1))
    assert r.status_code == 201 and r.json()["tokenNumber"] == 1 and r.json()["status"] == "waiting"
    visit_id = r.json()["id"]

    again = client.post("/api/visits", json={"doctorCode": code}, headers=auth(p1))
    assert again.status_code == 200 and again.json()["id"] == visit_id  # no second token

    assert client.post("/api/visits", json={"doctorCode": code}, headers=auth(p2)).json()["tokenNumber"] == 2

    queue = client.get("/api/doctor/queue", headers=auth(doc_token)).json()["queue"]
    assert [v["tokenNumber"] for v in queue] == [1, 2]
    assert queue[0]["patient"]["name"] == "Test Patient (synthetic)"

    assert client.get(f"/api/visits/{visit_id}", headers=auth(doc_token)).status_code == 200
    assert client.get(f"/api/visits/{visit_id}", headers=auth(p1)).status_code == 200
    assert client.get(f"/api/visits/{visit_id}", headers=auth(other_doc_token)).json()["error"] == "FORBIDDEN"
    assert client.get(f"/api/visits/{visit_id}", headers=auth(p3)).json()["error"] == "FORBIDDEN"
    assert client.get(f"/api/visits/{visit_id}").json()["error"] == "UNAUTHORIZED"

    assert client.post("/api/visits", json={"doctorCode": "DR-NONE"}, headers=auth(p3)).json()["error"] == "DOCTOR_CODE_NOT_FOUND"
    assert client.post("/api/visits", json={"doctorCode": code}, headers=auth(doc_token)).json()["error"] == "FORBIDDEN"
    assert client.get("/api/doctor/queue", headers=auth(p1)).json()["error"] == "FORBIDDEN"
    assert len(client.get("/api/patient/visits", headers=auth(p1)).json()["visits"]) == 1


def test_patient_never_sees_unapproved_plan(client):
    client.get("/api/health")  # make sure the app (and Beanie) is started
    visit = Visit(patient_id="6b0c00000000000000000001", doctor_id="6b0c00000000000000000002",
                  hospital="Demo", token_number=1, patient_language="bn")
    visit.plan.doctor_plan = DoctorPlan(follow_up=FollowUp(when="In 2 weeks"))
    assert visit_view(visit, "patient")["plan"]["doctorPlan"] is None
    assert visit_view(visit, "doctor")["plan"]["doctorPlan"] is not None
    visit.plan.approved = True
    assert visit_view(visit, "patient")["plan"]["doctorPlan"] is not None


def test_steps_out_of_order_are_refused(client):
    client.get("/api/health")
    visit = Visit(patient_id="6b0c00000000000000000001", doctor_id="6b0c00000000000000000002",
                  hospital="Demo", token_number=1, patient_language="bn")
    ensure_status(visit, "waiting")  # allowed: no error
    try:
        ensure_status(visit, "plan_approved")
        assert False, "should have refused"
    except Exception as e:
        assert e.status == 409 and e.code == "INVALID_STATUS"