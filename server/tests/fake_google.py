"""A stand-in Google: signs ID tokens with a throwaway key, so the real signature check runs without internet."""
import time
from datetime import datetime, timedelta, timezone

import jwt
from cryptography import x509
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import rsa
from cryptography.x509.oid import NameOID

CLIENT_ID = "ghartak-test.apps.googleusercontent.com"
KEY, STRANGER_KEY = (rsa.generate_private_key(public_exponent=65537, key_size=2048) for _ in range(2))


def certs(*_args, **_kwargs) -> dict:
    name = x509.Name([x509.NameAttribute(NameOID.COMMON_NAME, "fake google")])
    today = datetime.now(timezone.utc)
    cert = (x509.CertificateBuilder().subject_name(name).issuer_name(name).public_key(KEY.public_key())
            .serial_number(1).not_valid_before(today - timedelta(days=1)).not_valid_after(today + timedelta(days=1))
            .sign(KEY, hashes.SHA256()))
    return {"k1": cert.public_bytes(serialization.Encoding.PEM).decode()}


def token(sub="g-1", email="person@gmail.test", key=KEY, **changes) -> str:
    claims = {"iss": "https://accounts.google.com", "aud": CLIENT_ID, "sub": sub, "email": email, "email_verified": True,
              "name": "Test Person (synthetic)", "iat": int(time.time()) - 5, "exp": int(time.time()) + 3600} | changes
    return jwt.encode(claims, key, algorithm="RS256", headers={"kid": "k1"})
