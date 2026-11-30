# GharTak — Frontend (MVP Prototype)

A local, voice-first React frontend for the **GharTak** healthcare communication prototype. Connects to the FastAPI backend to guide patients and doctors through the core consultation loop: **Auth → Doctor Code Join → Symptom Intake & Read-Back → Doctor Plan & Approval → Plan Playback, Quick Check & Acceptance → Printable Documents**.

---

## Tech Stack

- **Framework:** React (Vite), JavaScript, React Router
- **Styling:** Tailwind CSS v4, shadcn/ui
- **State & Data:** Zustand (auth & UI state), TanStack Query (API calls & 3-second polling)
- **Voice Input:** Wispr Flow (types directly into focused textareas)
- **Voice Output:** Browser Web Speech API (`window.speechSynthesis` with large-text fallback)
- **Printing:** Browser `window.print()` with A4 `@media print` CSS

---

## Screens & API Mapping (10 Core Screens)

### 1. Auth Screens (2)

| Route | Screen | Core Elements | API Endpoints |
| --- | --- | --- | --- |
| `/` | **Role & Login** | Role selector (Patient / Doctor); Login form (Patient: phone + PIN, Doctor: email + password) | `POST /api/auth/login`, `GET /api/me`, `GET /api/languages` |
| `/register` | **Register** | **Patient:** name, phone, PIN, preferred language, age, sex, home district, local doctor & ASHA details, consent checkbox.<br>**Doctor:** name, email, password, hospital, department, languages spoken (shows generated `doctor_code` on success) | `POST /api/auth/register/patient`, `POST /api/auth/register/doctor` |

### 2. Patient Screens — Phone-First, `360px+` (5)

> **UI Rules:** `18px+` body text, `48px+` buttons, one task per screen, native language first, and a Play Audio button on every important block.

| Route | Screen | Core Elements | API Endpoints |
| --- | --- | --- | --- |
| `/patient/join` | **Enter Doctor Code** | Input for doctor's OPD code (e.g., `DR-DEMO1`) or token number + **Start Visit** button | `POST /api/visits`, `GET /api/patient/visits` |
| `/patient/visit/:id/story` | **Tell Problem & Read-Back** | **Step 1:** Large focused textarea for Wispr Flow dictation.<br>**Step 2:** 2–4 sentence native read-back with **Play** button and **Yes, Correct / Fix It** buttons | `POST /api/visits/{id}/intake`, `POST /api/visits/{id}/confirm-story` |
| `/patient/visit/:id/waiting` | **Waiting Screen** | Status view ("Summary sent — waiting for your turn"). Polls every 3s and redirects to `/plan` when `status === "plan_approved"` | `GET /api/visits/{id}` (3s poll) |
| `/patient/visit/:id/plan` | **Plan Player, Quick Check & Accept** | **1. Plan Player:** Approved Morning / Afternoon / Night schedule with Play buttons (tracks play count).<br>**2. Quick Check:** Patient dictates plan back via Wispr Flow; shows per-item `correct` / `wrong` / `missing` badges, plays re-explanations for wrong items, allows retry.<br>**3. Accept:** **Yes, I understood** button | `POST /api/visits/{id}/played`, `POST /api/visits/{id}/quick-check`, `POST /api/visits/{id}/accept` |
| `/patient/visit/:id/documents` | **End-of-Visit Documents** | 3 printable cards: Local Doctor Letter (English), ASHA Worker Report (Native), Patient Daily Schedule (Native) + **Print / Save PDF** button | `POST /api/visits/{id}/documents` |

### 3. Doctor Screens — Desktop / Tablet Scannable (3)

> **UI Rules:** Dense, scannable layout readable in 30 seconds.

| Route | Screen | Core Elements | API Endpoints |
| --- | --- | --- | --- |
| `/doctor/queue` | **Token Queue & Profile** | Copyable `doctor_code` in header; token-ordered patient queue with `Summary Ready` and status badges (3s poll) | `GET /api/doctor/queue` (3s poll) |
| `/doctor/visit/:id/summary` | **Pre-Visit Summary Card** | Experimental-language warning banner (if applicable); English summary; patient's original phrases; ambiguity/warning flags with **Play Question** buttons; link to Plan Editor | `GET /api/visits/{id}` |
| `/doctor/visit/:id/plan` | **Plan Editor & Approval** | English Wispr Flow textarea; editable medicine/test/warning table highlighting `unclear` fields; side-by-side Native Plan + English Back-Translation; blocking alert on `422 PLAN_MISMATCH`; **Approve Plan** button; Quick-Check result badge; **Mark Visit Complete** button | `POST /api/visits/{id}/plan/dictation`, `PATCH /api/visits/{id}/plan`, `POST /api/visits/{id}/plan/approve`, `POST /api/visits/{id}/complete` |

---

## Folder Structure

```text
client/src/
├── api/
│   ├── client.js             # API base URL (VITE_API_URL), auth header, error mapper
│   └── endpoints.js          # Request helpers for auth, visits, intake, plan, quick-check, docs
├── store/
│   ├── useAuthStore.js       # Zustand (persisted): token, role, user profile
│   └── useVisitUIStore.js    # Zustand: activeVisitId, currentStep, isSpeaking
├── hooks/
│   ├── useVisitPolling.js    # TanStack Query hook polling GET /api/visits/:id every 3s
│   └── useSpeechOut.js       # window.speechSynthesis wrapper (bn-IN / hi-IN + text fallback)
├── components/
│   ├── SafetyBanner.jsx      # Persistent disclaimer banner on every screen
│   ├── AiDraftBadge.jsx      # "AI draft — verify" badge on every AI output block
│   ├── VoiceTextarea.jsx     # High-contrast focusable textarea for Wispr Flow
│   ├── SpeakButton.jsx       # 48px+ Play/Stop TTS button
│   └── ErrorAlert.jsx        # Maps backend HTTP error codes to user-friendly messages
├── pages/
│   ├── auth/    (LoginPage.jsx, RegisterPage.jsx)
│   ├── patient/ (JoinVisitPage.jsx, StoryReadbackPage.jsx, WaitingPage.jsx, PlanCheckPage.jsx, DocumentsPage.jsx)
│   └── doctor/  (QueuePage.jsx, SummaryPage.jsx, PlanEditorPage.jsx)
├── App.jsx                   # Role-guarded React Router setup
└── index.css                 # Tailwind v4 @theme + print styles
```

---

## State, Safety & Error Rules

- **Server vs. Client State:** Never store visit objects or the doctor queue in Zustand. Let **TanStack Query** own all server state and 3-second polling.
- **Safety Chrome:** Show `SafetyBanner` on every screen and `AiDraftBadge` ("AI draft — verify") on every AI-generated section. Never display an unapproved plan to the patient.
- **Error Code Handling (`ErrorAlert.jsx`):**
  - `404 DOCTOR_CODE_NOT_FOUND` — Invalid doctor code.
  - `409 INVALID_STATUS` — Action attempted out of visit order.
  - `422 PLAN_MISMATCH` — Dose/timing mismatch detected; block approval until regenerated.
  - `502 AI_OUTPUT_INVALID` / `504 AI_TIMEOUT` — Show retry prompt.

---

## Design System

### Color Scheme — Warm Clinical Clarity

High-contrast light theme optimized for budget phone screens under hospital lighting and clean A4 printing.

| Role | Name | Hex | Tailwind Class | Usage |
| --- | --- | --- | --- | --- |
| Page Background | Warm Porcelain | `#F8FAFC` | `bg-slate-50` | Main app canvas |
| Card Surface | Crisp White | `#FFFFFF` | `bg-white` | Cards, tables, summary panels (`border-slate-200`) |
| Primary CTA | Calm Clinical Teal | `#0F766E` | `bg-teal-700` / `hover:bg-teal-800` | Primary buttons (Start Visit, Play Audio, Approve) |
| Active Focus Tint | Mint Wash | `#F0FDFA` | `bg-teal-50` / `border-teal-200` | Focused Wispr Flow boxes, active TTS highlight |
| Primary Text | Deep Ink | `#0F172A` | `text-slate-900` | Headings, patient instructions |
| Secondary Text | Muted Slate | `#475569` | `text-slate-600` | Labels, timestamps, subtitles |
| Success | Emerald | `#15803D` / `#DCFCE7` | `text-green-700` / `bg-green-100` | Confirmed read-back, Approved plan, `correct` check items |
| Warning / AI Draft | Warm Amber | `#B45309` / `#FEF3C7` | `text-amber-800` / `bg-amber-100` | AI draft badges, `unclear` fields, experimental language, `missing` items |
| Danger / Blocker | Clinical Crimson | `#B91C1C` / `#FEE2E2` | `text-red-700` / `bg-red-100` | Warning signs, `422 PLAN_MISMATCH`, high-severity dose/timing errors |

### Typography

- **English UI:** `Plus Jakarta Sans`
- **Bengali Script:** `Noto Sans Bengali`
- **Hindi Fallback:** `Noto Sans Devanagari`
- **Doctor Codes / Dosages:** `JetBrains Mono`

#### 1. Add Fonts (`client/index.html`)

```html
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link
  href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@500;600&family=Noto+Sans+Bengali:wght@400;500;600;700&family=Noto+Sans+Devanagari:wght@400;500;600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap"
  rel="stylesheet"
/>
```

#### 2. Configure Tailwind & Print Rules (`client/src/index.css`)

```css
@import "tailwindcss";

@theme {
  --font-sans: "Plus Jakarta Sans", "Noto Sans Bengali", "Noto Sans Devanagari", system-ui, sans-serif;
  --font-mono: "JetBrains Mono", ui-monospace, monospace;
}

/* Prevents Bengali/Hindi conjuncts from breaking */
.indic-text {
  line-height: 1.65;
  letter-spacing: 0 !important;
  font-synthesis: none;
}

@media print {
  .no-print {
    display: none !important;
  }
  body {
    background: #ffffff !important;
    color: #000000 !important;
  }
}
```

> **Patient Typography Rules:** Always use `text-lg` (`18px`) or `text-xl` (`20px`) with `.indic-text` for Bengali/Hindi content (never apply `tracking-*` classes), and keep all patient action buttons at least `min-h-12` (`48px`).

---

## Local Setup

```bash
cd client
npm install
```

Create `client/.env`:

```env
VITE_API_URL=http://localhost:8000
```

Start the dev server:

```bash
npm run dev
```