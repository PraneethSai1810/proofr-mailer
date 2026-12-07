# Coldstart

A cold-emailing tool for students and early-career engineers who want to work at startups in India. Add your background, get a ranked list of founders you genuinely have something in common with, review a short personalised email, send a test to yourself, and track what happens next.

Built for the Proofr full-stack internship assignment.

| | |
|---|---|
| **Live app** | `https://proofr-mailer.vercel.app/` |
| **API health check** | ` https://proofr-mailer.onrender.com/health` |
| **Methodology doc** | `https://drive.google.com/file/d/1Y53ts2Eb05o08TuSNAVlCLIaSL5QBfWD/view?usp=sharing` |

> The backend runs on Render's free tier and sleeps after 15 minutes idle, so the first request can take around a minute. Click "Try it as a guest" on the landing page to explore without signing up.

## The flow

1. **Add your background.** Upload a CV or resume (PDF, Word or text), or fill the form by hand. An open-source LLM pulls out education, work experience, projects, skills and interests. You review and edit everything before it is saved.
2. **Find the right people.** Founders are ranked by what you have in common, and every score comes with the reasons behind it.
3. **Profile view.** Each founder has a page with their background, company, co-founders and links to the sources the details came from.
4. **Review and send emails.** A short draft is written from facts both of you actually share. You edit it, then send a test to your own inbox.
5. **Track outreach.** Drafted, sent, replied, meeting, no reply, declined, with notes and a status history.

## How it works

### Data
- 41 Indian startups and 75 founders across AI/ML, FinTech, HealthTech, SaaS and EdTech, stored as two linked collections: `companies` and `people`.
- Sourced with AI-assisted web research, then spot-checked against the cited pages. Every record keeps its `source_url`.
- Anything that could not be verified is stored as unknown rather than guessed, and shown as "Not found in public sources" in the UI.
- The seed files are in `backend/data/`.

### Matching (deterministic and explainable)
Each founder gets a score out of 100 from seven signals:

| Signal | Weight |
|---|---|
| Background similarity (sentence embeddings, `BAAI/bge-small-en-v1.5` via fastembed) | 30% |
| Same college | 20% |
| Target sector | 15% |
| Shared past company | 10% |
| Your skills relevant to their product | 10% |
| Same city | 10% |
| Technical founder, when you target an engineering role | 5% |

The "reasons" shown next to each score are built only from overlaps that were actually found. No LLM is involved in scoring.

### Email writing
- An open-source model on Groq (`openai/gpt-oss-20b`) writes the draft from a JSON of facts: your profile, the founder's record, and the shared overlaps. The prompt forbids inventing anything.
- If the model is unavailable, a template draft is used instead, so the flow never breaks.
- **Safety:** sending is a test send only. It goes to the address you enter, never to the founder. On the hosted app, sending is simulated and no email is delivered.

### Stack
React + Vite + Tailwind (frontend) · FastAPI (backend) · MongoDB Atlas (database) · Groq for CV extraction and drafting · fastembed (ONNX) for embeddings. Everything runs on free tiers: Vercel, Render and Atlas.

## Run it locally

You need Python 3.12, Node 20+, a free MongoDB Atlas cluster and a free Groq API key.

### Backend

```bash
cd backend
python -m venv venv
venv\Scripts\activate          # Mac/Linux: source venv/bin/activate
pip install -r requirements.txt
cp .env.example .env           # Windows: copy .env.example .env, then fill in the values
python scripts/seed.py         # loads the startups and founders into MongoDB
uvicorn app.main:app --reload
```

The API runs at http://localhost:8000 and the interactive docs are at `/docs`.

### Frontend

```bash
cd frontend
npm install
cp .env.example .env
npm run dev
```

The app runs at http://localhost:5173.

### Environment variables

Backend (`backend/.env`):

| Variable | Purpose |
|---|---|
| `MONGODB_URI` | MongoDB Atlas connection string |
| `DB_NAME` | Database name, for example `proofr` |
| `JWT_SECRET` | Long random string used to sign login tokens |
| `FRONTEND_URL` | Allowed frontend origin for CORS, with no trailing slash |
| `GROQ_API_KEY` | Free Groq key. Without it, the app falls back to keyword extraction and template emails |
| `GROQ_MODEL` | Optional. Defaults to `openai/gpt-oss-20b` |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` | Optional. Enable real test emails. Leave unset to simulate sends |
| `DISABLE_EMBEDDINGS` | Optional. Set to `1` to use keyword similarity instead of embeddings |

Frontend (`frontend/.env`): `VITE_API_URL`, the backend URL.

No API keys are committed to this repository.

## Project structure

```
backend/
  app/
    main.py        FastAPI app and routes wiring
    auth.py        email + password and guest login (JWT)
    extract.py     CV reading and fact extraction
    profile.py     profile upload, save and fetch
    match.py       scoring, ranking and founder profile view
    outreach.py    email drafting, test send and tracker
  scripts/         seed and model download scripts
  data/            companies.csv, people.csv
frontend/
  src/pages/       Landing, Profile, Matches, Person, Email, Outreach
  src/components/  shared UI
```


## Screenshots

| Landing | Matches |
|---|---|
| ![Landing](docs/screenshots/landing.png) | ![Matches](docs/screenshots/matches.png) |

| Founder profile | Email review |
|---|---|
| ![Founder](docs/screenshots/founder.png) | ![Email](docs/screenshots/email.png) |

| Outreach tracker | Real test email (local run) |
|---|---|
| ![Outreach](docs/screenshots/outreach.png) | ![Test email](docs/screenshots/test-email.png) |

## Known limitations

- The database is small (41 startups, 75 founders) by design. Quality and sources mattered more than size.
- The free-tier backend sleeps when idle, and ranking runs on a small shared CPU, so matches can take a few seconds.
- Founder email finding and verification is described in the methodology doc but not built into the app, as the brief asked not to email real founders.
- Scanned CVs (images) and old `.doc` files are not supported.
