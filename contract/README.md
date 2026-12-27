# HUMDUM API contract

Everything the React client needs from the backend. Generated files here come from `server/` (Pydantic is the source of truth); **don't edit them by hand**. If something doesn't fit your screens, ask for a change instead.

| Folder | What | How it's made |
|---|---|---|
| `schemas/*.json` | JSON Schema for every request body and the big response shapes | `cd server && python -m scripts.export_contract` |
| `examples/*.json` | Real request + response of every endpoint, from a full demo visit (mock AI) | same script |
| `fixtures/consistency_cases.json` | Plan-vs-patient-plan cases. `planConsistency.js` must give the same `expectOk` for every case | same script |

Turn a schema into Zod, for example:

```
npx json-schema-to-zod -i contract/schemas/VisitView.json -o client/src/schemas/generated/visitView.js
```

## Basics

- Base URL: `http://localhost:8080` locally (later the Render URL). Interactive docs: `/docs`.
- JSON everywhere, **camelCase** field names.
- After login, send `Authorization: Bearer <token>` on every request. Keep the token (it lasts 30 days); logging out = deleting it.
- Every error looks like `{"error": "CODE", "detail": ...}`. Switch on `error`, never on the message text.
- Call `GET /api/health` when the app opens and show "Waking up server…" until it answers (the free server sleeps).
- While a visit screen is open, poll `GET /api/visits/{id}` every 3 seconds. `updatedAt` changes whenever anything changed.

## Demo logins (synthetic)

| Role | Login | Secret | Notes |
|---|---|---|---|
| Doctor | `doctor@demo.test` | `demo-doctor-1` | Doctor code `DR-DEMO1` |
| Patient | `9000000001` | PIN `1234` | Ratan M., Bengali |

Recreate them any time with `python -m scripts.seed` (also deletes their old visits).

## Endpoints

| Method + path | Who | Allowed when (visit status) | Status after | Example |
|---|---|---|---|---|
| `GET /api/health` | anyone | | | 01 |
| `GET /api/languages` | anyone | | | 02 |
| `POST /api/ai-access` (headers below) → `{ok}` or 403 | anyone (max 10/min) | | | - |
| `GET /api/sample` → `{story, dictation, recall}` | anyone | | | - |
| `POST /api/auth/register/doctor` | new doctor | | | 03 |
| `POST /api/auth/register/patient` | new patient / help desk | | | 04 |
| `POST /api/auth/login` | both (max 5/min) | | | 05-07 |
| `POST /api/auth/google` `{role, credential}` | both; 404 `NO_ACCOUNT` = continue on the sign-up form with the same `googleCredential` | | | - |
| `GET /api/me` | logged in | | | 08-09 |
| `PATCH /api/me/language` `{language}` | patient | | | - |
| `POST /api/visits` `{doctorCode}` | patient | | `waiting` | 10-11 |
| `GET /api/patient/visits` | patient | | | 12 |
| `GET /api/doctor/queue` | doctor | | | 16 |
| `GET /api/visits/{id}` | that visit's patient or doctor | any | | 17, 19, 24 |
| `POST /api/visits/{id}/intake` `{transcript}` | patient | `waiting`, `summary_ready` | `waiting` | 13-14 |
| `POST /api/visits/{id}/confirm-story` | patient | `waiting` + a read-back exists | `summary_ready` | 15 |
| `POST /api/visits/{id}/plan/dictation` `{dictation}` | doctor | before the patient leaves | `plan_draft` | 18 |
| `PATCH /api/visits/{id}/plan` `{doctorPlan}` | doctor | before the patient leaves | `plan_draft` | 21-22 |
| `POST /api/visits/{id}/plan/approve` | doctor | `plan_draft` + numbers check passed | `plan_approved` | 23 |
| `POST /api/visits/{id}/played` | patient | `plan_approved`, `patient_accepted` | | 25 |
| `POST /api/visits/{id}/quick-check` `{transcript}` | patient | `plan_approved` | | 26, 28 |
| `POST /api/visits/{id}/accept` | patient | `plan_approved` + last quick check passed | `patient_accepted` | 29 |
| `POST /api/visits/{id}/documents` | either | after approval | | 30 |
| `POST /api/visits/{id}/complete` | doctor | `patient_accepted` | `completed` | 31 |
| `POST /api/voice/listen` (body: the recording, not JSON) → `{text}` | logged in (max 15/min) | | | |
| `POST /api/voice/speak` `{text, lang?}` → MP3 or WAV audio (`voiceLanguages` in `/api/health`: ask the server before the device's own voice) | logged in (max 20/min) | | | |

Example numbers refer to files in `examples/` (`NN_name.json`). Files ending in `__error` show an error response.

## Screen notes

- **Story and corrections:** send each spoken text (first story, then every "No, fix it" correction) as one `POST /intake`. The server keeps them all.
  - If the reply has `intake.insufficientMessage`, show it and let them speak again.
  - Otherwise play/show `intake.readback` with Yes (`/confirm-story`) / No, fix it.
- **The patient's view never contains** the English summary (`intake.summary` is `null`), and the plan stays `null` until the doctor approves. The doctor's view has everything.
- **Doctor card:** `intake.summary` (complaint, history, `originalPhrases`, `flags` with a question in both languages). Show the "translation not verified" banner when `patientLanguageTier` is `experimental`.
- **Plan table:** `plan.doctorPlan` is editable; `plan.doctorPlan.unclearItems` lists what the doctor must check.
  - Save edits with `PATCH /plan` (send the whole table). Every save makes a new version, regenerates the patient version and cancels any approval or acceptance.
  - Show `plan.patientPlan` with `backTranslationDoctorLang` next to it.
  - Enable Approve only when `plan.consistencyOk` is true and your `planConsistency.js` agrees.
- **422 `PLAN_MISMATCH`:** `detail` is a list of problems. The plan is saved; the patient version is missing. Show the list; the doctor saves again to retry.
- **Patient plan player:** `plan.patientPlan.medicines[]` has the doctor's numbers (`doseAmount`, `timing` = morning/afternoon/evening/night, `foodRelation`) plus `textPatientLang` to read aloud. Draw the time-of-day grid from the numbers, not from the text. Call `/played` when they press Play.
- **Quick check:** the reply lists every plan item (`refId` = `m1`, `t1`, `w1` or `followUp`) with `status` and `severity`.
  - Show `reExplanationPatientLang` with Play for every item that isn't `correct`.
  - "Yes, I understood" (`/accept`) works only when `allHighSeverityCorrect` is true (otherwise 409 `QUICK_CHECK_NEEDED`).
- **Documents:** three texts to print. `localDoctorLetterDoctorLang` (doctor's language), `ashaReportPatientLang` and `patientSchedulePatientLang` (patient's language).

## Public site: who pays for the AI

When `accessCodeNeeded` in `/api/health` is true, every AI and voice call needs **one** of these headers (otherwise 403 `AI_KEY_NEEDED`). The website asks once per tab and keeps the answer in `sessionStorage`:

- `X-Gemini-Key: <key>`: the visitor's own key, used for that request only, never stored or logged.
- `X-Access-Code: <code>`: invited people, who use the server's key.
- `X-Sample-Visit: 1`: ready-made answers, only between the sample patient and the sample doctor.

## Error codes

| HTTP | `error` | Meaning / what to show |
|---|---|---|
| 400 | `BAD_REQUEST` | Body fails validation (a client bug); keep the user's text |
| 400 | `UNKNOWN_LANGUAGE` | Language code not in `/api/languages` |
| 401 | `UNAUTHORIZED` | Not logged in or token expired: go to login |
| 401 | `WRONG_LOGIN` | Wrong phone/email or PIN/password |
| 403 | `FORBIDDEN` | Wrong role, or not your visit |
| 403 | `AI_KEY_NEEDED`, `AI_KEY_INVALID`, `ACCESS_CODE_WRONG`, `SAMPLE_ONLY` | Open the "how would you like to try it" box and show `detail` |
| 404 | `NOT_FOUND`, `DOCTOR_CODE_NOT_FOUND` | No such visit / no doctor with that code |
| 409 | `ALREADY_REGISTERED` | Phone or email already has an account |
| 400 | `GOOGLE_REQUIRED` | New doctors must sign up with Google (when `googleClientId` in `/api/health` is set) |
| 401 | `GOOGLE_REJECTED` | Google sign-in is forged, expired or unverified |
| 404 | `NO_ACCOUNT` | No account for this Google user; `detail` = `{name, email, otherRole}` |
| 403 / 503 | `CAPTCHA_FAILED` / `CAPTCHA_UNAVAILABLE` | Human check; send its token in the `X-Captcha-Token` header on register and login |
| 503 | `GOOGLE_OFF` / `GOOGLE_UNAVAILABLE` | Google sign-in not set up / Google unreachable |
| 409 | `INVALID_STATUS` | Step not possible now (out of order); refresh the visit |
| 409 | `QUICK_CHECK_NEEDED` | Do the quick check first |
| 413 | `BODY_TOO_LARGE` | Over 200 kb |
| 422 | `PLAN_MISMATCH` | Patient version doesn't match the plan; `detail` lists why |
| 429 | `RATE_LIMITED` | "Please wait a moment" |
| 500 | `INTERNAL` | "Something went wrong, try again" |
| 502 | `AI_OUTPUT_INVALID` | Live AI only: AI gave a bad answer twice; offer Retry |
| 503 | `AI_UNAVAILABLE` | AI not connected (server in live mode without Gemini) |
| 504 | `AI_TIMEOUT` | Live AI only: AI too slow; offer Retry |

Use a 30-second timeout on AI calls (intake, plan dictation/edit, quick check, documents) and show a spinner; live AI can take several seconds.

## Mock mode (what you get today)

- Every AI answer is the synthetic Bengali demo case, whatever you send.
- A story shorter than 20 characters returns "please tell us more".
- The quick check fails (aspirin at night, danger sign missing) unless the text contains দুপুর / "lunch" / "afternoon".
- Edited or new medicines get a `[mock] ...` sentence that shows the real numbers.

When the server switches to live Gemini, **the JSON shapes stay exactly the same**; only the texts become real.

## Run the backend on your machine

Needs Python 3.11 and Docker Desktop.

```
git checkout ml/backend            # or main, once merged
docker run -d --name ghartak-mongo -p 27017:27017 mongo:8
cd server
python3.11 -m venv .venv && .venv/bin/pip install -r requirements.txt
cp .env.example .env               # then set JWT_SECRET (any 40+ random characters) and LLM_MODE=mock
.venv/bin/python -m scripts.seed
.venv/bin/uvicorn app.main:app --reload --port 8080
```

Open `http://localhost:8080/docs`. Your Vite dev server must run on `http://localhost:5173` (the only origin allowed by default; change `ALLOWED_ORIGIN` in `.env` if not).
