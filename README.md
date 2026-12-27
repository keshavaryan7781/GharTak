# HUMDUM

**Voice-First Healthcare Communication Companion**

[![React](https://img.shields.io/badge/React-18+-61DAFB?style=flat-square&logo=react&logoColor=black)](https://react.dev/)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.115+-009688?style=flat-square&logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)
[![MongoDB](https://img.shields.io/badge/MongoDB-Docker_Container-47A248?style=flat-square&logo=mongodb&logoColor=white)](https://www.mongodb.com/)
[![Beanie](https://img.shields.io/badge/ODM-Beanie_Async-2E7D32?style=flat-square)](https://beanie-odm.dev/)
[![Gemini API](https://img.shields.io/badge/AI-Google_Gemini-4285F4?style=flat-square&logo=googlegemini&logoColor=white)](https://ai.google.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)

HUMDUM ("close companion") is a voice-first clinical communication web application built for patients who travel across states for hospital treatment and do not speak the hospital's language. Instead of stopping at one-way symptom translation, HUMDUM closes the full consultation loop: **patient story & read-back → 30-second English doctor summary → safety-locked bilingual care plan → voice teach-back verification → printable local-doctor and ASHA handoff documents.**

---

## Core Engineering Highlights

- **Deterministic Zero-Drift Number Locking (`422 PLAN_MISMATCH`):** When generating the patient's native-language medication plan, the LLM outputs simplified prose keyed by item ID (`m1`, `t1`, `w1`). Server-side Python code copies exact dosages, timings, food relations, and durations directly from the doctor's structured plan and blocks approval with `422 PLAN_MISMATCH` if any field or count drifts.
- **Two Mandatory Human Gates:** Unverified AI output never crosses between roles. **Gate 1** requires the patient to hear and confirm a 2–4 sentence native read-back (`Yes / Fix`) before the doctor's queue receives the summary; **Gate 2** requires the doctor to review an English back-translation and explicitly click **Approve** before the patient can see or hear the care plan.
- **Built-In Voice, Nothing to Install:** Patients and doctors tap a mic button and speak; the recording goes to the backend and **Gemini Transcribe** returns the exact words (verbatim mode, never stored). Read-backs, schedules, and re-explanations play in the same natural **Azure Speech** voice on every device (14 languages), with the device's own voice and **Gemini TTS** as backups. Typing and dictation tools such as Wispr Flow still work in the same boxes.
- **Closed-Loop Voice Teach-Back (Quick Check):** After listening to the approved plan (with play count tracked), the patient explains the regimen back in their own words. The backend grades every plan item (`correct`, `wrong`, `missing`, `unclear`), flags dose/timing/warning errors as high severity, and re-explains only the missed items until understood.
- **Dual-Tier Gemini Orchestration:** A unified FastAPI AI orchestrator routes requests across fast and strong Gemini models via `google-genai` with strict JSON schemas, `temperature: 0`, a 30-second timeout, and 1 error-aware auto-retry—backed by a complete mock layer so frontend and backend develop in parallel.
- **Privacy & Clinical Boundaries:** Synthetic demo data only, role-based JWT access control, strict visit state-machine enforcement (`409 INVALID_STATUS`), no patient text written to server logs, and visible `"AI draft — verify"` badges on every AI-generated block.

---

## System Architecture

```text
┌────────────────────────────────────────────────────────────────────────────┐
│                VOICE INPUT LAYER (mic button, any browser)                 │
│  Patient / Caregiver (Native Speech)  |  Doctor (English Speech)           │
│  Recording -> backend -> Gemini Transcribe -> editable text box            │
└─────────────────────────────────────┬──────────────────────────────────────┘
                                      │
                                      ▼
┌────────────────────────────────────────────────────────────────────────────┐
│                REACT FRONTEND — LUCKY ALI (Vite + Tailwind)                │
│  • Patient Area (360px+): Doctor Code, Story + Read-back, Plan Player,     │
│    Quick Check (Teach-back), Accept Gate, Printable A4 Documents           │
│  • Doctor Area: Token Queue, 30s Pre-Visit Summary, Plan Dictation/Editor, │
│    English Back-Translation Review, Approve Gate                           │
│  • State: Zustand (Auth/UI) + TanStack Query (3s Polling) + Web Speech TTS │
└─────────────────────────────────────┬──────────────────────────────────────┘
                                      │ HTTPS JSON (Bearer JWT)
                                      ▼
┌────────────────────────────────────────────────────────────────────────────┐
│               FASTAPI BACKEND — KESHAV ARYAN (Python 3.11+)                │
│  • Modules: Auth (Role JWT), Visits Lifecycle, Reports, Mock Fixtures      │
│  • AI Orchestrator: Strict JSON, Temp 0, 30s Timeout, 1 Auto-Retry         │
│  • Safety Layer: Code-Locked Dosage/Timing Copy (422 PLAN_MISMATCH Guard), │
│    Unclear-Never-Guessed, Access Control, Zero Patient Text in Logs        │
└──────────────────┬──────────────────────────────────────┬──────────────────┘
                   │ Beanie ODM                           │ google-genai SDK
                   ▼                                      ▼
┌──────────────────────────────────┐      ┌──────────────────────────────────┐
│      MONGODB (Docker Container)  │      │        GOOGLE GEMINI API         │
│  • doctors (unique doctor_code)  │      │  • Fast Model: Read-back,        │
│  • patients (PIN + preferences)  │      │    Dictation, End-of-Visit Docs  │
│  • visits (full visit lifecycle) │      │  • Strong Model: Pre-Visit Card, │
│  • hospitals (seeded demo data)  │      │    Patient Plan, Quick Check     │
└──────────────────────────────────┘      └──────────────────────────────────┘
```

### Visit Lifecycle State Machine

```text
registered ──► waiting ──► summary_ready ──► in_consultation ──► plan_draft
                                                                      │
completed ◄── patient_accepted ◄── plan_approved ◄────────────────────┘
```

> Any post-approval edit by the doctor automatically resets the visit to `plan_draft` and clears prior patient acceptance.

---

## Safety & Validation Architecture

| Guardrail | Enforcement Layer | Behavior |
| :--- | :--- | :--- |
| **No Diagnosis or Prescribing** | AI Orchestrator Prompts | System instructions restrict Gemini to structuring, translating, simplifying, and comparing stated clinical input only |
| **Numbers Locked by Code** | Safety Layer (P6) | Doses, timings, food relations, and durations are merged in Python by item ID; any drift returns `422 PLAN_MISMATCH` |
| **Unclear Never Guessed** | Plan Parser (P4) | Unspoken or missing doses/durations are marked `null` / `"unclear"` and highlighted in the doctor's editor |
| **Doctor Approval Gate** | Visits Service | Patient endpoints never expose unapproved plan drafts; approval requires passing consistency checks |
| **Language Tier Honesty** | Languages Registry | Languages are tagged `verified` or `experimental`; experimental languages show a doctor warning and enforce read-back + quick check |
| **Strict Access Control** | FastAPI Dependencies | Every visit route verifies JWT identity, role, visit ownership, and valid state transitions (`403` / `409`) |

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend (`client/`)** | React (Vite), JavaScript, React Router, Tailwind CSS v4, shadcn/ui, Zustand, TanStack Query (3s polling), Browser Web Speech API (`speechSynthesis`), `@media print` |
| **Backend (`server/`)** | Python 3.11+, FastAPI, Uvicorn, Pydantic v2, Role-Based JWT Auth, Passlib/bcrypt |
| **Database** | MongoDB 7 (Docker container), Beanie ODM (async MongoDB driver) |
| **AI & Voice** | Google Gemini API (`google-genai` Python SDK — Fast & Strong tiers), Gemini Transcribe (speech-to-text), Azure Speech, device voices + Gemini TTS (text-to-speech) |
| **Testing** | Vitest (frontend), pytest + synthetic prompt evaluation harness (backend) |

---

## Frontend Design System

- **Theme ("Warm Clinical Clarity"):** High-contrast light palette built for hospital lighting and clean A4 printouts (`#F8FAFC` canvas, `#FFFFFF` cards, `#0F766E` teal primary actions, `#0F172A` ink text, `#15803D` verified states, `#B45309` AI draft/unclear alerts, `#B91C1C` mismatch/danger warnings).
- **Typography:** `Plus Jakarta Sans` (English UI), `Noto Sans Bengali` & `Noto Sans Devanagari` (zero letter-spacing so Indic conjuncts render intact), and `JetBrains Mono` (doctor codes, tokens, and dosages).
- **Patient Ergonomics:** Phone-first (`360px+`), minimum `18px` body text, `48px+` tap targets, one task per screen, and audio Play buttons on every instruction block.

---

## Project Structure

```text
GharTak/
├── client/                         # React Frontend — Lucky Ali
│   ├── src/
│   │   ├── api/                    # Fetch/Axios client, Bearer auth, endpoint wrappers
│   │   ├── store/                  # Zustand stores (useAuthStore, useVisitUIStore)
│   │   ├── hooks/                  # useVisitPolling (3s), useSpeechOut (TTS)
│   │   ├── components/             # SafetyBanner, AiDraftBadge, VoiceTextarea, SpeakButton, ErrorAlert
│   │   ├── pages/
│   │   │   ├── auth/               # LoginPage, RegisterPage
│   │   │   ├── patient/            # JoinVisit, StoryReadback, Waiting, PlanCheck, Documents
│   │   │   └── doctor/             # Queue, Summary, PlanEditor
│   │   ├── App.jsx                 # Role-guarded React Router configuration
│   │   └── index.css               # Tailwind v4 @theme + @media print stylesheet
│   └── package.json
├── server/                         # FastAPI Backend & AI — Keshav Aryan
│   ├── app/
│   │   ├── api/                    # Auth, Visits, Doctor Queue, Reports routers
│   │   ├── models/                 # Beanie ODM documents & Pydantic schemas
│   │   ├── services/               # AI Orchestrator, Safety Layer, Mock Provider
│   │   ├── prompts/                # Versioned JSON prompt templates (P1, P2, P4, P6, P7, P12)
│   │   └── main.py                 # FastAPI entrypoint, CORS, limits, error handlers
│   └── requirements.txt
└── contract/                       # Shared API contracts & mock JSON examples
```

---

## Getting Started

### Quick start: one command (Docker)

Needs only **Docker** (Docker Desktop on Mac/Windows).

```bash
git clone https://github.com/keshavaryan7781/GharTak.git
cd GharTak
docker compose up --build
```

Open **http://localhost:3000**. That's it.

- **No `.env` and no API key needed.** Without a key the app runs in **demo mode**: every screen works, AI answers are fixed sample answers (the Bengali demo case), and a banner says *"Demo mode: no Gemini API key set"*.
- **Real AI:** create a `.env` file next to `docker-compose.yml` (copy `.env.example`) with `GEMINI_API_KEY=your_key`, then run `docker compose up --build` again.
- **Putting it online:** set `ACCESS_CODE` so strangers can't use up your Gemini quota. A small box then asks each visitor to choose: the sample visit (ready-made answers), their own Gemini key (kept only in their browser tab), or your access code.
- **Demo logins (synthetic, created automatically):** doctor `doctor@demo.test` / `demo-doctor-1` (doctor code `DR-DEMO1`); patient `9000000001` / PIN `1234`. Or register new accounts.
- Use a normal window for the doctor and a private/incognito window for the patient to run both sides at once.
- Stop with `Ctrl + C`, or `docker compose down`. Port 3000 busy? `WEB_PORT=3100 docker compose up --build`.

What runs: `web` (React app + nginx on port 3000, forwards `/api` to the backend), `server` (FastAPI on 8080, internal), `mongo` (MongoDB 8, internal).

### Manual setup (for development)

Prerequisites: **Python 3.11**, **Node.js 22+**, **Docker** (for MongoDB).

**1. MongoDB**

```bash
docker run -d --name ghartak-mongo -p 27017:27017 mongo:8
```

**2. Backend (`server/`)**

```bash
cd server
python3.11 -m venv .venv
.venv/bin/pip install -r requirements.txt
cp .env.example .env          # optional: add GEMINI_API_KEY; everything else has working defaults
.venv/bin/python -m scripts.seed
.venv/bin/uvicorn app.main:app --port 8080
```

API docs: `http://localhost:8080/docs`. Settings (all optional): `LLM_MODE` (`auto` | `live` | `mock`, default `auto` = real AI only if a key is set), `GEMINI_API_KEY`, `GEMINI_MODEL_FAST` / `GEMINI_MODEL_STRONG` (comma-separated fallback lists), `JWT_SECRET` (32+ characters; random if empty), `MONGODB_URI`, `DB_NAME`, `ALLOWED_ORIGIN`.

Tests: `.venv/bin/python -m pytest -q` (no API key needed). Real-AI check: `.venv/bin/python -m scripts.live_check`.

**3. Frontend (`frontend/`)**

```bash
cd frontend
npm install
echo "VITE_API_URL=http://localhost:8080" > .env.local
npm run dev
```

Open `http://localhost:3000`.

---

## API Overview

### Health & Authentication
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Public | Server & DB health check |
| `GET` | `/api/languages` | Public | Supported languages and `verified` / `experimental` tiers |
| `POST` | `/api/auth/register/doctor` | Public | Register doctor and generate unique `doctor_code` |
| `POST` | `/api/auth/register/patient` | Public | Register patient (phone + PIN, language, district, local doctor/ASHA, consent) |
| `POST` | `/api/auth/login` | Public | Authenticate role and issue JWT token |
| `GET` | `/api/me` | JWT | Fetch authenticated user profile |

### Consultation Workflow (Must-Have Core)
| Method | Endpoint | Role | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/visits` | Patient | Join doctor's queue using `doctor_code` (e.g., `DR-DEMO1`) |
| `GET` | `/api/doctor/queue` | Doctor | Fetch token-ordered patient queue with summary badges |
| `GET` | `/api/visits/{id}` | Both | Fetch role-filtered visit state (polled every 3s) |
| `POST` | `/api/visits/{id}/intake` | Patient | Submit native symptom story → English summary + native read-back |
| `POST` | `/api/visits/{id}/confirm-story` | Patient | **Human Gate 1:** Confirm read-back (`Yes / Fix`) |
| `POST` | `/api/visits/{id}/plan/dictation` | Doctor | Parse dictated English plan into structured table + `unclear` items |
| `PATCH` | `/api/visits/{id}/plan` | Doctor | Edit medicines/tests/warnings and regenerate native plan + back-translation |
| `POST` | `/api/visits/{id}/plan/approve` | Doctor | **Human Gate 2:** Run consistency check and approve plan for patient |
| `POST` | `/api/visits/{id}/played` | Patient | Record native audio playback count |
| `POST` | `/api/visits/{id}/quick-check` | Patient | Grade spoken teach-back per item and return targeted re-explanations |
| `POST` | `/api/visits/{id}/accept` | Patient | Record explicit patient confirmation (`"Yes, I understood"`) |
| `POST` | `/api/visits/{id}/documents` | Both | Generate 3 printable documents (Local Doctor English, ASHA Native, Patient Schedule) |
| `POST` | `/api/visits/{id}/complete` | Doctor | Mark consultation complete |

### Standardized Error Codes
| HTTP Code | Error Key | Handling |
| :--- | :--- | :--- |
| `404` | `DOCTOR_CODE_NOT_FOUND` | Invalid doctor code entered during visit join |
| `409` | `INVALID_STATUS` | Action attempted out of workflow order |
| `422` | `PLAN_MISMATCH` | AI modified a dose or timing; approval blocked until regenerated |
| `502` | `AI_OUTPUT_INVALID` | Gemini failed schema validation after retry |
| `504` | `AI_TIMEOUT` | AI request exceeded 30-second timeout |

---

## End-to-End Verification Flow (Seeded Demo)

Run this sequence with the seeded synthetic patient (**Ratan M.**, 52, Murshidabad) and doctor code **`DR-DEMO1`**:

1. **Join & Intake:** Log in as patient, enter `DR-DEMO1`, and tap the mic and speak the Bengali symptom story (*two months of "gas", chest pressure `"বুকে চাপ"`, sweating on stairs*).
2. **Human Gate 1:** Play the Bengali read-back audio and tap **Yes**; verify the patient appears in the Doctor Queue with a `"Summary Ready"` badge and ambiguity flags.
3. **Zero-Drift Plan Guard:** Dictate the treatment plan in English, edit a dose, confirm `422 PLAN_MISMATCH` blocks un-synced approval, regenerate the Bengali plan + English back-translation, and click **Approve**.
4. **Teach-Back Catch:** On the patient screen, play the Bengali schedule, then dictate *"aspirin at night"* while skipping warning signs during Quick Check—verify high-severity error flags trigger targeted re-explanations and turn green on retry.
5. **Accept & Print:** Tap **Yes, I understood**, open **Documents**, and verify all 3 end-of-visit reports format cleanly in A4 print preview (`window.print()`).

---

## Team

- **Lucky Ali** — Frontend Engineering (React, Zustand, TanStack Query, Tailwind CSS)  
  [GitHub](https://github.com/lucky-ali-786) · [LinkedIn](https://linkedin.com/in/lucky-ali-82b499331)
- **Keshav Aryan** — Backend & AI Engineering (FastAPI, Beanie, MongoDB, Gemini API)
  [GitHub](https://github.com/keshavaryan7781) · [LinkedIn](https://www.linkedin.com/in/keshav-aryan-ba2a63368)
## License

This project is licensed under the MIT License.
