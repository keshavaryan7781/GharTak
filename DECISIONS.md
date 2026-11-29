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