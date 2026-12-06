import datetime as dt

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile

from .auth import current_user
from .db import db
from .extract import ALLOWED_EXTENSIONS, extract_profile, file_to_text
from .models import Profile

router = APIRouter(prefix="/profile", tags=["profile"])
MAX_BYTES = 5 * 1024 * 1024

db.profiles.create_index("user_id", unique=True)


def save(user_id: str, profile: Profile, source: str):
    db.profiles.update_one(
        {"user_id": user_id},
        {"$set": {
            "profile": profile.model_dump(),
            "source": source,
            "updated_at": dt.datetime.now(dt.timezone.utc),
        }},
        upsert=True,
    )


@router.get("")
def get_profile(user: dict = Depends(current_user)):
    doc = db.profiles.find_one({"user_id": user["id"]}, {"_id": 0, "user_id": 0})
    return doc or {"profile": None}


@router.post("/upload")
async def upload_cv(file: UploadFile = File(...), user: dict = Depends(current_user)):
    name = (file.filename or "").lower()
    if not name.endswith(ALLOWED_EXTENSIONS):
        raise HTTPException(400, "Please upload a PDF, Word (.docx) or text (.txt) file")
    data = await file.read()
    if len(data) > MAX_BYTES:
        raise HTTPException(413, "The file must be under 5 MB")
    try:
        text = file_to_text(file.filename, data)
    except Exception:
        raise HTTPException(400, "Could not read this file")
    if len(text) < 50:
        raise HTTPException(422, "No text found (scanned file?). Please add your details manually.")
    profile, method = extract_profile(text)
    save(user["id"], profile, method)
    return {"profile": profile.model_dump(), "source": method}


@router.put("")
def save_profile(profile: Profile, user: dict = Depends(current_user)):
    save(user["id"], profile, "manual")
    return {"profile": profile.model_dump(), "source": "manual"}