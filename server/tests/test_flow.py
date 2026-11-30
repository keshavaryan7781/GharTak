"""The whole Must-list demo, step by step, in mock mode."""
from app.mock_ai import demo
from tests.helpers import auth, register_doctor, register_patient


def test_demo_visit_end_to_end(client):
    doc, code = register_doctor(client, "flow-doc@demo.test")
    pat = register_patient(client, "9000000201")
    visit = client.post("/api/visits", json={"doctorCode": code}, headers=auth(pat)).json()
    url = f"/api/visits/{visit['id']}"

    # Stage 1: story too short -> asked to say more; then the real story -> read-back; then "Yes"
    r = client.post(f"{url}/intake", json={"transcript": "পেটে"}, headers=auth(pat)).json()
    assert r["intake"]["readback"] is None and r["intake"]["insufficientMessage"]
    assert client.post(f"{url}/confirm-story", headers=auth(pat)).json()["error"] == "INVALID_STATUS"

    r = client.post(f"{url}/intake", json={"transcript": demo()["storyTranscript"]}, headers=auth(pat)).json()
    assert r["intake"]["readback"] and r["intake"]["summary"] is None  # patient never gets the English card
    assert client.post(f"{url}/confirm-story", headers=auth(pat)).json()["status"] == "summary_ready"
    queue = client.get("/api/doctor/queue", headers=auth(doc)).json()["queue"]
    assert queue[0]["summaryReady"] is True

    # Doctor sees the card, dictates the plan; the patient version is made and checked
    v = client.get(url, headers=auth(doc)).json()
    assert v["intake"]["summary"]["flags"][0]["type"] == "ambiguity"
    v = client.post(f"{url}/plan/dictation", json={"dictation": demo()["doctorDictation"]}, headers=auth(doc)).json()
    assert v["status"] == "plan_draft" and v["plan"]["consistencyOk"] is True and v["plan"]["version"] == 1
    assert v["plan"]["patientPlan"]["medicines"][0]["doseAmount"] == 75

    # Patient cannot see the draft, cannot accept or check it yet
    assert client.get(url, headers=auth(pat)).json()["plan"]["patientPlan"] is None
    assert client.post(f"{url}/quick-check", json={"transcript": "x"}, headers=auth(pat)).json()["error"] == "INVALID_STATUS"

    # Doctor edits a dose: new version, patient version regenerated with the NEW number
    plan = v["plan"]["doctorPlan"]
    plan["medicines"][0]["doseAmount"] = 150
    v = client.patch(f"{url}/plan", json={"doctorPlan": plan}, headers=auth(doc)).json()
    assert v["plan"]["version"] == 2 and v["plan"]["patientPlan"]["medicines"][0]["doseAmount"] == 150
    assert "150" in v["plan"]["patientPlan"]["medicines"][0]["textPatientLang"]  # the sentence follows the new number
    plan["medicines"][0]["doseAmount"] = 75
    v = client.patch(f"{url}/plan", json={"doctorPlan": plan}, headers=auth(doc)).json()

    assert client.post(f"{url}/plan/approve", headers=auth(doc)).json()["status"] == "plan_approved"
    assert client.get(url, headers=auth(pat)).json()["plan"]["patientPlan"]["medicines"][0]["doseAmount"] == 75
    assert client.post(f"{url}/played", headers=auth(pat)).json()["timesPlayed"] == 1

    # Quick check 1: aspirin at night + danger sign missing -> caught; accept refused
    q = client.post(f"{url}/quick-check", json={"transcript": demo()["quickCheckTranscripts"][0]}, headers=auth(pat)).json()
    by_ref = {i["refId"]: i for i in q["items"]}
    assert by_ref["m1"]["status"] == "wrong" and by_ref["m1"]["severity"] == "high"
    assert by_ref["w1"]["status"] == "missing" and by_ref["w1"]["reExplanationPatientLang"]
    assert q["allHighSeverityCorrect"] is False
    assert client.post(f"{url}/accept", headers=auth(pat)).json()["error"] == "QUICK_CHECK_NEEDED"

    # Quick check 2: all right -> accept works
    q = client.post(f"{url}/quick-check", json={"transcript": demo()["quickCheckTranscripts"][1]}, headers=auth(pat)).json()
    assert q["allHighSeverityCorrect"] is True
    v = client.post(f"{url}/accept", headers=auth(pat)).json()
    assert v["status"] == "patient_accepted" and v["acceptance"]["planVersion"] == 3

    # End of visit: three documents, then complete
    v = client.post(f"{url}/documents", headers=auth(pat)).json()
    assert set(v["documents"]) == {"localDoctorLetterDoctorLang", "ashaReportPatientLang", "patientSchedulePatientLang"}
    assert client.post(f"{url}/complete", headers=auth(doc)).json()["status"] == "completed"


def test_editing_after_acceptance_resets_it(client):
    doc, code = register_doctor(client, "flow-doc2@demo.test")
    pat = register_patient(client, "9000000202")
    url = f"/api/visits/{client.post('/api/visits', json={'doctorCode': code}, headers=auth(pat)).json()['id']}"
    v = client.post(f"{url}/plan/dictation", json={"dictation": "x"}, headers=auth(doc)).json()
    client.post(f"{url}/plan/approve", headers=auth(doc))
    client.post(f"{url}/quick-check", json={"transcript": demo()["quickCheckTranscripts"][1]}, headers=auth(pat))
    assert client.post(f"{url}/accept", headers=auth(pat)).json()["status"] == "patient_accepted"

    v = client.patch(f"{url}/plan", json={"doctorPlan": v["plan"]["doctorPlan"]}, headers=auth(doc)).json()
    assert v["status"] == "plan_draft" and v["plan"]["approved"] is False and v["acceptance"]["accepted"] is False
    assert client.get(url, headers=auth(pat)).json()["plan"]["patientPlan"] is None  # hidden again until re-approved


def test_roles_cannot_do_each_others_steps(client):
    doc, code = register_doctor(client, "flow-doc3@demo.test")
    pat = register_patient(client, "9000000203")
    url = f"/api/visits/{client.post('/api/visits', json={'doctorCode': code}, headers=auth(pat)).json()['id']}"
    assert client.post(f"{url}/intake", json={"transcript": "x" * 30}, headers=auth(doc)).json()["error"] == "FORBIDDEN"
    assert client.post(f"{url}/plan/dictation", json={"dictation": "x"}, headers=auth(pat)).json()["error"] == "FORBIDDEN"
    assert client.post(f"{url}/plan/approve", headers=auth(pat)).json()["error"] == "FORBIDDEN"
