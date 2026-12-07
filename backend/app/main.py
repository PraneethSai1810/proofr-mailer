import os
import threading

from fastapi import Depends, FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .auth import current_user, router as auth_router
from .db import db
from .match import load_rows, router as match_router
from .outreach import router as outreach_router
from .profile import router as profile_router

app = FastAPI(title="Proofr Mailer")
threading.Thread(target=load_rows, daemon=True).start()

app.add_middleware(
    CORSMiddleware,
    allow_origins=[os.getenv("FRONTEND_URL", "http://localhost:5173")],
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router)
app.include_router(profile_router)
app.include_router(match_router)
app.include_router(outreach_router)


@app.get("/health")
def health():
    return {
        "companies": db.companies.count_documents({}),
        "people": db.people.count_documents({}),
    }


@app.get("/me")
def me(user: dict = Depends(current_user)):
    return user