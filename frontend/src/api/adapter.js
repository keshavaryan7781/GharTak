/**
 * Translates between the backend contract (contract/README.md: camelCase, structured plan)
 * and the shapes these screens were built with (snake_case, text cells).
 *
 * Safety rules kept here:
 * - Numbers shown to anyone come from the doctor's structured plan, never from AI text.
 * - A table cell that can't be read cleanly becomes null on the server ("unclear"), never a guess.
 * - Nothing in this file creates clinical content; it only reformats what the server sent.
 */
import { getLanguageMeta } from '../utils/clinicalLogic.js';

// ---------- small helpers
const SEX_TO_API = { Female: 'F', Male: 'M', Other: 'O' };
const SEX_FROM_API = { F: 'Female', M: 'Male', O: 'Other' };
const FOOD_TO_TEXT = {
  before_food: 'Before food',
  after_food: 'After food',
  with_food: 'With food',
  not_specified: 'unclear',
};
const SLOTS = ['morning', 'afternoon', 'evening', 'night'];
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

// Backend status -> the status names the screens use (utils/clinicalLogic.js VISIT_STATUS).
export function toUiStatus(status, intake) {
  switch (status) {
    case 'waiting':
      return intake?.readback && !intake?.confirmed ? 'intake_draft' : 'created';
    case 'summary_ready':
    case 'in_consultation':
      return 'summary_ready';
    case 'plan_draft':
      return 'plan_draft';
    case 'plan_approved':
      return 'plan_approved';
    case 'patient_accepted':
    case 'in_hospital_steps':
      return 'plan_accepted';
    case 'completed':
    case 'home_care':
      return 'completed';
    default:
      return status;
  }
}

// ---------- accounts
export function toUiUser(u) {
  if (!u) return u;
  return {
    ...u,
    preferred_language: u.language,
    home_district: u.homeDistrict,
    doctor_code: u.doctorCode,
    languages_spoken: u.languages,
    local_doctor_name: u.localDoctor?.name || '',
    local_doctor_phone: u.localDoctor?.phone || '',
    asha_name: u.asha?.name || '',
    asha_phone: u.asha?.phone || '',
    sex: SEX_FROM_API[u.sex] || u.sex,
  };
}

export function toUiSession(s) {
  return { token: s.token, role: s.user.role, user: toUiUser(s.user), doctor_code: s.user.doctorCode };
}

export function toApiLogin(p) {
  return p.role === 'doctor'
    ? { role: 'doctor', login: p.email, secret: p.password }
    : { role: 'patient', login: p.phone, secret: p.pin };
}

export function toApiPatientRegistration(f) {
  const person = (name, phone) => (String(name || '').trim() ? { name: name.trim(), phone: String(phone || '').trim() || null } : null);
  return {
    name: f.name,
    phone: String(f.phone || '').replace(/\D/g, ''),
    ...(f.google_credential ? { googleCredential: f.google_credential } : { pin: String(f.pin || '').trim() }),
    language: f.preferred_language,
    age: f.age ? Number(f.age) : null,
    sex: SEX_TO_API[f.sex] || null,
    homeDistrict: f.home_district || null,
    localDoctor: person(f.local_doctor_name, f.local_doctor_phone),
    asha: person(f.asha_name, f.asha_phone),
    consent: Boolean(f.consent),
  };
}

export function toApiDoctorRegistration(f) {
  return {
    name: f.name,
    ...(f.google_credential ? { googleCredential: f.google_credential } : { email: f.email, password: f.password }),
    hospital: f.hospital,
    department: f.department,
    languages: f.languages_spoken,
    preferredLanguage: 'en',
  };
}

export function toUiLanguage(l) {
  return {
    code: l.code,
    locale: l.ttsLang,
    label: `${l.nativeName} (${l.name})`,
    nativeName: l.nativeName,
    englishName: l.name,
    experimental: l.tier === 'experimental',
  };
}

// ---------- plan: structured (server) <-> text cells (screens)
function doseText(m) {
  return m.doseAmount == null ? 'unclear' : `${m.doseAmount} ${m.doseUnit || ''}`.trim();
}

function timingText(m) {
  return m.timing?.length ? m.timing.map(cap).join(', ') : 'unclear';
}

function durationText(m) {
  return m.durationDays == null ? 'Until review' : `${m.durationDays} days`;
}

function toUiMedicine(m, sentence) {
  return {
    id: m.medicineId,
    name: m.name,
    dose: doseText(m),
    timing: timingText(m),
    duration: durationText(m),
    instruction: FOOD_TO_TEXT[m.foodRelation] || 'unclear',
    native_instruction: sentence || '',
    notes: m.notes || '',
  };
}

export function toUiPlan(planState) {
  const dp = planState?.doctorPlan;
  if (!dp) return null;
  const pp = planState.patientPlan;
  const text = (list, key, id) => list?.find((x) => x[key] === id)?.textPatientLang || '';

  const nativeLines = pp
    ? [
        ...pp.medicines.map((m) => m.textPatientLang),
        ...pp.tests.map((t) => t.textPatientLang),
        ...pp.nextStepsPatientLang,
        ...pp.lifestylePatientLang,
        ...pp.warningSigns.map((w) => w.textPatientLang),
        pp.followUpPatientLang,
      ].filter(Boolean)
    : [];

  return {
    dictation_text: planState.dictation || '',
    medicines: dp.medicines.map((m) => toUiMedicine(m, text(pp?.medicines, 'medicineId', m.medicineId))),
    tests: dp.tests.map((t) => ({
      id: t.testId,
      name: t.name,
      when: [t.when, t.where].filter(Boolean).join(' · '),
      native_text: text(pp?.tests, 'testId', t.testId),
    })),
    warnings: dp.warningSigns.map((w) => ({
      id: w.signId,
      text: `${w.text} → ${w.action}`.replace(/ → $/, ''),
      action: w.action,
      native_text: text(pp?.warningSigns, 'signId', w.signId),
    })),
    follow_up: [dp.followUp?.when, dp.followUp?.where].filter(Boolean).join(' · '),
    next_steps: dp.nextSteps,
    lifestyle: dp.lifestyle,
    advice_native: pp ? [...pp.nextStepsPatientLang, ...pp.lifestylePatientLang].filter(Boolean) : [],
    unclear_items: dp.unclearItems,
    native_plan_text: nativeLines.join('\n'),
    english_back_translation: pp?.backTranslationDoctorLang || '',
    // The server's numbers check is the authority: no checked patient version = blocked.
    mismatch_detected: !planState.consistencyOk,
    mismatch_reasons: planState.consistencyOk ? [] : ['The patient version is missing or does not match the plan. Save the plan again.'],
    approved_at: planState.approved ? planState.approvedAt : null,
    version: planState.version,
  };
}

function parseDose(text) {
  const m = String(text || '').trim().match(/^(\d+(?:\.\d+)?)\s*(.*)$/);
  return m ? { doseAmount: Number(m[1]), doseUnit: m[2].trim() } : { doseAmount: null, doseUnit: '' };
}

function parseTiming(text) {
  const t = String(text || '').toLowerCase();
  return SLOTS.filter((s) => t.includes(s));
}

function parseDuration(text) {
  const t = String(text || '').toLowerCase();
  const n = t.match(/(\d+)\s*(day|week|month)/);
  if (!n) return null; // "Until review", "unclear", empty: no fixed number of days
  const mult = { day: 1, week: 7, month: 30 }[n[2]];
  return Number(n[1]) * mult;
}

function parseFood(text) {
  const t = String(text || '').toLowerCase();
  if (t.includes('before')) return 'before_food';
  if (t.includes('after')) return 'after_food';
  if (t.includes('with')) return 'with_food';
  return 'not_specified';
}

/** Edited table cells + the plan on the server -> the full structured plan for PATCH /plan. */
export function toApiPlan(edits, serverPlan) {
  const orig = serverPlan || { medicines: [], tests: [], nextSteps: [], lifestyle: [], warningSigns: [], followUp: { when: null }, unclearItems: [] };
  const origMed = Object.fromEntries(orig.medicines.map((m) => [m.medicineId, m]));
  const origTest = Object.fromEntries(orig.tests.map((t) => [t.testId, t]));
  const origSign = Object.fromEntries(orig.warningSigns.map((w) => [w.signId, w]));

  const medicines = (edits.medicines || []).map((m) => {
    const before = origMed[m.id];
    const timing = parseTiming(m.timing);
    const sameSlots = before && [...before.timing].sort().join() === [...timing].sort().join();
    return {
      medicineId: m.id,
      name: String(m.name || '').trim(),
      ...parseDose(m.dose),
      timesPerDay: sameSlots ? before.timesPerDay : timing.length || null,
      timing,
      foodRelation: parseFood(m.instruction),
      durationDays: parseDuration(m.duration),
      notes: m.notes || before?.notes || null,
    };
  });

  const tests = (edits.tests || []).map((t) => {
    const before = origTest[t.id];
    const unchanged = before && [before.when, before.where].filter(Boolean).join(' · ') === t.when;
    return {
      testId: t.id,
      name: String(t.name || '').trim(),
      when: unchanged ? before.when : String(t.when || '').trim() || null,
      where: unchanged ? before.where : null,
    };
  });

  const warningSigns = (edits.warnings || []).map((w) => {
    const before = origSign[w.id];
    const shown = before ? `${before.text} → ${before.action}`.replace(/ → $/, '') : null;
    if (shown === w.text) return before;
    const [text, action] = String(w.text || '').split(' → ').map((s) => s.trim()); // the cell shows "sign → what to do"
    return { signId: w.id, text: text || '', action: action || w.action || before?.action || '' };
  });

  const followShown = [orig.followUp?.when, orig.followUp?.where].filter(Boolean).join(' · ');
  const followUp = followShown === edits.follow_up ? orig.followUp : { when: String(edits.follow_up || '').trim() || null, where: null };

  return {
    medicines,
    tests,
    nextSteps: orig.nextSteps,
    lifestyle: orig.lifestyle,
    warningSigns,
    followUp,
    unclearItems: [], // the doctor has now reviewed the table; anything still empty shows as "unclear" again
  };
}

// ---------- quick check
export function toUiQuickCheck(result, planState) {
  if (!result) return null;
  const dp = planState?.doctorPlan;
  const describe = (refId) => {
    const m = dp?.medicines.find((x) => x.medicineId === refId);
    if (m) return { label: `${m.name} (${doseText(m)})`, expected: `${timingText(m)} · ${FOOD_TO_TEXT[m.foodRelation] || ''}` };
    const t = dp?.tests.find((x) => x.testId === refId);
    if (t) return { label: t.name, expected: [t.when, t.where].filter(Boolean).join(' · ') };
    const w = dp?.warningSigns.find((x) => x.signId === refId);
    if (w) return { label: 'Danger sign', expected: `${w.text} → ${w.action}` };
    if (refId === 'followUp') return { label: 'Next visit', expected: dp?.followUp?.when || '' };
    return { label: refId, expected: '' };
  };
  const items = result.items.map((i) => {
    const d = describe(i.refId);
    return {
      id: i.refId,
      label: d.label,
      expected: d.expected,
      status: i.status,
      severity: i.severity,
      what_patient_said: i.whatPatientSaid,
      re_explanation_native: i.reExplanationPatientLang || '',
      re_explanation_english: i.status === 'correct' ? '' : d.expected,
    };
  });
  const count = (s) => items.filter((i) => i.status === s).length;
  return {
    checked_at: result.at,
    recall_text: result.transcript,
    passed: result.allHighSeverityCorrect, // computed by the server, not here
    correct_count: count('correct'),
    wrong_count: count('wrong') + count('unclear'),
    missing_count: count('missing'),
    total: items.length,
    extras: result.extras,
    items,
  };
}

// ---------- documents
function toUiDocuments(v, ctx) {
  const docs = v.documents;
  if (!docs) return null;
  const plan = toUiPlan(v.plan);
  const date = new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  const lines = (s) => String(s || '').split('\n').map((l) => l.replace(/^[•\-\s]+/, '').trim()).filter(Boolean);
  return {
    local_doctor_letter: {
      title: 'Letter for the local doctor',
      date,
      recipient: ctx.local_doctor_name || 'Local doctor',
      sender: [ctx.doctor_name, ctx.hospital].filter(Boolean).join(', '),
      patient_line: ctx.patient_name,
      summary: docs.localDoctorLetterDoctorLang, // the full letter; the page shows it with line breaks
      medicines_text: '',
      tests_text: '',
      warnings_text: '',
      follow_up: plan?.follow_up || '',
    },
    asha_worker_report: {
      title: 'ASHA report',
      date,
      asha_name: ctx.asha_name || 'ASHA worker',
      patient_name: ctx.patient_name,
      home_district: ctx.patient_district,
      checklist: lines(docs.ashaReportPatientLang),
    },
    patient_daily_schedule: {
      title: 'Daily medicine schedule',
      date,
      patient_name: ctx.patient_name,
      doctor_name: ctx.doctor_name,
      hospital: ctx.hospital,
      medicines: plan?.medicines || [],
      warnings: plan?.warnings || [],
      follow_up: plan?.follow_up || '',
      native_summary: docs.patientSchedulePatientLang,
    },
  };
}

// ---------- the visit
/**
 * @param v    visit JSON from the server (patient or doctor view)
 * @param me   the logged-in user (screen shape), used for the patient's own details on patient screens
 */
export function toUiVisit(v, me) {
  if (!v) return v;
  const lang = getLanguageMeta(v.patientLanguage);
  const p = v.patient; // present on the doctor's view
  const d = v.doctor; // present on the patient's view
  const ctx = {
    patient_name: p?.name ?? me?.name ?? '',
    patient_age: p?.age ?? me?.age ?? null,
    patient_sex: SEX_FROM_API[p?.sex] || me?.sex || '',
    patient_district: p?.homeDistrict ?? me?.home_district ?? '',
    local_doctor_name: p?.localDoctorName ?? me?.local_doctor_name ?? '',
    asha_name: p?.ashaName ?? me?.asha_name ?? '',
    doctor_name: d?.name ?? (me?.role === 'doctor' ? me.name : ''),
    department: d?.department ?? (me?.role === 'doctor' ? me.department : ''),
    hospital: v.hospital,
  };
  const s = v.intake?.summary;
  const lastCheck = v.quickChecks?.[v.quickChecks.length - 1];

  return {
    id: v.id,
    token_number: v.tokenNumber,
    status: toUiStatus(v.status, v.intake),
    api_status: v.status,
    created_at: v.createdAt,
    updated_at: v.updatedAt,
    patient_language: v.patientLanguage,
    summary_language: v.intake?.language || v.patientLanguage,
    language_experimental: v.patientLanguageTier === 'experimental' || Boolean(lang.experimental),
    ...ctx,
    intake: {
      raw_text: v.intake?.transcripts?.[v.intake.transcripts.length - 1] || '',
      readback_native: v.intake?.readback || '',
      insufficient_message: v.intake?.insufficientMessage || '',
      confirmed_at: v.intake?.confirmed ? v.updatedAt : null,
    },
    summary: s
      ? {
          chief_complaint: s.chiefComplaint,
          english_summary: [
            `Current medicines: ${s.currentMedicines.length ? s.currentMedicines.join('; ') : 'none mentioned'}`,
            `Allergies: ${Array.isArray(s.allergies) ? s.allergies.join('; ') || 'none' : 'not mentioned'}`,
          ].join('. '),
          key_points: s.hpi,
          original_phrases: s.originalPhrases.map((ph) => ({
            native: ph.original,
            gloss: `"${ph.literal}" · ${ph.possibleMeanings.join('; ')}`,
          })),
          flags: s.flags.map((f, i) => ({
            id: `flag-${i}`,
            type: f.type,
            severity: f.type === 'red_flag_mentioned' ? 'warning' : 'info',
            label: f.text,
            detail: f.reason,
            question_english: f.suggestedQuestionDoctorLang,
            question_native: f.suggestedQuestionPatientLang,
          })),
        }
      : null,
    plan: toUiPlan(v.plan),
    play_count: v.acceptance?.timesPlayed || 0,
    accepted_plan_version: v.acceptance?.planVersion ?? null,
    quick_check: lastCheck ? toUiQuickCheck(lastCheck, v.plan) : null,
    quick_check_attempts: v.quickChecks?.length || 0,
    documents: toUiDocuments(v, ctx),
  };
}

export function toUiQueueItem(q) {
  const lang = getLanguageMeta(q.patientLanguage);
  return {
    id: q.id,
    token_number: q.tokenNumber,
    status: toUiStatus(q.status, null),
    patient_language: q.patientLanguage,
    language_experimental: Boolean(lang.experimental),
    patient_name: q.patient?.name || '',
    patient_age: q.patient?.age ?? '',
    patient_sex: SEX_FROM_API[q.patient?.sex] || '',
    summary: q.chiefComplaint ? { chief_complaint: q.chiefComplaint, flags: Array.from({ length: q.flagCount || 0 }) } : null,
    quick_check: q.lastQuickCheck
      ? { passed: q.lastQuickCheck.allHighSeverityCorrect, correct_count: q.lastQuickCheck.correct, total: q.lastQuickCheck.total }
      : null,
  };
}

export function toUiPatientVisitRow(v) {
  return {
    id: v.id,
    token_number: v.tokenNumber,
    status: toUiStatus(v.status, null),
    created_at: v.createdAt,
    doctor_name: v.doctor?.name || '',
    hospital: v.doctor?.hospital || '',
    // The list has no plan details; this only tells the resume logic that an approved plan exists.
    plan: v.status === 'plan_approved' ? { approved_at: v.createdAt } : null,
  };
}
