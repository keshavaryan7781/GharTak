"""Sample visit, own Gemini key, or access code: who may use which AI, and that a visitor's key never leaks."""
import asyncio
import logging
from types import SimpleNamespace

import pytest
from google.genai import errors
from pydantic import ValidationError

from app import gemini
from app.config import Settings
from app.demo import DOCTOR_EMAIL, PATIENT_PHONE, create_demo_accounts
from app.mock_ai import demo
from tests.helpers import auth, register_doctor, register_patient

CODE = "invited-people-only"
KEY = "AQ.visitor-key_" + "k" * 25
WITH_CODE, WITH_KEY, SAMPLE = {"X-Access-Code": CODE}, {"X-Gemini-Key": KEY}, {"X-Sample-Visit": "1"}
STORY = {"transcript": demo()["storyTranscript"]}


def bad_key():
    return errors.ClientError(400, {"error": {"code": 400, "message": f"API key not valid: {KEY}", "status": "INVALID_ARGUMENT",
                                              "details": [{"reason": "API_KEY_INVALID"}]}})


class FakeClient:
    """Stands in for Gemini; remembers whose key it was made with."""
    made = []

    def __init__(self, key, error=None):
        self.key, self.error, self.calls, self.closed = key, error, 0, False
        self.aio = SimpleNamespace(models=SimpleNamespace(generate_content=self._call, list=self._call),
                                   interactions=SimpleNamespace(create=self._call), aclose=self._close)
        FakeClient.made.append(self)

    async def _call(self, **kwargs):
        self.calls += 1
        await asyncio.sleep(0)
        if self.error:
            raise self.error
        return SimpleNamespace(text='{"status": "insufficient", "insufficientMessage": "more"}', output_text="words")

    async def _close(self):
        self.closed = True


@pytest.fixture
def gate(client, monkeypatch):
    """A public site: ACCESS_CODE set, our own key set, Gemini faked."""
    for name, value in {"access_code": CODE, "llm_mode": "live", "gemini_api_key": "OUR-OWN-KEY"}.items():
        monkeypatch.setattr(gemini.settings, name, value)
    FakeClient.made = []
    monkeypatch.setattr(gemini, "_client", None)
    monkeypatch.setattr(gemini, "new_client", FakeClient)
    return client


def new_visit(client, phone, email):
    _, code = register_doctor(client, email)
    pat = register_patient(client, phone)
    return pat, f"/api/visits/{client.post('/api/visits', json={'doctorCode': code}, headers=auth(pat)).json()['id']}"


def test_no_choice_means_no_ai(gate):
    pat, url = new_visit(gate, "9000000901", "acc1@demo.test")
    assert gate.get("/api/health").json()["accessCodeNeeded"] is True
    for path, body in ((f"{url}/intake", STORY), ("/api/voice/speak", {"text": "hello", "lang": "sat"})):
        r = gate.post(path, json=body, headers=auth(pat))
        assert (r.status_code, r.json()["error"]) == (403, "AI_KEY_NEEDED")
    assert FakeClient.made == []


def test_code_uses_our_key_and_a_wrong_code_does_not(gate):
    pat, url = new_visit(gate, "9000000902", "acc2@demo.test")
    r = gate.post(f"{url}/intake", json=STORY, headers=auth(pat) | {"X-Access-Code": "guessed-code"})
    assert (r.status_code, r.json()["error"]) == (403, "ACCESS_CODE_WRONG") and FakeClient.made == []
    assert gate.post(f"{url}/intake", json=STORY, headers=auth(pat) | WITH_CODE).status_code == 200
    assert [c.key for c in FakeClient.made] == ["OUR-OWN-KEY"]


def test_own_key_is_used_for_that_request_only(gate):
    pat, url = new_visit(gate, "9000000903", "acc3@demo.test")
    assert gate.post(f"{url}/intake", json=STORY, headers=auth(pat) | WITH_KEY).status_code == 200
    r = gate.post("/api/voice/listen", content=b"sound", headers=auth(pat) | WITH_KEY | {"Content-Type": "audio/webm"})
    assert r.json() == {"text": "words"}
    assert {c.key for c in FakeClient.made} == {KEY} and all(c.closed for c in FakeClient.made)
    assert gemini.visitor_client.get() is None
    assert gate.post(f"{url}/intake", json=STORY, headers=auth(pat)).status_code == 403  # the next request has no key again


def test_two_people_at_once_keep_their_own_keys(monkeypatch):
    monkeypatch.setattr(gemini, "new_client", FakeClient)

    async def request(key):
        gemini.visitor_client.set(gemini.new_client(key))
        await asyncio.sleep(0.01)
        return gemini.client().key

    async def both():
        return await asyncio.gather(*(asyncio.create_task(request(k)) for k in ("first", "second")))
    assert asyncio.run(both()) == ["first", "second"]


def test_refused_key_says_so_and_is_never_shown_or_logged(gate, monkeypatch, caplog):
    caplog.set_level(logging.DEBUG)
    monkeypatch.setattr(gemini, "new_client", lambda key: FakeClient(key, bad_key()))
    pat, url = new_visit(gate, "9000000904", "acc4@demo.test")
    answers = [gate.post("/api/ai-access", headers=WITH_KEY),
               gate.post(f"{url}/intake", json=STORY, headers=auth(pat) | WITH_KEY),
               gate.post("/api/voice/listen", content=b"x", headers=auth(pat) | WITH_KEY | {"Content-Type": "audio/webm"})]
    for r in answers:
        assert (r.status_code, r.json()["error"]) == (403, "AI_KEY_INVALID") and KEY not in r.text
    assert KEY not in caplog.text and KEY not in gate.get(url, headers=auth(pat)).text


def test_checking_a_key_or_code(gate):
    assert gate.post("/api/ai-access", headers=WITH_KEY).json() == {"ok": True}
    assert gate.post("/api/ai-access", headers=WITH_CODE).json() == {"ok": True}
    assert gate.post("/api/ai-access").json()["error"] == "ACCESS_CODE_WRONG"
    assert gate.post("/api/ai-access", headers={"X-Gemini-Key": "not a key"}).json()["error"] == "AI_KEY_INVALID"


def test_sample_answers_only_between_the_sample_accounts(gate):
    gate.portal.call(create_demo_accounts, True)
    pat = gate.post("/api/auth/login", json={"role": "patient", "login": PATIENT_PHONE, "secret": "1234"}).json()["token"]
    doc = gate.post("/api/auth/login", json={"role": "doctor", "login": DOCTOR_EMAIL, "secret": "demo-doctor-1"}).json()["token"]
    url = f"/api/visits/{gate.post('/api/visits', json={'doctorCode': 'DR-DEMO1'}, headers=auth(pat)).json()['id']}"
    texts = gate.get("/api/sample").json()

    def step(token, path, body=None):
        r = gate.post(f"{url}/{path}", json=body, headers=auth(token) | SAMPLE)
        assert r.status_code == 200, (path, r.text)
        return r.json()
    step(pat, "intake", {"transcript": texts["story"]})
    step(pat, "confirm-story")
    assert step(doc, "plan/dictation", {"dictation": texts["dictation"]})["plan"]["consistencyOk"]
    step(doc, "plan/approve")
    assert not step(pat, "quick-check", {"transcript": texts["recall"][0]})["allHighSeverityCorrect"]
    assert step(pat, "quick-check", {"transcript": texts["recall"][1]})["allHighSeverityCorrect"]
    step(pat, "accept")
    assert step(pat, "documents")["documents"]
    assert FakeClient.made == []  # no key was used, not even ours

    # the next visitor on the shared sample login starts fresh; a real patient who taps twice keeps their visit
    ids = [gate.post("/api/visits", json={"doctorCode": "DR-DEMO1"}, headers=auth(pat)).json()["id"] for _ in range(2)]
    assert ids[0] != ids[1]

    # a real person never gets prepared answers, and neither does a real doctor seeing the sample patient
    _, real_code = register_doctor(gate, "acc5@demo.test")
    real = register_patient(gate, "9000000905")
    twice = [gate.post("/api/visits", json={"doctorCode": real_code}, headers=auth(real)).json()["id"] for _ in range(2)]
    assert twice[0] == twice[1]
    real_url = f"/api/visits/{twice[0]}"
    assert gate.post(f"{real_url}/intake", json=STORY, headers=auth(real) | SAMPLE).json()["error"] == "SAMPLE_ONLY"
    _, code = register_doctor(gate, "acc6@demo.test")
    mixed = f"/api/visits/{gate.post('/api/visits', json={'doctorCode': code}, headers=auth(pat)).json()['id']}"
    assert gate.post(f"{mixed}/intake", json=STORY, headers=auth(pat) | SAMPLE).json()["error"] == "SAMPLE_ONLY"


def test_access_code_must_be_hard_to_guess():
    with pytest.raises(ValidationError):
        Settings(_env_file=None, access_code="1234")
    assert Settings(_env_file=None, access_code=" long-enough-1 ").access_code == "long-enough-1"


def test_website_may_send_the_new_headers(client):
    r = client.options("/api/ai-access", headers={"Origin": "http://localhost:5173", "Access-Control-Request-Method": "POST",
                                                  "Access-Control-Request-Headers": "x-gemini-key,x-access-code,x-sample-visit"})
    assert r.status_code == 200
