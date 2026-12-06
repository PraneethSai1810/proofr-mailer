import os
import uuid
import datetime as dt

import bcrypt
import jwt
from bson import ObjectId
from fastapi import APIRouter, Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pydantic import BaseModel, EmailStr, Field

from .db import db

SECRET = os.environ["JWT_SECRET"]
router = APIRouter(prefix="/auth", tags=["auth"])
bearer = HTTPBearer()

db.users.create_index("email", unique=True)


class Creds(BaseModel):
    email: EmailStr
    password: str = Field(min_length=6, max_length=72)


def make_token(user_id: str) -> str:
    payload = {
        "sub": user_id,
        "exp": dt.datetime.now(dt.timezone.utc) + dt.timedelta(days=7),
    }
    return jwt.encode(payload, SECRET, algorithm="HS256")


def current_user(cred: HTTPAuthorizationCredentials = Depends(bearer)) -> dict:
    try:
        uid = jwt.decode(cred.credentials, SECRET, algorithms=["HS256"])["sub"]
    except jwt.PyJWTError:
        raise HTTPException(401, "Invalid or expired token")
    user = db.users.find_one({"_id": ObjectId(uid)})
    if not user:
        raise HTTPException(401, "User not found")
    return {"id": str(user["_id"]), "email": user["email"], "is_guest": user.get("is_guest", False)}


@router.post("/signup")
def signup(c: Creds):
    email = c.email.lower()
    if db.users.find_one({"email": email}):
        raise HTTPException(409, "Email already registered")
    hashed = bcrypt.hashpw(c.password.encode(), bcrypt.gensalt())
    res = db.users.insert_one({
        "email": email,
        "password_hash": hashed,
        "is_guest": False,
        "created_at": dt.datetime.now(dt.timezone.utc),
    })
    return {"token": make_token(str(res.inserted_id)), "email": email}


@router.post("/login")
def login(c: Creds):
    email = c.email.lower()
    user = db.users.find_one({"email": email})
    if not user or not bcrypt.checkpw(c.password.encode(), user["password_hash"]):
        raise HTTPException(401, "Wrong email or password")
    return {"token": make_token(str(user["_id"])), "email": email}


@router.post("/guest")
def guest():
    email = f"guest-{uuid.uuid4().hex[:10]}@guest.local"
    res = db.users.insert_one({
        "email": email,
        "is_guest": True,
        "created_at": dt.datetime.now(dt.timezone.utc),
    })
    return {"token": make_token(str(res.inserted_id)), "email": "Guest"}