from datetime import datetime, timedelta, timezone

import bcrypt
import jwt
from beanie import PydanticObjectId
from fastapi import Depends
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from app.config import settings
from app.errors import ApiError
from app.models import Doctor, Patient


# ---------- passwords and PINs: store only a one-way hash
def hash_secret(secret: str) -> str:
    return bcrypt.hashpw(secret.encode(), bcrypt.gensalt()).decode()


def check_secret(secret: str, hashed: str) -> bool:
    return bcrypt.checkpw(secret.encode(), hashed.encode())


# ---------- login tokens (JWT): a signed note saying "user X with role Y, valid until Z"
def make_token(user_id: PydanticObjectId, role: str) -> str:
    expires = datetime.now(timezone.utc) + timedelta(days=settings.token_days)
    return jwt.encode({"sub": str(user_id), "role": role, "exp": expires}, settings.jwt_secret, algorithm="HS256")


bearer = HTTPBearer(auto_error=False)


async def current_user(cred: HTTPAuthorizationCredentials | None = Depends(bearer)) -> Doctor | Patient:
    """Route dependency: reads 'Authorization: Bearer <token>' and returns the logged-in Doctor or Patient."""
    if cred is None:
        raise ApiError(401, "UNAUTHORIZED", "Please log in.")
    try:
        claims = jwt.decode(cred.credentials, settings.jwt_secret, algorithms=["HS256"])
    except jwt.ExpiredSignatureError:
        raise ApiError(401, "UNAUTHORIZED", "Your login has expired. Please log in again.")
    except jwt.InvalidTokenError:
        raise ApiError(401, "UNAUTHORIZED", "Please log in.")
    model = Doctor if claims["role"] == "doctor" else Patient
    user = await model.get(PydanticObjectId(claims["sub"]))
    if user is None:  # account deleted after the token was issued
        raise ApiError(401, "UNAUTHORIZED", "Please log in.")
    return user


# ---------- what the client may see about a user (never the hashes)
def public(user: Doctor | Patient) -> dict:
    data = user.model_dump(mode="json", by_alias=True, exclude={"password_hash", "pin_hash", "google_sub"})
    data["id"] = data.pop("_id")
    data["role"] = "doctor" if isinstance(user, Doctor) else "patient"
    return data


def session(user: Doctor | Patient) -> dict:
    profile = public(user)
    return {"token": make_token(user.id, profile["role"]), "user": profile}