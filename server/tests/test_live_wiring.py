"""Live mode end to end, with Gemini replaced by a fake that answers with the demo data.
Proves every prompt is built, sent with the right model tier, and carries the safety rules."""
import pytest

from app import ai, gemini, mock_ai
from app.mock_ai import demo
from app.schemas import (DoctorPlan, IntakeResult, PatientPlanDraft, ReadbackResult, TeachbackDraft,
                         VisitDocuments)
from tests.helpers import auth, register_doctor, register_patient


@pytest.fixture
def fake_gemini(monkeypatch):
    calls = []

    async def fake_generate(prompt, model_cls, tier, system):
        calls.append((model_cls.__name__, tier, prompt, system))
        if model_cls is IntakeResult:
            return mock_ai.summarize_story(["x" * 30])
        if model_cls is ReadbackResult:
            return mock_ai.read_back()
        if model_cls is DoctorPlan:
            return mock_ai.structure_plan()
        if model_cls is PatientPlanDraft:
            return mock_ai.patient_version(DoctorPlan.model_validate(demo()["doctorPlan"]))
        if model_cls is TeachbackDraft:
            return mock_ai.quick_check("দুপুর")
        if model_cls is VisitDocuments:
            return mock_ai.write_documents()

    monkeypatch.setattr(ai.settings, "llm_mode", "live")
    monkeypatch.setattr(gemini, "generate", fake_generate)
    return calls


def test_live_flow_uses_every_prompt(client, fake_gemini):
    doc, code = register_doctor(client, "live-doc@demo.test")
    pat = register_patient(client, "9000000301")
    url = f"/api/visits/{client.post('/api/visits', json={'doctorCode': code}, headers=auth(pat)).json()['id']}"
    client.post(f"{url}/intake", json={"transcript": demo()["storyTranscript"]}, headers=auth(pat))
    client.post(f"{url}/confirm-story", headers=auth(pat))
    assert client.post(f"{url}/plan/dictation", json={"dictation": demo()["doctorDictation"]}, headers=auth(doc)).json()["plan"]["consistencyOk"]
    client.post(f"{url}/plan/approve", headers=auth(doc))
    client.post(f"{url}/quick-check", json={"transcript": "..."}, headers=auth(pat))
    client.post(f"{url}/accept", headers=auth(pat))
    assert client.post(f"{url}/documents", headers=auth(pat)).json()["documents"]

    tiers = {name: tier for name, tier, _, _ in fake_gemini}
    assert tiers == {"IntakeResult": "strong", "ReadbackResult": "fast", "DoctorPlan": "fast",
                     "PatientPlanDraft": "strong", "TeachbackDraft": "strong", "VisitDocuments": "fast"}
    prompts = {name: prompt for name, _, prompt, _ in fake_gemini}
    assert demo()["storyTranscript"] in prompts["IntakeResult"] and "বুকে চাপ" in prompts["IntakeResult"]  # idiom hints
    assert "Bengali" in prompts["IntakeResult"] and "English" in prompts["IntakeResult"]  # languages by name
    for name in ("IntakeResult", "ReadbackResult", "PatientPlanDraft", "TeachbackDraft", "VisitDocuments"):
        assert "No medical terms" in prompts[name] and "Never add tips" in prompts[name], name  # patient-facing rules
    assert "NEVER fill in a usual or typical value" in prompts["DoctorPlan"]
    assert all("NEVER diagnose" in system for *_, system in fake_gemini)
