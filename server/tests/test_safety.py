"""The safety rules on their own, without HTTP."""
import pytest

from app.mock_ai import demo
from app.safety import complete_quick_check, draft_issues, merge_patient_plan, plan_issues, tidy_plan
from app.schemas import DoctorPlan, PatientPlanDraft, TeachbackDraft


@pytest.fixture
def plan():
    return DoctorPlan.model_validate(demo()["doctorPlan"])


@pytest.fixture
def draft():
    return PatientPlanDraft.model_validate(demo()["patientPlanDraft"])


def test_valid_plan_has_no_issues(plan, draft):
    assert draft_issues(plan, draft) == []
    assert plan_issues(plan, merge_patient_plan(plan, draft)) == []


def test_merge_copies_numbers_from_the_doctor(plan, draft):
    merged = merge_patient_plan(plan, draft)
    assert merged.medicines[0].dose_amount == 75 and merged.medicines[0].timing == ["afternoon"]


def test_changed_dose_is_caught(plan, draft):
    patient = merge_patient_plan(plan, draft)
    patient.medicines[0].dose_amount = 150
    assert any("dose_amount" in i for i in plan_issues(plan, patient))


def test_changed_timing_is_caught(plan, draft):
    patient = merge_patient_plan(plan, draft)
    patient.medicines[0].timing = ["night"]
    assert any("timing" in i for i in plan_issues(plan, patient))


def test_missing_warning_sign_is_caught(plan, draft):
    draft.warning_signs = []
    assert any("warning sign missing" in i for i in draft_issues(plan, draft))


def test_extra_medicine_or_extra_advice_is_caught(plan, draft):
    draft.medicines.append(draft.medicines[0].model_copy(update={"id": "m9"}))
    draft.lifestyle_patient_lang.append("Drink warm milk with turmeric")  # advice the doctor never gave
    issues = draft_issues(plan, draft)
    assert any("not in the plan: m9" in i for i in issues) and any("advice" in i for i in issues)


def test_tidy_plan_numbers_ids_and_lists_missing_values():
    plan = DoctorPlan.model_validate({"medicines": [{"medicineId": "x", "name": "Pill", "doseAmount": None, "doseUnit": "",
                                                     "timesPerDay": None, "timing": [], "foodRelation": "not_specified",
                                                     "durationDays": None}], "followUp": {"when": None}})
    plan = tidy_plan(plan)
    assert plan.medicines[0].medicine_id == "m1"
    assert "dose" in plan.unclear_items[0] and "time of day" in plan.unclear_items[0]


def test_quick_check_fills_skipped_items_and_computes_done(plan, draft):
    patient = merge_patient_plan(plan, draft)
    lazy = TeachbackDraft.model_validate({"items": [{"refId": "m1", "status": "correct", "severity": "high"},
                                                    {"refId": "zz", "status": "correct", "severity": "low"}]})
    r = complete_quick_check(plan, patient, lazy, "...")
    refs = [i.ref_id for i in r.items]
    assert refs == ["m1", "m2", "t1", "w1", "followUp"]  # unknown 'zz' dropped, skipped ones added
    by = {i.ref_id: i for i in r.items}
    assert by["m1"].severity == "low"  # correct is never high
    assert by["w1"].status == "missing" and by["w1"].severity == "high" and by["w1"].re_explanation_patient_lang
    assert r.all_high_severity_correct is False


def test_sentence_must_state_the_dose(plan, draft):
    assert draft_issues(plan, draft) == []  # demo sentences say ৭৫ and ২০ (Bengali digits)
    draft.medicines[0].text_patient_lang = "অ্যাসপিরিন — দিনে ১ বার, দুপুরে খাওয়ার পরে।"  # dose dropped
    assert any("does not say the dose 75" in i for i in draft_issues(plan, draft))
    draft.medicines[0].text_patient_lang = "Aspirin 50 mg once a day"  # wrong dose
    assert any("does not say the dose 75" in i for i in draft_issues(plan, draft))


def test_app_starts_without_any_settings(monkeypatch):
    """Hackathon rule: no .env and no keys must still start (demo mode, random login secret)."""
    from app.config import Settings
    for var in ("LLM_MODE", "GEMINI_API_KEY", "JWT_SECRET"):
        monkeypatch.delenv(var, raising=False)
    s = Settings(_env_file=None)
    assert s.ai_mode == "mock" and len(s.jwt_secret) >= 32
    assert Settings(_env_file=None, gemini_api_key="x").ai_mode == "live"
