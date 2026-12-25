"""Mic button and backup voice, with a fake Gemini: no key, no cost."""
import asyncio
from types import SimpleNamespace
from xml.etree import ElementTree

import httpx
import pytest

from app import gemini, voice
from app.errors import ApiError
from tests.helpers import auth, register_patient


class FakeSpeech:
    """Answers come in order; an exception is raised instead of returned."""

    def __init__(self, *answers):
        self.answers, self.calls = list(answers), []
        self.aio = SimpleNamespace(interactions=SimpleNamespace(create=self._next),
                                   models=SimpleNamespace(generate_content=self._next))

    async def _next(self, **kwargs):
        self.calls.append(kwargs)
        answer = self.answers.pop(0)
        if isinstance(answer, Exception):
            raise answer
        return answer


def heard(text):
    return SimpleNamespace(output_text=text)


def spoken(data, mime_type="audio/wav"):
    return SimpleNamespace(parts=[SimpleNamespace(inline_data=SimpleNamespace(data=data, mime_type=mime_type))])


@pytest.fixture
def fake(monkeypatch):
    def use(*answers):
        speech = FakeSpeech(*answers)
        monkeypatch.setattr(gemini, "client", lambda: speech)
        return speech
    monkeypatch.setattr(voice.settings, "llm_mode", "live")
    monkeypatch.setattr(voice.settings, "gemini_model_listen", "listen-1,listen-2")
    monkeypatch.setattr(voice.settings, "gemini_model_speak", "speak-1,speak-2")
    voice._spoken.clear()
    return use


def test_words_are_kept_exactly_and_not_stored_by_google(fake):
    speech = fake(heard(" দুই মাস ধরে গ্যাস "))
    assert asyncio.run(voice.transcribe(b"sound", "audio/webm")) == "দুই মাস ধরে গ্যাস"
    call = speech.calls[0]
    assert call["generation_config"]["transcription_config"]["mode"] == {"type": "verbatim"}
    assert call["store"] is False


def test_failing_voice_model_falls_back(fake):
    speech = fake(RuntimeError("busy"), heard("হ্যাঁ"))
    assert asyncio.run(voice.transcribe(b"sound", "audio/webm")) == "হ্যাঁ"
    assert [c["model"] for c in speech.calls] == ["listen-1", "listen-2"]


def test_all_voice_models_failing_is_a_503(fake):
    fake(RuntimeError("busy"), RuntimeError("busy"))
    with pytest.raises(ApiError) as e:
        asyncio.run(voice.transcribe(b"sound", "audio/webm"))
    assert (e.value.status, e.value.code) == (503, "VOICE_UNAVAILABLE")


def test_silence_is_empty_text_not_an_error(fake):
    fake(heard(None))
    assert asyncio.run(voice.transcribe(b"sound", "audio/webm")) == ""


def test_same_sentence_is_generated_once(fake):
    speech = fake(spoken(b"\x00\x00" * 100, "audio/L16;rate=24000"))
    first = asyncio.run(voice.speak("দুপুরে খাবেন"))
    assert first[:4] == b"RIFF"  # raw samples get a WAV header, or browsers cannot play them
    assert asyncio.run(voice.speak("দুপুরে খাবেন")) == first and len(speech.calls) == 1


def test_voice_routes(client, fake):
    url, webm = "/api/voice/listen", {"Content-Type": "audio/webm;codecs=opus"}
    assert client.post(url, content=b"sound", headers=webm).status_code == 401  # strangers cannot use up the quota
    login = auth(register_patient(client, "9000000401"))
    speech = fake(heard("পেট ব্যথা"), spoken(b"RIFFdata"))
    r = client.post(url, content=b"x" * 500_000, headers=login | webm)  # bigger than the JSON limit
    assert r.json() == {"text": "পেট ব্যথা"} and speech.calls[0]["input"][0]["mime_type"] == "audio/webm"
    assert client.post(url, content=b"x" * 3_000_001, headers=login | webm).status_code == 413
    assert client.post(url, content=b"", headers=login | webm).status_code == 400
    assert client.post(url, content=b"x", headers=login | {"Content-Type": "text/plain"}).status_code == 415
    r = client.post("/api/voice/speak", json={"text": "পেট ব্যথা"}, headers=login)
    assert r.content == b"RIFFdata" and r.headers["content-type"] == "audio/wav"


def test_demo_mode_says_voice_is_unavailable(client):
    login = auth(register_patient(client, "9000000402"))
    r = client.post("/api/voice/listen", content=b"x", headers=login | {"Content-Type": "audio/webm"})
    assert (r.status_code, r.json()["error"]) == (503, "VOICE_UNAVAILABLE")


@pytest.fixture
def azure(monkeypatch):
    """Turns Azure on and answers instead of it. Set .status to make it fail."""
    seen = SimpleNamespace(status=200, requests=[])

    def answer(request):
        seen.requests.append(request)
        return httpx.Response(seen.status, content=b"mp3 sound" if seen.status == 200 else b"")

    real = httpx.AsyncClient
    monkeypatch.setattr(voice.httpx, "AsyncClient", lambda **kw: real(transport=httpx.MockTransport(answer), **kw))
    monkeypatch.setattr(voice.settings, "azure_speech_key", "test-key")
    return seen


def test_azure_speaks_first_in_the_right_voice(client, fake, azure):
    gemini_calls = fake().calls
    login = auth(register_patient(client, "9000000403"))
    r = client.post("/api/voice/speak", json={"text": "খাবার < 2 ঘণ্টা & জল", "lang": "bn-IN"}, headers=login)
    assert r.content == b"mp3 sound" and r.headers["content-type"] == "audio/mpeg" and gemini_calls == []
    sent = ElementTree.fromstring(azure.requests[0].content)  # still valid XML with < and & in the text
    assert sent[0].attrib["name"] == "bn-IN-TanishaaNeural" and "".join(sent.itertext()) == "খাবার < ২ ঘণ্টা & জল"
    assert "bn" in client.get("/api/health").json()["voiceLanguages"]


def test_gemini_speaks_when_azure_cannot(fake, azure):
    speech = fake(spoken(b"RIFF1"), spoken(b"RIFF2"))
    assert asyncio.run(voice.speak("हम जाइब", "mai-IN")) == b"RIFF1" and azure.requests == []  # no Maithili voice there
    azure.status = 429  # free limit reached
    assert asyncio.run(voice.speak("पानी पिएं", "hi-IN")) == b"RIFF2" and len(speech.calls) == 2


def test_no_azure_key_means_no_voice_languages(client):
    assert client.get("/api/health").json()["voiceLanguages"] == []


@pytest.mark.parametrize("lang, text, said", [
    ("as", "650 mg ৰ এটা", "৬৫০ মিলিগ্ৰাম ৰ এটা"),
    ("bn", "2.5mg-এর, 10 ml, 250 mcg", "২.৫ মিলিগ্রাম-এর, ১০ মিলিলিটার, ২৫০ মাইক্রোগ্রাম"),
    ("ne", "५०० mg र 1 g", "५०० मिलिग्राम र १ ग्राम"),
    ("bn", "৭৫ মিলিগ্রাম, Omega 3 gel", "৭৫ মিলিগ্রাম, Omega ৩ gel"),
    ("hi", "500 mg", "500 mg"),
])
def test_doses_are_written_for_the_voice(lang, text, said):
    assert voice._as_spoken(text, lang) == said
