"""The Gemini wrapper, with a fake Gemini: no API key, no cost, every failure on demand."""
import asyncio
from types import SimpleNamespace

import httpx2
import pytest

from google.genai import errors

from app import gemini
from app.errors import ApiError
from app.schemas import ReadbackResult


class FakeGemini:
    """Stands in for Gemini in tests only. Answers with the given items in order: a text is returned,
    an exception is raised. Records which model was asked what. The real app never uses this."""

    def __init__(self, *answers, delay=0.0):
        self.answers, self.delay, self.prompts, self.models = list(answers), delay, [], []
        self.aio = SimpleNamespace(models=SimpleNamespace(generate_content=self._generate))

    async def _generate(self, model, contents, config):
        self.prompts.append(contents)
        self.models.append(model)
        answer = self.answers.pop(0)  # taken before waiting, so a cancelled (too slow) call uses up its answer
        await asyncio.sleep(self.delay)
        if isinstance(answer, Exception):
            raise answer
        return SimpleNamespace(text=answer)


def busy():
    return errors.ServerError(503, {"error": {"code": 503, "message": "high demand", "status": "UNAVAILABLE"}})


def run(fake, monkeypatch, deadline=None, models="primary-model"):
    monkeypatch.setattr(gemini, "client", lambda: fake)
    monkeypatch.setattr(gemini.settings, "gemini_model_fast", models)
    if deadline:
        monkeypatch.setattr(gemini, "DEADLINE_S", deadline)
    return asyncio.run(gemini.generate("PROMPT", ReadbackResult, "fast", "SYSTEM"))


def test_valid_answer_is_returned(monkeypatch):
    fake = FakeGemini('{"summaryPatientLang": "আপনি বলেছেন..."}')
    assert run(fake, monkeypatch).summary_patient_lang == "আপনি বলেছেন..."
    assert len(fake.prompts) == 1


def test_invalid_answer_is_retried_once_with_the_problems(monkeypatch):
    fake = FakeGemini('{"wrongField": 1}', '{"summaryPatientLang": "ok"}')
    assert run(fake, monkeypatch).summary_patient_lang == "ok"
    assert "summaryPatientLang: Field required" in fake.prompts[1]  # the model is told what to fix


def test_invalid_twice_is_a_502(monkeypatch):
    with pytest.raises(ApiError) as e:
        run(FakeGemini("not json", '{"x": 1}'), monkeypatch)
    assert (e.value.status, e.value.code) == (502, "AI_OUTPUT_INVALID")


def test_slow_answer_is_a_504(monkeypatch):
    with pytest.raises(ApiError) as e:
        run(FakeGemini('{"summaryPatientLang": "ok"}', delay=5), monkeypatch, deadline=3.2)
    assert (e.value.status, e.value.code) == (504, "AI_TIMEOUT")


def test_missing_key_is_a_503(monkeypatch):
    monkeypatch.setattr(gemini, "_client", None)
    monkeypatch.setattr(gemini.settings, "gemini_api_key", "")
    with pytest.raises(ApiError) as e:
        gemini.client()
    assert (e.value.status, e.value.code) == (503, "AI_UNAVAILABLE")


def test_busy_model_falls_back_to_the_next(monkeypatch):
    fake = FakeGemini(busy(), '{"summaryPatientLang": "ok"}')
    assert run(fake, monkeypatch, models="first-model, second-model").summary_patient_lang == "ok"
    assert fake.models == ["first-model", "second-model"]


def test_all_models_busy_until_the_deadline_is_a_503(monkeypatch):
    monkeypatch.setattr(gemini, "ROUND_PAUSE_S", 0.3)
    with pytest.raises(ApiError) as e:
        run(FakeGemini(*[busy() for _ in range(20)]), monkeypatch, models="first-model,second-model", deadline=2.5)
    assert (e.value.status, e.value.code) == (503, "AI_UNAVAILABLE")


def test_all_models_busy_for_a_moment_is_tried_again(monkeypatch):
    monkeypatch.setattr(gemini, "ROUND_PAUSE_S", 0.01)
    fake = FakeGemini(busy(), busy(), '{"summaryPatientLang": "ok"}')
    assert run(fake, monkeypatch, models="first-model,second-model").summary_patient_lang == "ok"
    assert fake.models == ["first-model", "second-model", "first-model"]


def test_model_out_of_quota_is_not_asked_again(monkeypatch):
    monkeypatch.setattr(gemini, "ROUND_PAUSE_S", 0.01)
    no_quota = errors.ClientError(429, {"error": {"code": 429, "message": "quota", "status": "RESOURCE_EXHAUSTED"}})
    fake = FakeGemini(no_quota, busy(), '{"summaryPatientLang": "ok"}')
    assert run(fake, monkeypatch, models="first-model,second-model").summary_patient_lang == "ok"
    assert fake.models == ["first-model", "second-model", "second-model"]
    with pytest.raises(ApiError) as e:  # nothing left to ask: fail at once instead of making the patient wait
        run(FakeGemini(no_quota, no_quota), monkeypatch, models="first-model,second-model")
    assert e.value.status == 503


def test_slow_model_falls_back_within_the_deadline(monkeypatch):
    monkeypatch.setattr(gemini, "PER_MODEL_S", 0.2)
    fake = FakeGemini('{"summaryPatientLang": "late"}', '{"summaryPatientLang": "ok"}', delay=0.3)
    # the first model gets only 0.2 s, so it is abandoned; the last model gets all the time left and answers
    assert run(fake, monkeypatch, models="slow-model,next-model", deadline=2.5).summary_patient_lang == "ok"
    assert fake.models == ["slow-model", "next-model"]


def test_dropped_connection_falls_back_then_is_a_503(monkeypatch):
    fake = FakeGemini(httpx2.ReadError("dropped"), '{"summaryPatientLang": "ok"}')
    assert run(fake, monkeypatch, models="first-model,second-model").summary_patient_lang == "ok"
    with pytest.raises(ApiError) as e:
        run(FakeGemini(httpx2.ConnectError("offline")), monkeypatch, deadline=2.1)
    assert e.value.status == 503
