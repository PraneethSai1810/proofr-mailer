import re
import threading
import os
import pathlib


import numpy as np
from fastapi import APIRouter, Depends, HTTPException, Query

from .auth import current_user
from .db import db
from .models import Profile

router = APIRouter(tags=["matching"])

WEIGHTS = {
    "semantic": 0.30,
    "college": 0.20,
    "sector": 0.15,
    "company": 0.10,
    "skills": 0.10,
    "city": 0.10,
    "role": 0.05,
}
STOP = {
    "of", "the", "and", "for", "in", "at", "college", "engineering", "university",
    "institute", "school", "technology", "sciences", "science", "indian",
}
CITY_ALIASES = {
    "bangalore": "bengaluru",
    "gurgaon": "gurugram",
    "new delhi": "delhi",
    "delhi ncr": "delhi",
}
TECH_FOUNDER = re.compile(
    r"\b(cto|chief technology|technical|engineer\w*|head of (engineering|tech\w*)|vp.{0,10}eng\w*)\b",
    re.IGNORECASE,
)
TECH_TARGET = re.compile(
    r"(develop|engineer|software|full.?stack|backend|frontend|devops|\bml\b|\bai\b|data)",
    re.IGNORECASE,
)

_lock = threading.Lock()
_model = None
_rows: list[dict] | None = None


# ---------- text helpers ----------
def tokens(s) -> set[str]:
    return {t for t in re.findall(r"[a-z0-9+#]+", (s or "").lower()) if t not in STOP and len(t) > 1}


def split_list(s) -> list[str]:
    return [x.strip() for x in re.split(r"[;,|]", s or "") if x.strip()]


def same_school(a: str, b: str) -> bool:
    ta, tb = tokens(a), tokens(b)
    if not ta or not tb:
        return False
    if ta == tb:
        return True
    inter = ta & tb
    return len(inter) >= 2 and len(inter) / min(len(ta), len(tb)) >= 0.6


def same_name(a: str, b: str) -> bool:
    ta, tb = tokens(a), tokens(b)
    return bool(ta and tb and (ta <= tb or tb <= ta))


def norm_city(c) -> str:
    c = (c or "").strip().lower()
    return CITY_ALIASES.get(c, c) if c != "unknown" else ""


# ---------- embeddings ----------
CACHE_DIR = os.getenv(
    "FASTEMBED_CACHE", str(pathlib.Path(__file__).resolve().parents[1] / ".models")
)


def _embed(texts: list[str]) -> np.ndarray:
    global _model
    if os.getenv("DISABLE_EMBEDDINGS") == "1":
        raise RuntimeError("Embeddings disabled")
    if _model is None:
        from fastembed import TextEmbedding
        _model = TextEmbedding("BAAI/bge-small-en-v1.5", cache_dir=CACHE_DIR)
    vecs = np.array(list(_model.embed(texts)), dtype=np.float32)
    return vecs / (np.linalg.norm(vecs, axis=1, keepdims=True) + 1e-9)

def load_rows() -> list[dict]:
    global _rows
    with _lock:
        people = list(db.people.find({}, {"_id": 0}))
        if _rows is not None and len(_rows) == len(people):
            return _rows
        companies = {c["company_id"]: c for c in db.companies.find({}, {"_id": 0})}
        rows = []
        for p in people:
            c = companies.get(p["company_id"])
            if not c:
                continue
            text = (
                f"{p.get('role') or 'Founder'} of {c.get('company')}. "
                f"{c.get('one_line_description') or ''}. Sector: {c.get('sector') or ''}. "
                f"Studied at {p.get('founders_college') or ''}. "
                f"Previously at {p.get('previous_companies') or ''}."
            )
            rows.append({"person": p, "company": c, "text": text, "vec": None})
        try:
            vecs = _embed([r["text"] for r in rows])
            for r, v in zip(rows, vecs):
                r["vec"] = v
        except Exception as e:
            print("Embeddings unavailable, using token overlap instead:", e)
        _rows = rows
        return rows


def semantic_scores(user_text: str, rows: list[dict]) -> np.ndarray:
    try:
        if any(r["vec"] is None for r in rows):
            raise ValueError("no embeddings")
        u = _embed([user_text])[0]
        sims = np.array([float(r["vec"] @ u) for r in rows])
    except Exception:
        ut = tokens(user_text)
        sims = np.array([
            len(ut & tokens(r["text"])) / (len(ut | tokens(r["text"])) or 1) for r in rows
        ])
    lo, hi = sims.min(), sims.max()
    return (sims - lo) / (hi - lo + 1e-9)


# ---------- scoring ----------
def build_user_text(p: Profile) -> str:
    parts = [
        p.about,
        ", ".join(p.skills),
        ", ".join(p.interests),
        ", ".join(p.target_sectors),
        ", ".join(p.target_roles),
    ]
    parts += [f"{x.name}: {x.description} ({', '.join(x.tech)})" for x in p.projects]
    parts += [f"{e.role} at {e.company}" for e in p.experience]
    return ". ".join(x for x in parts if x)


def score_row(p: Profile, row: dict, sem: float) -> dict:
    person, comp = row["person"], row["company"]
    reasons: list[str] = []
    shared: dict = {}

    # same college
    school = next(
        (s for s in split_list(person.get("founders_college"))
         if any(same_school(s, e.institution) for e in p.education)),
        None,
    )
    if school:
        shared["college"] = school
        reasons.append(f"You both studied at {school}")

    # shared past company
    mine = [e.company for e in p.experience]
    common = next(
        (c for c in split_list(person.get("previous_companies"))
         if any(same_name(c, m) for m in mine)),
        None,
    )
    if common:
        shared["company"] = common
        reasons.append(f"{person['founder_name']} worked at {common}, like you")

    # target sector
    ctoks = tokens(comp.get("sector"))
    sector_hit = bool(ctoks) and any(tokens(s) & ctoks for s in p.target_sectors)
    if sector_hit:
        shared["sector"] = comp.get("sector")
        reasons.append(f"Works in {comp.get('sector')}, one of your target sectors")

    # same city
    mycity = norm_city(p.city)
    city_name = None
    if mycity:
        if norm_city(comp.get("hq_city")) == mycity:
            city_name = comp.get("hq_city")
        elif norm_city(person.get("location")) == mycity:
            city_name = person.get("location")
    if city_name:
        shared["city"] = city_name
        reasons.append(f"Based in {city_name}, like you")

    # skills relevant to the company
    my_skills = list(dict.fromkeys(p.skills + [t for pr in p.projects for t in pr.tech]))
    text_toks = tokens(f"{comp.get('one_line_description') or ''} {comp.get('sector') or ''}")
    matched = [s for s in my_skills if tokens(s) and tokens(s) <= text_toks][:4]
    if matched:
        shared["skills"] = matched
        reasons.append(f"Their product relates to your skills: {', '.join(matched[:3])}")

    # technical founder when you target an engineering role
    role_hit = bool(
        TECH_TARGET.search(" ".join(p.target_roles))
        and TECH_FOUNDER.search(person.get("role") or "")
    )
    if role_hit:
        reasons.append(f"As {person.get('role')}, they are close to engineering decisions")

    if sem >= 0.75:
        reasons.append("Their company focus is close to your projects and interests")
    if not reasons:
        reasons.append("Closest overall fit to your profile among the startups in the database")

    total = (
        WEIGHTS["semantic"] * sem
        + WEIGHTS["college"] * bool(school)
        + WEIGHTS["sector"] * sector_hit
        + WEIGHTS["company"] * bool(common)
        + WEIGHTS["skills"] * min(len(matched) / 2, 1)
        + WEIGHTS["city"] * bool(city_name)
        + WEIGHTS["role"] * role_hit
    )
    return {
        "person_id": person["person_id"],
        "name": person["founder_name"],
        "role": person.get("role"),
        "college": person.get("founders_college"),
        "company_id": comp["company_id"],
        "company": comp.get("company"),
        "sector": comp.get("sector"),
        "city": comp.get("hq_city"),
        "score": round(total * 100),
        "reasons": reasons,
        "shared": shared,
    }


def get_profile(user_id: str) -> Profile:
    doc = db.profiles.find_one({"user_id": user_id})
    if not doc:
        raise HTTPException(400, "Add your profile first (upload a CV or fill the form)")
    return Profile.model_validate(doc["profile"])


def rank(p: Profile) -> list[dict]:
    rows = load_rows()
    if not rows:
        raise HTTPException(500, "Database is empty. Run scripts/seed.py")
    user_text = build_user_text(p)
    if not user_text:
        raise HTTPException(400, "Your profile has no content to match on")
    sems = semantic_scores(user_text, rows)
    results = [score_row(p, r, float(s)) for r, s in zip(rows, sems)]
    return sorted(results, key=lambda x: x["score"], reverse=True)


def find_match(p: Profile, person_id: str) -> dict | None:
    return next((m for m in rank(p) if m["person_id"] == person_id), None)

_rank_cache: dict[str, tuple[str, list[dict]]] = {}


def rank_cached(user_id: str) -> list[dict]:
    doc = db.profiles.find_one({"user_id": user_id})
    if not doc:
        raise HTTPException(400, "Add your profile first (upload a CV or fill the form)")
    stamp = str(doc.get("updated_at"))
    hit = _rank_cache.get(user_id)
    if hit and hit[0] == stamp:
        return hit[1]
    results = rank(Profile.model_validate(doc["profile"]))
    if len(_rank_cache) > 200:
        _rank_cache.clear()
    _rank_cache[user_id] = (stamp, results)
    return results


# ---------- endpoints ----------
@router.get("/matches")
def matches(
    limit: int = Query(20, ge=1, le=100),
    per_company: int = Query(2, ge=1, le=10),
    user: dict = Depends(current_user),
):
    out, counts = [], {}
    for m in rank_cached(user["id"]):
        if counts.get(m["company_id"], 0) >= per_company:
            continue
        counts[m["company_id"]] = counts.get(m["company_id"], 0) + 1
        out.append(m)
        if len(out) >= limit:
            break
    return {"matches": out}


@router.get("/people/{person_id}")
def person_detail(person_id: str, user: dict = Depends(current_user)):
    person = db.people.find_one({"person_id": person_id}, {"_id": 0})
    if not person:
        raise HTTPException(404, "Person not found")
    company = db.companies.find_one({"company_id": person["company_id"]}, {"_id": 0})
    cofounders = list(db.people.find(
        {"company_id": person["company_id"], "person_id": {"$ne": person_id}},
        {"_id": 0, "person_id": 1, "founder_name": 1, "role": 1},
    ))
    match = None
    if db.profiles.find_one({"user_id": user["id"]}, {"_id": 1}):
        match = next((m for m in rank_cached(user["id"]) if m["person_id"] == person_id), None)
    return {
        "person": {**person, "previous_companies": split_list(person.get("previous_companies"))},
        "company": company,
        "cofounders": cofounders,
        "match": match,
    }