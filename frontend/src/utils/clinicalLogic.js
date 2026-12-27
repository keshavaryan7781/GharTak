import EN_STRINGS from '../i18n/en.json';
import GENERATED_STRINGS from '../i18n/patientStrings.json';

// Same codes and tiers as server/app/lang.py (GET /api/languages); used offline for labels and speech.
export const SUPPORTED_LANGUAGES = [
  { code: 'bn', locale: 'bn-IN', label: 'বাংলা (Bengali)', nativeName: 'বাংলা', englishName: 'Bengali', experimental: false },
  { code: 'hi', locale: 'hi-IN', label: 'हिन्दी (Hindi)', nativeName: 'हिन्दी', englishName: 'Hindi', experimental: false },
  { code: 'en', locale: 'en-IN', label: 'English (English)', nativeName: 'English', englishName: 'English', experimental: false },
  { code: 'as', locale: 'as-IN', label: 'অসমীয়া (Assamese)', nativeName: 'অসমীয়া', englishName: 'Assamese', experimental: true },
  { code: 'brx', locale: 'brx-IN', label: 'बड़ो (Bodo)', nativeName: 'बड़ो', englishName: 'Bodo', experimental: true },
  { code: 'doi', locale: 'doi-IN', label: 'डोगरी (Dogri)', nativeName: 'डोगरी', englishName: 'Dogri', experimental: true },
  { code: 'gu', locale: 'gu-IN', label: 'ગુજરાતી (Gujarati)', nativeName: 'ગુજરાતી', englishName: 'Gujarati', experimental: true },
  { code: 'kn', locale: 'kn-IN', label: 'ಕನ್ನಡ (Kannada)', nativeName: 'ಕನ್ನಡ', englishName: 'Kannada', experimental: true },
  { code: 'ks', locale: 'ks-IN', label: 'کٲشُر (Kashmiri)', nativeName: 'کٲشُر', englishName: 'Kashmiri', experimental: true },
  { code: 'kok', locale: 'kok-IN', label: 'कोंकणी (Konkani)', nativeName: 'कोंकणी', englishName: 'Konkani', experimental: true },
  { code: 'mai', locale: 'mai-IN', label: 'मैथिली (Maithili)', nativeName: 'मैथिली', englishName: 'Maithili', experimental: true },
  { code: 'ml', locale: 'ml-IN', label: 'മലയാളം (Malayalam)', nativeName: 'മലയാളം', englishName: 'Malayalam', experimental: true },
  { code: 'mni', locale: 'mni-IN', label: 'মৈতৈলোন্ (Manipuri)', nativeName: 'মৈতৈলোন্', englishName: 'Manipuri', experimental: true },
  { code: 'mr', locale: 'mr-IN', label: 'मराठी (Marathi)', nativeName: 'मराठी', englishName: 'Marathi', experimental: true },
  { code: 'ne', locale: 'ne-NP', label: 'नेपाली (Nepali)', nativeName: 'नेपाली', englishName: 'Nepali', experimental: true },
  { code: 'or', locale: 'or-IN', label: 'ଓଡ଼ିଆ (Odia)', nativeName: 'ଓଡ଼ିଆ', englishName: 'Odia', experimental: true },
  { code: 'pa', locale: 'pa-IN', label: 'ਪੰਜਾਬੀ (Punjabi)', nativeName: 'ਪੰਜਾਬੀ', englishName: 'Punjabi', experimental: true },
  { code: 'sa', locale: 'sa-IN', label: 'संस्कृतम् (Sanskrit)', nativeName: 'संस्कृतम्', englishName: 'Sanskrit', experimental: true },
  { code: 'sat', locale: 'sat-IN', label: 'ᱥᱟᱱᱛᱟᱲᱤ (Santali)', nativeName: 'ᱥᱟᱱᱛᱟᱲᱤ', englishName: 'Santali', experimental: true },
  { code: 'sd', locale: 'sd-IN', label: 'سنڌي (Sindhi)', nativeName: 'سنڌي', englishName: 'Sindhi', experimental: true },
  { code: 'ta', locale: 'ta-IN', label: 'தமிழ் (Tamil)', nativeName: 'தமிழ்', englishName: 'Tamil', experimental: true },
  { code: 'te', locale: 'te-IN', label: 'తెలుగు (Telugu)', nativeName: 'తెలుగు', englishName: 'Telugu', experimental: true },
  { code: 'ur', locale: 'ur-IN', label: 'اردو (Urdu)', nativeName: 'اردو', englishName: 'Urdu', experimental: true },
];

export const VISIT_STATUS = {
  CREATED: 'created',
  INTAKE_DRAFT: 'intake_draft',
  SUMMARY_READY: 'summary_ready',
  PLAN_DRAFT: 'plan_draft',
  PLAN_APPROVED: 'plan_approved',
  PLAN_ACCEPTED: 'plan_accepted',
  COMPLETED: 'completed',
};

export const PATIENT_VIEWABLE_PLAN_STATUSES = [
  VISIT_STATUS.PLAN_APPROVED,
  VISIT_STATUS.PLAN_ACCEPTED,
  VISIT_STATUS.COMPLETED,
];

/**
 * Checks whether a patient is permitted to view a care plan.
 * Unapproved plans must never be displayed to patients.
 */
export function canPatientViewPlan(visit) {
  if (!visit) return false;
  const statusAllowed = PATIENT_VIEWABLE_PLAN_STATUSES.includes(visit.status);
  const hasApprovedPlan = Boolean(visit.plan && visit.plan.approved_at);
  return statusAllowed && hasApprovedPlan;
}

/**
 * Maps backend HTTP status + machine error code into user-friendly clinical guidance.
 */
export function mapApiError(error) {
  const status = error?.status ?? error?.response?.status ?? 0;
  const code = (error?.code || error?.detail?.code || '').toUpperCase();
  const rawMessage = error?.message || error?.detail?.message || '';

  if (code === 'STORY_TOO_SHORT') {
    return {
      code,
      status: 400,
      severity: 'warning',
      title: 'Please tell us a little more',
      message: rawMessage,
      retryable: false,
      blocksApproval: false,
    };
  }

  if (code === 'DOCTOR_CODE_NOT_FOUND' || (status === 404 && code.includes('DOCTOR'))) {
    return {
      code: 'DOCTOR_CODE_NOT_FOUND',
      status: 404,
      severity: 'error',
      title: 'Doctor code not found',
      message: 'Please check the OPD doctor code printed at the desk (for example, DR-DEMO1) and try again.',
      retryable: false,
      blocksApproval: false,
    };
  }

  if (code === 'ALREADY_REGISTERED') {
    return { code, status, severity: 'error', title: 'Account already exists', message: rawMessage, retryable: false, blocksApproval: false };
  }

  if (code.startsWith('GOOGLE_') || code.startsWith('CAPTCHA_')) {
    return { code, status, severity: 'error', title: 'Could not sign you in', message: rawMessage, retryable: false, blocksApproval: false };
  }

  if (['AI_KEY_NEEDED', 'AI_KEY_INVALID', 'ACCESS_CODE_WRONG', 'SAMPLE_ONLY'].includes(code)) {
    return { code, status, severity: 'warning', title: 'Choose how to use the AI', message: rawMessage, retryable: true, blocksApproval: false };
  }

  if (code === 'INVALID_STATUS' || status === 409) {
    return {
      code: 'INVALID_STATUS',
      status: 409,
      severity: 'warning',
      title: 'Step not ready yet',
      message: rawMessage || 'This action cannot be completed in the current visit step. Please refresh or finish the previous step first.',
      retryable: true,
      blocksApproval: false,
    };
  }

  if (code === 'PLAN_MISMATCH' || (status === 422 && code.includes('MISMATCH'))) {
    return {
      code: 'PLAN_MISMATCH',
      status: 422,
      severity: 'blocker',
      title: 'Dose or timing mismatch detected',
      message:
        rawMessage ||
        'The native-language translation does not match the prescribed dose or schedule. Plan approval is blocked until the translation is regenerated and verified.',
      retryable: true,
      blocksApproval: true,
    };
  }

  if (code === 'AI_OUTPUT_INVALID' || status === 502) {
    return {
      code: 'AI_OUTPUT_INVALID',
      status: 502,
      severity: 'warning',
      title: 'Could not prepare a clear draft',
      message: 'The draft output was incomplete or unclear. Please try generating it again.',
      retryable: true,
      blocksApproval: false,
    };
  }

  if (code === 'AI_TIMEOUT' || status === 504) {
    return {
      code: 'AI_TIMEOUT',
      status: 504,
      severity: 'warning',
      title: 'Request timed out',
      message: 'Preparing the translation took longer than expected. Please tap retry to try again.',
      retryable: true,
      blocksApproval: false,
    };
  }

  if (status === 401 || code === 'UNAUTHORIZED') {
    return {
      code: 'UNAUTHORIZED',
      status: 401,
      severity: 'error',
      title: 'Invalid sign-in details',
      message: rawMessage || 'Please check your credentials and try again.',
      retryable: false,
      blocksApproval: false,
    };
  }

  return {
    code: code || 'REQUEST_FAILED',
    status: status || 500,
    severity: 'error',
    title: 'Something went wrong',
    message: rawMessage || 'Unable to complete the request right now. Please try again.',
    retryable: true,
    blocksApproval: false,
  };
}

/**
 * Resolves a language code ('bn', 'hi', 'en', etc.) to a BCP-47 speech synthesis locale.
 */
export function resolveSpeechLocale(langCode) {
  if (!langCode) return 'bn-IN';
  const normalized = String(langCode).toLowerCase().split('-')[0];
  const found = SUPPORTED_LANGUAGES.find((l) => l.code === normalized);
  return found ? found.locale : 'en-IN';
}

// Letters -> languages written with them. The first one is used when the given language can't be right.
const SCRIPTS = [
  [/[\u0900-\u097F]/, ['hi', 'mr', 'ne', 'kok', 'mai', 'doi', 'brx', 'sa', 'sd', 'ks']],
  [/[\u0980-\u09FF]/, ['bn', 'as', 'mni']],
  [/[\u0A00-\u0A7F]/, ['pa']],
  [/[\u0A80-\u0AFF]/, ['gu']],
  [/[\u0B00-\u0B7F]/, ['or']],
  [/[\u0B80-\u0BFF]/, ['ta']],
  [/[\u0C00-\u0C7F]/, ['te']],
  [/[\u0C80-\u0CFF]/, ['kn']],
  [/[\u0D00-\u0D7F]/, ['ml']],
  [/[\u0600-\u06FF]/, ['ur', 'sd', 'ks']],
  [/[\u1C50-\u1C7F]/, ['sat']],
  [/[\uABC0-\uABFF]/, ['mni']],
];

/**
 * The voice that can read this text. A patient whose app is in English may speak Hindi; an English voice
 * skips Hindi letters and says only "question mark", so the letters win over the visit's language.
 */
export function speechLocaleForText(text, langCode) {
  const lang = String(langCode || '').toLowerCase().split('-')[0];
  const found = SCRIPTS.filter(([letters]) => letters.test(text));
  if (!found.length || found.some(([, langs]) => langs.includes(lang))) return resolveSpeechLocale(langCode);
  return resolveSpeechLocale(found[0][1][0]);
}

/** Cuts text into short pieces for speaking, at sentence ends, then commas, then spaces. Nothing is dropped. */
export function splitForSpeech(text, max = 120) {
  const pieces = [];
  let rest = String(text || '').trim();
  while (rest.length > max) {
    const head = rest.slice(0, max);
    // a mark counts only before a space, so "2.5 mg" is never cut
    const cut = [/[।.?!؟۔|](?=\s)/g, /[,;:،](?=\s)/g, /\s/g]
      .map((marks) => [...head.matchAll(marks)].pop()?.index)
      .find((at) => at > 0);
    const end = cut === undefined ? max : cut + 1;
    pieces.push(rest.slice(0, end).trim());
    rest = rest.slice(end).trim();
  }
  if (rest) pieces.push(rest);
  return pieces;
}

export function getLanguageMeta(langCode) {
  const normalized = String(langCode || 'bn').toLowerCase().split('-')[0];
  return SUPPORTED_LANGUAGES.find((l) => l.code === normalized) || SUPPORTED_LANGUAGES[0];
}

/**
 * Detects whether a structured care plan contains unresolved 'unclear' fields.
 */
export function findUnclearPlanFields(plan) {
  if (!plan) return [];
  const issues = [];
  (plan.medicines || []).forEach((med, index) => {
    ['name', 'dose', 'timing', 'duration', 'instruction'].forEach((field) => {
      const val = String(med[field] || '').trim().toLowerCase();
      if (!val || val === 'unclear' || val.includes('unclear')) {
        issues.push({ section: 'medicines', index, field, label: med.name || `Medicine #${index + 1}` });
      }
    });
  });
  (plan.tests || []).forEach((t, index) => {
    const val = String(t.name || '').trim().toLowerCase();
    const when = String(t.when || '').trim().toLowerCase();
    if (!val || val.includes('unclear')) {
      issues.push({ section: 'tests', index, field: 'name', label: `Test #${index + 1}` });
    }
    if (!when || when.includes('unclear')) {
      issues.push({ section: 'tests', index, field: 'when', label: t.name || `Test #${index + 1}` });
    }
  });
  (plan.warnings || []).forEach((w, index) => {
    const val = String(w.text || '').trim().toLowerCase();
    if (!val || val.includes('unclear')) {
      issues.push({ section: 'warnings', index, field: 'text', label: `Warning #${index + 1}` });
    }
  });
  return issues;
}

/**
 * Checks whether the structured medicines match the English back-translation text.
 * Returns mismatch reasons if dose or timing keywords diverge.
 */
export function detectPlanMismatch(plan) {
  if (!plan) return { hasMismatch: false, reasons: [] };
  if (plan.mismatch_detected) {
    return {
      hasMismatch: true,
      reasons: plan.mismatch_reasons?.length
        ? plan.mismatch_reasons
        : ['Dose or schedule in the native translation does not match the edited table.'],
    };
  }
  // Plans from the server were already checked there (structured numbers + dose in every sentence).
  // Matching words against the English back-translation would wrongly block "75 milligrams" vs "75 mg".
  if (plan.version !== undefined) {
    return { hasMismatch: false, reasons: [] };
  }
  const backText = String(plan.english_back_translation || '').toLowerCase();
  const reasons = [];

  (plan.medicines || []).forEach((med) => {
    const dose = String(med.dose || '').trim().toLowerCase();
    const name = String(med.name || '').trim();
    if (dose && !dose.includes('unclear') && backText && !backText.includes(dose)) {
      reasons.push(`Dose mismatch for ${name || 'medicine'}: table lists "${med.dose}", but back-translation does not confirm it.`);
    }
    const timing = String(med.timing || '').trim().toLowerCase();
    if (timing && !timing.includes('unclear') && backText) {
      const slots = ['morning', 'afternoon', 'night'].filter((slot) => timing.includes(slot));
      slots.forEach((slot) => {
        if (!backText.includes(slot)) {
          reasons.push(`Timing mismatch for ${name || 'medicine'}: "${slot}" schedule missing from back-translation.`);
        }
      });
    }
  });

  return {
    hasMismatch: reasons.length > 0,
    reasons,
  };
}

/**
 * Which of the patient's own phrases a flag quotes, e.g. 'বুকে চাপ' (pressure on the chest).
 * Empty when it quotes none: the doctor must never be shown an unrelated phrase as the reason for a flag.
 */
export function quotedPhraseIndices(flag, phrases = []) {
  const quoted = [...`${flag?.label || ''} ${flag?.detail || ''}`.matchAll(/['"‘“]([^'"‘’“”]{2,})['"’”]/g)].map((m) => m[1].trim().toLowerCase());
  return phrases.flatMap((p, i) => {
    const native = String(p?.native || '').trim().toLowerCase();
    return native && quoted.some((q) => native.includes(q) || q.includes(native)) ? [i] : [];
  });
}

/**
 * Groups approved medicines into Morning, Afternoon, and Night schedule buckets
 * for the patient-friendly Plan Player.
 */
export function groupMedicinesByTimeOfDay(medicines = []) {
  const buckets = {
    morning: [],
    afternoon: [],
    night: [],
  };

  medicines.forEach((med) => {
    const timing = String(med.timing || '').toLowerCase();
    let matched = false;
    if (timing.includes('morning') || timing.includes('সকাল') || timing.includes('सुबह') || timing.includes('od') || timing.includes('bd') || timing.includes('tds')) {
      buckets.morning.push(med);
      matched = true;
    }
    if (timing.includes('afternoon') || timing.includes('দুপুর') || timing.includes('दोपहर') || timing.includes('tds')) {
      buckets.afternoon.push(med);
      matched = true;
    }
    if (timing.includes('night') || timing.includes('evening') || timing.includes('রাত') || timing.includes('रात') || timing.includes('hs') || timing.includes('bd') || timing.includes('tds')) {
      buckets.night.push(med);
      matched = true;
    }
    if (!matched) {
      buckets.morning.push(med);
    }
  });

  return buckets;
}

/**
 * Evaluates a patient's spoken/typed quick-check recall against approved medicines & warnings.
 * Produces per-item status: 'correct' | 'wrong' | 'missing' with native re-explanation text.
 */
export function evaluateQuickCheckRecall(recallText, plan, langCode = 'bn') {
  const text = String(recallText || '').toLowerCase();
  const isHindi = langCode === 'hi';
  const isEnglish = langCode === 'en';
  const items = [];

  (plan?.medicines || []).forEach((med) => {
    const nameLower = String(med.name || '').toLowerCase();
    const firstWord = nameLower.split(/\s+/)[0];
    const doseLower = String(med.dose || '').toLowerCase();
    const timingLower = String(med.timing || '').toLowerCase();

    const mentionedName =
      (firstWord && text.includes(firstWord)) ||
      (med.native_name && text.includes(String(med.native_name).toLowerCase())) ||
      text.includes('medicine') ||
      text.includes('tablet') ||
      text.includes('ওষুধ') ||
      text.includes('ট্যাবলেট') ||
      text.includes('दवा') ||
      text.includes('गोली');

    const expectsMorning = timingLower.includes('morning') || timingLower.includes('bd') || timingLower.includes('od');
    const expectsNight = timingLower.includes('night') || timingLower.includes('bd') || timingLower.includes('hs');
    const expectsAfternoon = timingLower.includes('afternoon') || timingLower.includes('tds');

    const saidMorning = text.includes('morning') || text.includes('সকাল') || text.includes('सुबह');
    const saidAfternoon = text.includes('afternoon') || text.includes('দুপুর') || text.includes('दोपहर');
    const saidNight = text.includes('night') || text.includes('evening') || text.includes('রাত') || text.includes('रात');
    const saidWrongDose =
      (doseLower.includes('1') && (text.includes('2 tablet') || text.includes('two tablet') || text.includes('দুটি') || text.includes('दो गोली'))) ||
      (expectsMorning && !expectsAfternoon && saidAfternoon && !saidMorning) ||
      (text.includes('empty stomach') && String(med.instruction || '').toLowerCase().includes('after food'));

    let status = 'missing';
    if (saidWrongDose) {
      status = 'wrong';
    } else if (
      mentionedName &&
      ((expectsMorning && saidMorning) || (expectsNight && saidNight) || (expectsAfternoon && saidAfternoon) || (!expectsMorning && !expectsNight && !expectsAfternoon))
    ) {
      status = 'correct';
    } else if (mentionedName && (saidMorning || saidNight || saidAfternoon)) {
      status = 'wrong';
    }

    const reExplanationNative = isEnglish
      ? `Take ${med.name} (${med.dose}) — ${med.timing}. ${med.instruction || ''}`
      : isHindi
        ? `${med.name} (${med.dose}) — ${med.native_instruction || med.timing}। कृपया सही मात्रा और समय याद रखें।`
        : `${med.name} (${med.dose}) — ${med.native_instruction || med.timing}। অনুগ্রহ করে সঠিক মাত্রা ও সময় মেনে খাবেন।`;

    items.push({
      id: med.id || med.name,
      label: `${med.name} (${med.dose})`,
      expected: `${med.timing} · ${med.instruction || med.duration || ''}`.trim(),
      status,
      re_explanation_native: reExplanationNative,
      re_explanation_english: `Take ${med.name} ${med.dose} (${med.timing})${med.instruction ? `, ${med.instruction}` : ''}.`,
    });
  });

  if (plan?.warnings?.length > 0) {
    const firstWarning = plan.warnings[0];
    const mentionedWarning =
      text.includes('hospital') ||
      text.includes('doctor') ||
      text.includes('fever') ||
      text.includes('breath') ||
      text.includes('emergency') ||
      text.includes('হাসপাতাল') ||
      text.includes('ডাক্তার') ||
      text.includes('জ্বর') ||
      text.includes('শ্বাসকষ্ট') ||
      text.includes('अस्पताल') ||
      text.includes('डॉक्टर') ||
      text.includes('बुखार');

    items.push({
      id: 'warning-sign',
      label: 'Warning signs & when to return',
      expected: firstWarning.text,
      status: mentionedWarning ? 'correct' : 'missing',
      re_explanation_native:
        firstWarning.native_text ||
        (isHindi
          ? 'तेज बुखार, सांस फूलने या चक्कर आने पर तुरंत अस्पताल आएं।'
          : isEnglish
            ? firstWarning.text
            : 'তীব্র জ্বর, শ্বাসকষ্ট বা মাথা ঘোরা হলে দেরি না করে দ্রুত হাসপাতালে আসুন।'),
      re_explanation_english: firstWarning.text,
    });
  }

  const correctCount = items.filter((i) => i.status === 'correct').length;
  const wrongCount = items.filter((i) => i.status === 'wrong').length;
  const missingCount = items.filter((i) => i.status === 'missing').length;

  return {
    passed: wrongCount === 0 && missingCount === 0 && items.length > 0,
    correct_count: correctCount,
    wrong_count: wrongCount,
    missing_count: missingCount,
    total: items.length,
    items,
  };
}

/**
 * Formats a visit status string into a clean human-readable label and semantic tone.
 */
export function getVisitStatusMeta(status) {
  switch (status) {
    case VISIT_STATUS.CREATED:
      return { label: 'Joined Queue', tone: 'neutral' };
    case VISIT_STATUS.INTAKE_DRAFT:
      return { label: 'Intake In Progress', tone: 'warning' };
    case VISIT_STATUS.SUMMARY_READY:
      return { label: 'Summary Ready', tone: 'teal' };
    case VISIT_STATUS.PLAN_DRAFT:
      return { label: 'Plan Draft', tone: 'warning' };
    case VISIT_STATUS.PLAN_APPROVED:
      return { label: 'Plan Approved', tone: 'success' };
    case VISIT_STATUS.PLAN_ACCEPTED:
      return { label: 'Patient Accepted', tone: 'success' };
    case VISIT_STATUS.COMPLETED:
      return { label: 'Completed', tone: 'neutral' };
    default:
      return { label: status || 'In Progress', tone: 'neutral' };
  }
}

/**
 * Sorts doctor queue visits cleanly by token number ascending.
 */
export function sortQueueByToken(visits = []) {
  return [...visits].sort((a, b) => {
    const tokenA = Number(a.token_number) || 9999;
    const tokenB = Number(b.token_number) || 9999;
    return tokenA - tokenB;
  });
}

/**
 * Validates registration inputs and returns field error messages.
 */
export function validateRegistration(role, form, t = EN_STRINGS) {
  const errors = {};
  if (!String(form.name || '').trim()) {
    errors.name = t.errName;
  }

  if (role === 'patient') {
    const phoneDigits = String(form.phone || '').replace(/\D/g, '');
    if (phoneDigits.length < 10) {
      errors.phone = t.errPhone;
    }
    const pinDigits = String(form.pin || '').trim();
    if (!form.google_credential && !/^\d{4,6}$/.test(pinDigits)) {
      errors.pin = t.errPin;
    }
    if (!form.preferred_language) {
      errors.preferred_language = t.chooseLanguage;
    }
    if (!form.age || Number(form.age) < 1 || Number(form.age) > 120) {
      errors.age = t.errAge;
    }
    if (!form.sex) {
      errors.sex = 'Select sex.';
    }
    if (!String(form.home_district || '').trim()) {
      errors.home_district = t.errDistrict;
    }
    if (!form.consent) {
      errors.consent = t.errConsent;
    }
  } else {
    if (!form.google_credential && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(form.email || '').trim())) {
      errors.email = 'Enter a valid email address.';
    }
    if (!form.google_credential && String(form.password || '').length < 8) {
      errors.password = 'Password must be at least 8 characters.';
    }
    if (!String(form.hospital || '').trim()) {
      errors.hospital = 'Hospital or clinic name is required.';
    }
    if (!String(form.department || '').trim()) {
      errors.department = 'Department is required.';
    }
    if (!Array.isArray(form.languages_spoken) || form.languages_spoken.length === 0) {
      errors.languages_spoken = 'Select at least one language spoken.';
    }
  }

  return errors;
}

/**
 * Localized patient-facing strings (Native first, English support).
 */
export function getPatientStrings(langCode = 'bn') {
  const code = String(langCode || 'bn').toLowerCase().split('-')[0];
  if (code === 'hi') {
    return {
      ...EN_STRINGS,
      ...GENERATED_STRINGS.hi,
      joinTitle: 'डॉक्टर का कोड दर्ज करें',
      joinSubtitle: 'OPD पर्ची पर लिखा डॉक्टर कोड या टोकन नंबर डालें।',
      startVisit: 'विज़िट शुरू करें',
      storyTitle: 'अपनी तकलीफ बताएं',
      storySubtitle: 'नीचे का हरा बटन दबाकर अपनी भाषा में बोलें, या लिखें।',
      storyPlaceholder: 'जैसे: तीन दिन से तेज बुखार और खांसी है, रात में सांस लेने में दिक्कत होती है...',
      prepareReadback: 'सारांश तैयार करें',
      readbackTitle: 'सुनें और जांचें — क्या यह सही है?',
      yesCorrect: 'हाँ, बिल्कुल सही है',
      fixIt: 'सुधार करें',
      waitingTitle: 'सारांश डॉक्टर को भेज दिया गया है',
      waitingBody: 'कृपया अपनी बारी की प्रतीक्षा करें। डॉक्टर के प्लान को मंज़ूरी मिलते ही यह स्क्रीन अपने-आप खुल जाएगी।',
      planTitle: 'आपकी दवा और देखभाल योजना',
      morning: 'सुबह',
      afternoon: 'दोपहर',
      night: 'रात',
      quickCheckTitle: 'त्वरित जांच — अपने शब्दों में दोहराएं',
      quickCheckSubtitle: 'आप कब और कौन-सी दवा लेंगे? नीचे बोलकर या लिखकर बताएं।',
      checkMyAnswer: 'मेरा उत्तर जांचें',
      retryCheck: 'फिर से कोशिश करें',
      acceptPlan: 'हाँ, मैं समझ गया/गई',
      docsTitle: 'विज़िट के बाद के दस्तावेज़',
      printSave: 'प्रिंट / PDF सेव करें',
      playAudio: 'आवाज़ सुनें',
      stopAudio: 'रोकें',
      noVoice: 'इस फ़ोन में इस भाषा की आवाज़ नहीं है। लिखा हुआ पढ़ें, या किसी से पढ़कर सुनाने को कहें।',
      micStart: 'दबाकर बोलें',
      micStop: 'बोल लिया तो दबाएं',
      micWriting: 'आपकी बात लिखी जा रही है...',
      micDenied: 'माइक चालू करने की अनुमति दें, फिर दोबारा दबाएं।',
      micSilent: 'आपकी आवाज़ सुनाई नहीं दी। दोबारा दबाकर बोलें।',
      micFailed: 'नहीं हो पाया। दोबारा कोशिश करें, या यहां लिखें।',
    };
  }
  // Other languages: labels generated by server/scripts/gen_ui_strings.py (experimental, need native review);
  // any label still missing falls back to English, never to another language's script.
  if (code !== 'bn') {
    return { ...EN_STRINGS, ...(GENERATED_STRINGS[code] || {}) };
  }
  // Default: Bengali (bn)
  return {
    ...EN_STRINGS,
    ...GENERATED_STRINGS.bn,
    joinTitle: 'ডাক্তারের কোড লিখুন',
    joinSubtitle: 'ওপিডি স্লিপে থাকা ডাক্তারের কোড (যেমন DR-DEMO1) অথবা টোকেন নম্বর দিন।',
    startVisit: 'ভিজিট শুরু করুন',
    storyTitle: 'আপনার সমস্যার কথা বলুন',
    storySubtitle: 'নিচের সবুজ বোতাম চেপে আপনার ভাষায় বলুন, বা লিখুন।',
    storyPlaceholder: 'যেমন: তিন দিন ধরে জ্বর আর কাশি হচ্ছে, রাতে বুকে ভারী লাগছে...',
    prepareReadback: 'সারাংশ তৈরি করুন',
    readbackTitle: 'শুনে মিলিয়ে নিন — সব ঠিক আছে কি?',
    yesCorrect: 'হ্যাঁ, ঠিক আছে',
    fixIt: 'সংশোধন করুন',
    waitingTitle: 'সারাংশ পাঠানো হয়েছে — আপনার পালার অপেক্ষায়',
    waitingBody: 'ডাক্তার আপনার সমস্যার সারাংশ পেয়েছেন। ডাক্তার চিকিৎসার পরিকল্পনা অনুমোদন করলেই এখানে দেখা যাবে।',
    planTitle: 'আপনার অনুমোদিত চিকিৎসা পরিকল্পনা',
    morning: 'সকাল',
    afternoon: 'দুপুর',
    night: 'রাত',
    quickCheckTitle: 'দ্রুত যাচাই — নিজের ভাষায় বলুন',
    quickCheckSubtitle: 'কোন ওষুধ কখন খাবেন এবং কখন আবার আসবেন তা নিচে বলুন বা লিখুন।',
    checkMyAnswer: 'উত্তর যাচাই করুন',
    retryCheck: 'আবার চেষ্টা করুন',
    acceptPlan: 'হ্যাঁ, আমি বুঝেছি',
    docsTitle: 'ভিজিট শেষের নথিপত্র',
    printSave: 'প্রিন্ট / পিডিএফ সেভ করুন',
    playAudio: 'শুনুন',
    stopAudio: 'থামান',
    noVoice: 'এই ফোনে এই ভাষায় কথা বলার ব্যবস্থা নেই। লেখাটা পড়ুন, বা কাউকে পড়ে শোনাতে বলুন।',
    micStart: 'চাপ দিয়ে বলুন',
    micStop: 'বলা শেষ হলে চাপুন',
    micWriting: 'আপনার কথা লেখা হচ্ছে...',
    micDenied: 'মাইক চালু করার অনুমতি দিন, তারপর আবার চাপুন।',
    micSilent: 'আপনার কথা শোনা যায়নি। আবার চেপে বলুন।',
    micFailed: 'হলো না। আবার চেষ্টা করুন, বা এখানে লিখুন।',
  };
}
