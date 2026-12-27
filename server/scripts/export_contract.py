"""Writes the shared contract for the frontend into ../contract/ (run from server/, MongoDB running):

  contract/schemas/*.json                    JSON Schema of every shape the client sends or receives
  contract/examples/*.json                   real request/response pairs from a full demo visit (mock mode)
  contract/fixtures/consistency_cases.json   plan-vs-patient-plan cases; server and client must agree on each

Re-run after any change to schemas.py, models.py or a route, and commit the result.
"""
import json
import os
import re

os.environ.update(DB_NAME="ghartak_contract", LLM_MODE="mock", JWT_SECRET="contract-export-only-" + "x" * 32)
os.environ["GOOGLE_CLIENT_ID"] = os.environ["TURNSTILE_SECRET"] = os.environ["AZURE_SPEECH_KEY"] = os.environ["ACCESS_CODE"] = ""  # ignore the developer's own .env

from fastapi.testclient import TestClient  # noqa: E402
from pymongo import MongoClient  # noqa: E402

from app import schemas  # noqa: E402
from app.config import CONTRACT_DIR, settings  # noqa: E402
from app.mock_ai import demo  # noqa: E402
from app.models import Visit  # noqa: E402
from app.safety import merge_patient_plan, plan_issues  # noqa: E402

SCHEMA_MODELS = [
    # request bodies
    "RegisterDoctor", "RegisterPatient", "Login", "JoinVisit", "StoryIn", "DictationIn", "PlanEdit", "QuickCheckIn",
    # shapes inside responses
    "IntakeResult", "DoctorPlan", "PatientPlan", "TeachbackResult", "VisitDocuments",
]


def write(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


# ---------- 1. schemas
def visit_view_schema() -> dict:
    """GET /api/visits/{id} returns the Visit document as JSON, with `_id` renamed to `id` plus three extras."""
    s = Visit.model_json_schema(by_alias=True)
    props = s["properties"]
    props["id"] = {"type": "string", "title": "Id"}
    del props["_id"]
    props["patientLanguageTier"] = {"enum": ["verified", "experimental"], "type": "string"}
    card = {"type": "object", "additionalProperties": True}
    props["doctor"] = {**card, "description": "Patient's view only: {name, department, hospital}"}
    props["patient"] = {**card, "description": "Doctor's view only: {name, age, sex, language, homeDistrict}"}
    s["required"] = sorted(set(s.get("required", [])) - {"_id"} | {"id", "patientLanguageTier"})
    s["title"] = "VisitView"
    return s


def export_schemas():
    out = CONTRACT_DIR / "schemas"
    for name in SCHEMA_MODELS:
        write(out / f"{name}.json", getattr(schemas, name).model_json_schema(by_alias=True))
    write(out / "VisitView.json", visit_view_schema())
    return len(SCHEMA_MODELS) + 1


# ---------- 2. examples
class Recorder:
    """Calls the API like the React app would and saves each call as an example file."""

    def __init__(self, client):
        self.client, self.n, self.ids = client, 0, {}

    def stable(self, text: str) -> str:
        text = re.sub(r"eyJ[\w-]+\.[\w-]+\.[\w-]+", "<token>", text)
        return re.sub(r"\b[0-9a-f]{24}\b", lambda m: self.ids.setdefault(m.group(), f"<id-{len(self.ids) + 1}>"), text)

    def call(self, name, method, path, token=None, body=None, expect=200):
        headers = {"Authorization": f"Bearer {token}"} if token else {}
        r = self.client.request(method, path, json=body, headers=headers)
        assert r.status_code == expect, (name, r.status_code, r.text)
        self.n += 1
        record = {"request": {"method": method, "path": path, "auth": "Bearer <token>" if token else None, "body": body},
                  "response": {"status": r.status_code, "body": r.json()}}
        write(CONTRACT_DIR / "examples" / f"{self.n:02d}_{name}.json", json.loads(self.stable(json.dumps(record, ensure_ascii=False))))
        return r.json()


def export_examples():
    MongoClient(settings.mongodb_uri).drop_database(settings.db_name)
    from app.main import app
    with TestClient(app) as c:
        rec = Recorder(c)
        rec.call("health", "GET", "/api/health")
        rec.call("languages", "GET", "/api/languages")
        doctor = rec.call("register_doctor", "POST", "/api/auth/register/doctor", expect=201, body={
            "name": "Dr. Priya (synthetic)", "email": "doctor@demo.test", "password": "demo-doctor-1",
            "hospital": "Demo Medical College, Vellore", "department": "Cardiology", "languages": ["en", "ta"]})
        rec.call("register_patient", "POST", "/api/auth/register/patient", expect=201, body={
            "name": "Ratan M. (synthetic)", "phone": "9000000001", "pin": "1234", "language": "bn", "age": 52, "sex": "M",
            "homeDistrict": "Murshidabad", "homeState": "West Bengal", "localDoctor": {"name": "Dr. Local (synthetic)"},
            "asha": {"name": "Rina (synthetic)"}, "caregiverName": "Sujoy (synthetic)", "consent": True})
        rec.call("login_wrong_pin__error", "POST", "/api/auth/login", body={"role": "patient", "login": "9000000001", "secret": "0000"}, expect=401)
        pat = rec.call("login_patient", "POST", "/api/auth/login", body={"role": "patient", "login": "9000000001", "secret": "1234"})["token"]
        doc = rec.call("login_doctor", "POST", "/api/auth/login", body={"role": "doctor", "login": "doctor@demo.test", "secret": "demo-doctor-1"})["token"]
        rec.call("me", "GET", "/api/me", token=pat)
        rec.call("me_no_token__error", "GET", "/api/me", expect=401)

        code = doctor["user"]["doctorCode"]
        rec.call("join_wrong_code__error", "POST", "/api/visits", token=pat, body={"doctorCode": "DR-XXXX"}, expect=404)
        visit = rec.call("join_visit", "POST", "/api/visits", token=pat, body={"doctorCode": code}, expect=201)
        url = f"/api/visits/{visit['id']}"
        rec.call("patient_visits", "GET", "/api/patient/visits", token=pat)

        rec.call("story_too_short", "POST", f"{url}/intake", token=pat, body={"transcript": "পেটে ব্যথা"})
        rec.call("story", "POST", f"{url}/intake", token=pat, body={"transcript": demo()["storyTranscript"]})
        rec.call("confirm_story", "POST", f"{url}/confirm-story", token=pat)
        rec.call("doctor_queue", "GET", "/api/doctor/queue", token=doc)
        rec.call("visit_doctor_view_with_summary", "GET", url, token=doc)

        v = rec.call("plan_dictation", "POST", f"{url}/plan/dictation", token=doc, body={"dictation": demo()["doctorDictation"]})
        rec.call("visit_patient_view_plan_hidden", "GET", url, token=pat)
        rec.call("quick_check_before_approval__error", "POST", f"{url}/quick-check", token=pat, body={"transcript": "..."}, expect=409)
        plan = v["plan"]["doctorPlan"]
        plan["medicines"][0]["doseAmount"] = 150
        rec.call("plan_edit_dose", "PATCH", f"{url}/plan", token=doc, body={"doctorPlan": plan})
        plan["medicines"][0]["doseAmount"] = 75
        rec.call("plan_edit_back", "PATCH", f"{url}/plan", token=doc, body={"doctorPlan": plan})
        rec.call("approve_plan", "POST", f"{url}/plan/approve", token=doc)
        rec.call("visit_patient_view_approved", "GET", url, token=pat)
        rec.call("played", "POST", f"{url}/played", token=pat)

        rec.call("quick_check_1_mistakes", "POST", f"{url}/quick-check", token=pat, body={"transcript": demo()["quickCheckTranscripts"][0]})
        rec.call("accept_too_early__error", "POST", f"{url}/accept", token=pat, expect=409)
        rec.call("quick_check_2_all_correct", "POST", f"{url}/quick-check", token=pat, body={"transcript": demo()["quickCheckTranscripts"][1]})
        rec.call("accept", "POST", f"{url}/accept", token=pat)
        rec.call("documents", "POST", f"{url}/documents", token=doc)
        rec.call("complete", "POST", f"{url}/complete", token=doc)
        rec.call("visit_not_yours__error", "GET", url, token=rec.call(
            "register_other_doctor", "POST", "/api/auth/register/doctor", expect=201, body={
                "name": "Dr. Other (synthetic)", "email": "other@demo.test", "password": "password123",
                "hospital": "Demo Medical College", "department": "ENT"})["token"], expect=403)
    MongoClient(settings.mongodb_uri).drop_database(settings.db_name)
    return rec.n


# ---------- 3. consistency fixtures (spec 7.3): server and client must give the same verdict
def export_fixtures():
    plan = schemas.DoctorPlan.model_validate(demo()["doctorPlan"])
    good = merge_patient_plan(plan, schemas.PatientPlanDraft.model_validate(demo()["patientPlanDraft"]))

    def case(name, change=None, expect_ok=False, issue=None, doctor=plan, patient_base=good):
        patient = patient_base.model_copy(deep=True)
        if change:
            change(patient)
        issues = plan_issues(doctor, patient)
        assert (not issues) == expect_ok and (issue is None or any(issue in i for i in issues)), (name, issues)
        return {"name": name, "expectOk": expect_ok, "issueMentions": issue,
                "doctorPlan": doctor.model_dump(mode="json", by_alias=True),
                "patientPlan": patient.model_dump(mode="json", by_alias=True)}

    def set_med(field, value):
        return lambda p: setattr(p.medicines[0], field, value)

    twice = plan.model_copy(deep=True)  # a medicine taken twice a day, to test that slot order doesn't matter
    twice.medicines[0].times_per_day, twice.medicines[0].timing = 2, ["morning", "night"]
    twice_good = merge_patient_plan(twice, schemas.PatientPlanDraft.model_validate(demo()["patientPlanDraft"]))

    cases = [
        case("valid", expect_ok=True),
        case("valid: same time slots in another order", lambda p: setattr(p.medicines[0], "timing", ["night", "morning"]),
             expect_ok=True, doctor=twice, patient_base=twice_good),
        case("dropped one of two time slots", lambda p: setattr(p.medicines[0], "timing", ["morning"]),
             issue="timing", doctor=twice, patient_base=twice_good),
        case("changed dose", set_med("dose_amount", 150), issue="dose_amount"),
        case("changed unit", set_med("dose_unit", "tablet"), issue="dose_unit"),
        case("changed times per day", set_med("times_per_day", 2), issue="times_per_day"),
        case("changed timing", set_med("timing", ["night"]), issue="timing"),
        case("changed food relation", set_med("food_relation", "before_food"), issue="food_relation"),
        case("changed duration", set_med("duration_days", 7), issue="duration_days"),
        case("medicine missing (count mismatch)", lambda p: p.medicines.pop(), issue="medicines"),
        case("warning sign missing", lambda p: p.warning_signs.clear(), issue="warning signs"),
        case("test missing", lambda p: p.tests.clear(), issue="tests"),
        case("changed follow-up", lambda p: setattr(p.follow_up, "when", "In 3 weeks"), issue="follow-up"),
    ]
    write(CONTRACT_DIR / "fixtures" / "consistency_cases.json", {
        "_about": "Each case: doctorPlan + patientPlan. expectOk=true means the numbers match. "
                  "The server (safety.plan_issues) and the client (planConsistency.js) must both give this verdict. "
                  "Compare medicines by position: medicineId, name, doseAmount, doseUnit, timesPerDay, foodRelation, "
                  "durationDays, timing as a set; counts of medicines/tests/warningSigns; test/sign ids; followUp.when.",
        "cases": cases})
    return len(cases)


if __name__ == "__main__":
    print("schemas  :", export_schemas())
    print("examples :", export_examples())
    print("fixtures :", export_fixtures())
    print("written to", CONTRACT_DIR)
