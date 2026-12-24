"""Sign in with Google: only a note signed by Google, for this app, still valid and with a verified email gets in."""
import time

import pytest
from google.auth.exceptions import TransportError
from google.oauth2 import id_token

from app.config import settings
from tests import fake_google
from tests.fake_google import CLIENT_ID, STRANGER_KEY, token
from tests.helpers import auth, register_doctor

DOCTOR = {"name": "Dr. G (synthetic)", "hospital": "Demo Medical College", "department": "Cardiology"}
PATIENT = {"name": "P (synthetic)", "language": "hi", "consent": True}


@pytest.fixture
def google(monkeypatch):
    monkeypatch.setattr(settings, "google_client_id", CLIENT_ID)
    monkeypatch.setattr(id_token, "_fetch_certs", fake_google.certs)


def sign_in(client, credential, role="patient"):
    return client.post("/api/auth/google", json={"role": role, "credential": credential})


@pytest.mark.parametrize("bad", [
    {"key": STRANGER_KEY}, {"aud": "another-app.apps.googleusercontent.com"}, {"iss": "https://evil.example"},
    {"exp": int(time.time()) - 600, "iat": int(time.time()) - 4200}, {"email_verified": False}])
def test_forged_foreign_expired_or_unverified_notes_are_refused(client, google, bad):
    r = sign_in(client, token(**bad))
    assert (r.status_code, r.json()["error"]) == (401, "GOOGLE_REJECTED")
    body = PATIENT | {"phone": "9000000600", "googleCredential": token(**bad)}
    assert client.post("/api/auth/register/patient", json=body).status_code == 401


def test_garbage_and_google_being_down(client, google, monkeypatch):
    assert sign_in(client, "not-a-token").status_code == 401

    def down(*_a, **_k):
        raise TransportError("offline")
    monkeypatch.setattr(id_token, "_fetch_certs", down)
    assert sign_in(client, token()).status_code == 503


def test_doctor_signs_up_with_google_then_signs_in(client, google):
    cred = token(sub="g-doc", email="Dr.G@gmail.test")
    r = sign_in(client, cred, "doctor")
    assert (r.status_code, r.json()["error"]) == (404, "NO_ACCOUNT") and r.json()["detail"]["email"] == "dr.g@gmail.test"
    # an email typed next to the credential is ignored: only Google's verified one counts
    r = client.post("/api/auth/register/doctor", json=DOCTOR | {"googleCredential": cred, "email": "boss@hospital.test"})
    assert r.status_code == 201 and r.json()["user"]["email"] == "dr.g@gmail.test"
    assert not {"googleSub", "passwordHash"} & r.json()["user"].keys()
    assert sign_in(client, cred, "doctor").json()["user"]["id"] == r.json()["user"]["id"]
    again = client.post("/api/auth/register/doctor", json=DOCTOR | {"googleCredential": cred})
    assert again.json()["user"]["id"] == r.json()["user"]["id"]  # signed in, no second account
    assert client.post("/api/auth/login", json={"role": "doctor", "login": "dr.g@gmail.test", "secret": "x"}).status_code == 401


def test_new_doctors_cannot_skip_google(client, google):
    r = client.post("/api/auth/register/doctor", json=DOCTOR | {"email": "fake@made-up.test", "password": "password123"})
    assert (r.status_code, r.json()["error"]) == (400, "GOOGLE_REQUIRED")


def test_old_password_account_is_not_taken_over(client, monkeypatch):
    register_doctor(client, "old@gmail.test")
    monkeypatch.setattr(settings, "google_client_id", CLIENT_ID)
    monkeypatch.setattr(id_token, "_fetch_certs", fake_google.certs)
    assert sign_in(client, token(sub="g-old", email="old@gmail.test"), "doctor").status_code == 409


def test_patient_can_use_google_or_a_pin(client, google):
    cred = token(sub="g-pat", email="pat@gmail.test")
    r = client.post("/api/auth/register/patient", json=PATIENT | {"phone": "9000000601", "googleCredential": cred})
    assert r.status_code == 201
    assert client.get("/api/me", headers=auth(sign_in(client, cred).json()["token"])).json()["phone"] == "9000000601"
    assert client.post("/api/auth/register/patient", json=PATIENT | {"phone": "9000000602", "pin": "1234"}).status_code == 201
    assert client.post("/api/auth/register/patient", json=PATIENT | {"phone": "9000000603"}).status_code == 400


def test_google_is_off_without_a_client_id(client):
    assert sign_in(client, token()).json()["error"] == "GOOGLE_OFF"
    assert client.get("/api/health").json()["googleClientId"] == ""


def test_returning_google_patient_never_gets_stuck(client, google):
    mine, other = token(sub="g-back", email="back@gmail.test"), token(sub="g-else", email="else@gmail.test")
    first = client.post("/api/auth/register/patient", json=PATIENT | {"phone": "9000000610", "googleCredential": mine}).json()
    # fills the sign-up form again, even with another number: signed in to the same account
    again = client.post("/api/auth/register/patient", json=PATIENT | {"phone": "9000000611", "googleCredential": mine}).json()
    assert again["user"]["id"] == first["user"]["id"] and again["user"]["phone"] == "9000000610"
    # wrong tab: told that this Google account is a patient
    assert sign_in(client, mine, "doctor").json()["detail"]["otherRole"] == "patient"
    assert sign_in(client, other).json()["detail"]["otherRole"] is None
    # a different Google account cannot get in by typing someone's phone number
    r = client.post("/api/auth/register/patient", json=PATIENT | {"phone": "9000000610", "googleCredential": other})
    assert r.status_code == 409 and "same Google account" in r.json()["detail"]
