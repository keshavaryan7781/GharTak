GharTak ("All the Way Home")Voice-first healthcare communication companion for interstate patients in India.Translators help the patient be understood. GharTak makes sure the patient understands too — all the way home.Built for India Runs on Voice (Scaler × Wispr Flow) — Healthcare Track.OverviewMillions of rural and semi-urban patients travel across Indian states for specialized hospitals (e.g., West Bengal to Vellore, Bihar to Delhi) where they do not speak the hospital's language. Existing tools mostly stop at one-way symptom translation.GharTak closes the full communication loop:The patient is understood: Caregiver speaks symptoms in their native language → verified via native read-back → delivered as a 30-second English Doctor Card with original phrases and ambiguity flags.The patient understands: Doctor dictates the medication plan in English → verified via English back-translation and deterministic number-locking → spoken to the patient in their native language → verified via voice Quick Check (teach-back) before acceptance.Care continues back home: Generates printable, A4-ready handoff documents for the local district doctor (English), ASHA worker (native language), and patient (daily schedule).System Architecture                       ┌────────────────────────── Wispr Flow (Voice → Text in focused boxes)
                       │
┌───────────────┐  ┌───▼───────────────────────────────────────────┐
│ Patient Phone │─▶│  React Frontend (Vite + Tailwind + Zustand)   │
│ (360px+ UI)   │  │  • Patient Flow (Join, Story, Plan, Print)    │
├───────────────┤  │  • Doctor Flow (Queue, Summary, Plan Editor)  │
│ Doctor Laptop │─▶│  • TanStack Query (3s polling) + Web Speech   │
└───────────────┘  └──────────────────────┬────────────────────────┘
                                          │ REST JSON (HTTP)
                                          ▼
                   ┌───────────────────────────────────────────────┐
                   │  FastAPI Backend (Python 3.11 + Uvicorn)      │
                   │  • JWT Auth & Role-Based Access Control       │
                   │  • Visit Lifecycle & Status Guards            │
                   │  • Gemini AI Orchestrator (JSON + Retries)    │
                   │  • Safety Layer (Zero-Drift Number Locking)   │
                   └──────────────┬────────────────────┬───────────┘
                                  │ Beanie ODM         │ google-genai
                                  ▼                    ▼
                   ┌─────────────────────┐  ┌──────────────────────┐
                   │ MongoDB (Docker)    │  │ Google Gemini API    │
                   │ • doctors           │  │ • Fast & Strong      │
                   │ • patients          │  │   model tiers        │
                   │ • visits            │  │ • Structured JSON    │
                   └─────────────────────┘  └──────────────────────┘
Tech StackBackend (server/)Framework: Python 3.11, FastAPI, UvicornDatabase & ODM: MongoDB (running on Docker) with Beanie ODM (async Pydantic-native ODM)AI Layer: Google Gemini API via the official google-genai Python SDK (temperature: 0, strict JSON output, 30s timeout, 1 validation retry, plus a mock mode for UI development)Validation & Security: Pydantic v2, JWT authentication, password/PIN hashing, CORS, and strict role/participant guardsTesting: pytest + synthetic prompt-evaluation harnessFrontend (client/)Framework: React (Vite), JavaScript, React RouterStyling: Tailwind CSS v4, shadcn/ui, Plus Jakarta Sans + Noto Sans Bengali / Noto Sans Devanagari + JetBrains MonoState & Data: Zustand (auth & UI state), TanStack Query (API requests & 3-second polling)Voice Input / Output: Wispr Flow (OS-level voice keyboard) + Browser Web Speech API (window.speechSynthesis with large-text fallback)Printing: @media print A4 layouts via window.print()Core Workflow (MVP Scope)registered → waiting → summary_ready → in_consultation → plan_draft → plan_approved → patient_accepted → completed
Role Registration & Doctor Code: Doctors register and receive a unique OPD code (e.g., DR-DEMO1). Patients register with phone + PIN, preferred language, and home district, then join the doctor's queue using the doctor code.Pre-Visit Intake & Read-Back (Human Gate 1): Patient dictates symptoms via Wispr Flow → Gemini extracts an English summary while preserving original phrases/idioms and flagging ambiguities → Patient hears a 2–4 sentence native read-back and taps Yes or Fix It.Doctor Review & Plan Dictation: Doctor views the token-ordered queue and 30-second Pre-Visit Summary Card, then dictates the medication plan in English. Missing doses or durations are marked unclear (never guessed).Zero-Drift Translation & Approval (Human Gate 2): Gemini translates plan instructions into the patient's language and generates an English back-translation. Backend code deterministically copies all doses, timings, and durations by ID; any mismatch returns 422 PLAN_MISMATCH and blocks approval. The patient never sees an unapproved plan.Plan Player, Quick Check & Acceptance: Patient listens to the Morning / Afternoon / Night schedule, repeats it back via Wispr Flow, receives targeted re-explanations for any wrong/missing items, and taps Yes, I understood.Printable End-of-Visit Documents: Generates three clean A4 printable sheets: English local-doctor referral letter, native-language ASHA worker report, and patient daily schedule.Safety & Privacy GuardrailsGuardrailImplementationNo Diagnosis or PrescribingSystem prompts forbid medical diagnosis, triage scoring, or inventing instructions; red flags are worded "Patient mentioned…"Two Mandatory Human GatesPatient confirms read-back before doctor review; doctor approves plan before patient visibility. Editing an approved plan resets approval and acceptance.Numbers Cannot DriftDoses, timings, food relations, and durations are copied by deterministic Python code, never regenerated by the LLM. Mismatches trigger 422 PLAN_MISMATCH.Unclear Never GuessedMissing or ambiguous plan values become null / unclear and are highlighted for doctor review.Visible AI AttributionPersistent safety disclaimer banner on every screen and "AI draft — verify" badges on all AI-generated blocks.PrivacySynthetic patient data only; patient text is never written to server logs; strict participant-only access control per visit.Repository Structureghartak/
├── docker-compose.yml        # MongoDB container setup for local development
├── contract/                 # Shared API schemas & example JSON payloads
├── server/                   # FastAPI + Beanie + Gemini backend
│   ├── app/
│   │   ├── core/             # Config, security (JWT/hashing), CORS, error codes
│   │   ├── db/               # MongoDB connection & Beanie document initialization
│   │   ├── models/           # Beanie documents (Doctor, Patient, Visit) & Pydantic schemas
│   │   ├── routes/           # Auth, Visits, Intake, Plan, Quick-Check, Documents
│   │   ├── services/         # Gemini AI orchestrator, prompt templates, safety checks, mock layer
│   │   └── main.py           # FastAPI application entrypoint
│   ├── tests/                # pytest unit & route tests (numbers-locked, status rules, RBAC)
│   ├── requirements.txt
│   └── .env.example
└── client/                   # React (Vite) + Tailwind + Zustand frontend
    ├── src/
    │   ├── api/              # Fetch client & endpoint wrappers
    │   ├── store/            # Zustand stores (auth, visit UI)
    │   ├── hooks/            # 3s polling hook & Web Speech TTS hook
    │   ├── components/       # SafetyBanner, AiDraftBadge, VoiceTextarea, SpeakButton, ErrorAlert
    │   ├── pages/            # auth/ (2), patient/ (5), doctor/ (3)
    │   ├── App.jsx
    │   └── index.css         # Tailwind v4 theme + Indic typography + @media print
    ├── package.json
    └── .env.example
API Reference (Core Endpoints)AreaMethod & EndpointDescriptionHealthGET /api/health · GET /api/languagesServer status & supported language tiersAuthPOST /api/auth/register/doctor · POST /api/auth/register/patient · POST /api/auth/login · GET /api/meRole-based registration, login, and profileVisits & QueuePOST /api/visits · GET /api/visits/{id} · GET /api/doctor/queue · GET /api/patient/visitsJoin by doctor code, fetch visit state, token queueIntakePOST /api/visits/{id}/intake · POST /api/visits/{id}/confirm-storySymptom extraction, read-back, and Gate 1 confirmationPlan & ApprovalPOST /api/visits/{id}/plan/dictation · PATCH /api/visits/{id}/plan · POST /api/visits/{id}/plan/approveDictate, edit, validate consistency, and Gate 2 approvePatient VerificationPOST /api/visits/{id}/played · POST /api/visits/{id}/quick-check · POST /api/visits/{id}/acceptTrack audio plays, teach-back grading, and acceptanceDocumentsPOST /api/visits/{id}/documents · POST /api/visits/{id}/completeGenerate 3 printable reports and close visitStandard Error Codes401 UNAUTHORIZED — Missing or expired JWT token.403 FORBIDDEN — Role mismatch or caller is not a participant of the visit.404 DOCTOR_CODE_NOT_FOUND — Invalid doctor code entered by patient.409 INVALID_STATUS — Action attempted out of visit lifecycle order.422 PLAN_MISMATCH — Safety check detected a dose/timing drift; approval blocked.502 AI_OUTPUT_INVALID / 504 AI_TIMEOUT — Gemini validation failed after retry or timed out.Local Setup & Running the PrototypePrerequisitesDocker & Docker Compose (for MongoDB)Python 3.11+Node.js 18+Google Gemini API Key (optional if running with LLM_PROVIDER=mock)Wispr Flow installed on desktop/Android for voice dictation1. Start MongoDB on DockerFrom the repository root, start the MongoDB container:docker compose up -d
(Example docker-compose.yml service runs mongo:7 on port 27017 with a persistent local volume.)2. Run the FastAPI Backend (server/)cd server
python -m venv .venv
source .venv/bin/activate        # Windows: .venv\Scripts\activate
pip install -r requirements.txt
Create server/.env from .env.example:MONGODB_URI=mongodb://localhost:27017
MONGODB_DB_NAME=ghartak
JWT_SECRET=change-me-to-a-long-random-secret
JWT_EXPIRE_MINUTES=1440
CORS_ORIGINS=http://localhost:5173
LLM_PROVIDER=gemini              # Use "mock" to run without API calls
GEMINI_API_KEY=your_gemini_api_key_here
GEMINI_FAST_MODEL=gemini-3.5-flash-lite
GEMINI_STRONG_MODEL=gemini-3.8-flash
Start the Uvicorn server:uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
Interactive Swagger API docs will be available at http://localhost:8000/docs.3. Run the React Frontend (client/)cd client
npm install
Create client/.env:VITE_API_URL=http://localhost:8000
(If testing from a mobile phone on the same Wi-Fi, replace localhost with your laptop's LAN IP, e.g., http://192.168.1.12:8000.)Start the Vite dev server:npm run dev
Open http://localhost:5173 in your browser.Running Backend Testscd server
pytest
Covers deterministic number-locking (planConsistency), visit status transition rules, and role-based access control.DisclaimerGharTak is a communication aid prototype built with synthetic patient data for demonstration purposes. It is not a medical device, does not provide clinical diagnoses or prescriptions, and is not clinically validated. The treating doctor's instructions are always final.
