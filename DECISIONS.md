# Decisions

- Spec wins over the developer guide (Next.js/Anthropic mentions ignored): FastAPI + Gemini.
- Fields that hold doctor-language text end in `DoctorLang` (spec §10), not `En`: suggestedQuestionDoctorLang, backTranslationDoctorLang, localDoctorLetterDoctorLang.
- PatientPlan response = §8 text fields + structured fields copied by code from DoctorPlan (additive). The LLM-only shape is PatientPlanDraft (internal).
- Draft items use a generic `id` (not medicineId/testId/signId); the merged response keeps the specific id names.
- doseAmount and timesPerDay are nullable: "not dictated" must be null + unclearItems, never a guessed value.
- IntakeResult gains detectedLanguage + languageConfidence (spec §9 / M7).
- Added GET /api/languages (spec §9) alongside the 6 POST routes + /api/health.
- File names use underscores (symptom_idioms.json, hospital_config.json); eval cases live in server/evals/cases/.
- Bad request = 400 BAD_REQUEST; 422 is used only for PLAN_MISMATCH.
- No script-based language pre-check: Gemini returns detectedLanguage; add langid later only if needed.
- GHARTAK_ARCHITECTURE_AND_WORKPLAN.md is now the source of truth (accounts, visits, MongoDB); earlier specs only where it is silent.
- Tips/advice shown to the patient only rephrase the doctor's own advice (plan lifestyle/notes); the AI never suggests foods, supplements or medicines.
- Beanie 2.2 on PyMongo's async client (Motor no longer used). Local MongoDB in Docker for development; Atlas at deploy.
- hospitals collection, interpreter turns, checklist, snaps and strip checks are deferred until their Should/Could features; Mongo needs no migration to add them.
- Time slots are morning/afternoon/evening/night (final plan).
- HomeSummary and Case removed; end-of-visit output is VisitDocuments (local doctor letter, ASHA report, patient schedule).