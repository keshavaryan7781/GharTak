import {
  SUPPORTED_LANGUAGES,
  VISIT_STATUS,
  detectPlanMismatch,
  evaluateQuickCheckRecall,
  getLanguageMeta,
  sortQueueByToken,
} from '../utils/clinicalLogic.js';

const STORAGE_KEY = 'ghartak-local-state-v1';

function createInitialState() {
  const now = new Date();
  const minsAgo = (m) => new Date(now.getTime() - m * 60000).toISOString();

  return {
    doctors: [
      {
        id: 'doc-1',
        role: 'doctor',
        name: 'Dr. Ananya Sen',
        email: 'ananya.sen@ghartak.org',
        password: 'doctor123',
        hospital: 'District Sadar Hospital, Howrah',
        department: 'General Medicine OPD',
        languages_spoken: ['bn', 'hi', 'en'],
        doctor_code: 'DR-DEMO1',
      },
    ],
    patients: [
      {
        id: 'pat-1',
        role: 'patient',
        name: 'Rina Mondal',
        phone: '9830011223',
        pin: '1234',
        preferred_language: 'bn',
        age: 46,
        sex: 'Female',
        home_district: 'Howrah',
        local_doctor_name: 'Dr. Subhash Roy',
        local_doctor_phone: '9831100456',
        asha_name: 'Mita Das',
        asha_phone: '9831100789',
        consent: true,
      },
      {
        id: 'pat-2',
        role: 'patient',
        name: 'Subir Chatterjee',
        phone: '9830044556',
        pin: '1234',
        preferred_language: 'bn',
        age: 58,
        sex: 'Male',
        home_district: 'Hooghly',
        local_doctor_name: 'Dr. Tapas Ghosh',
        local_doctor_phone: '9831200456',
        asha_name: 'Shila Pal',
        asha_phone: '9831200789',
        consent: true,
      },
      {
        id: 'pat-3',
        role: 'patient',
        name: 'Pranab Kalita',
        phone: '9830077889',
        pin: '1234',
        preferred_language: 'as',
        age: 39,
        sex: 'Male',
        home_district: 'Kamrup',
        local_doctor_name: 'Dr. B. Sarma',
        local_doctor_phone: '9435011223',
        asha_name: 'Rupa Devi',
        asha_phone: '9435044556',
        consent: true,
      },
      {
        id: 'pat-4',
        role: 'patient',
        name: 'Meena Devi',
        phone: '9830099001',
        pin: '1234',
        preferred_language: 'hi',
        age: 52,
        sex: 'Female',
        home_district: 'Patna',
        local_doctor_name: 'Dr. R. K. Verma',
        local_doctor_phone: '9431011223',
        asha_name: 'Sunita Kumari',
        asha_phone: '9431044556',
        consent: true,
      },
    ],
    visits: [
      {
        id: 'visit-101',
        token_number: 1,
        doctor_id: 'doc-1',
        doctor_code: 'DR-DEMO1',
        doctor_name: 'Dr. Ananya Sen',
        hospital: 'District Sadar Hospital, Howrah',
        department: 'General Medicine OPD',
        patient_id: 'pat-2',
        patient_name: 'Subir Chatterjee',
        patient_age: 58,
        patient_sex: 'Male',
        patient_district: 'Hooghly',
        patient_language: 'bn',
        language_experimental: false,
        local_doctor_name: 'Dr. Tapas Ghosh',
        asha_name: 'Shila Pal',
        status: VISIT_STATUS.SUMMARY_READY,
        created_at: minsAgo(28),
        updated_at: minsAgo(22),
        intake: {
          raw_text:
            'গত চার দিন ধরে আমার হালকা জ্বর আর শুকনো কাশি হচ্ছে। রাতে শুলে বুকে একটু চাপ লাগে আর সকালে ওষুধ খাওয়ার পর মাথা হালকা ঘোরে।',
          readback_native:
            'আপনার গত চার দিন ধরে হালকা জ্বর ও শুকনো কাশি আছে। রাতে শুলে বুকে কিছুটা চাপ অনুভব করছেন এবং সকালে ওষুধ খাওয়ার পর হালকা মাথা ঘুরছে।',
          confirmed_at: minsAgo(22),
        },
        summary: {
          chief_complaint: 'Low-grade fever and dry cough for 4 days with nocturnal chest heaviness.',
          english_summary:
            '58-year-old male presenting with 4 days of persistent low-grade fever and non-productive cough. Reports mild chest tightness when lying flat at night and transient lightheadedness after morning medication. Currently unsure of exact blood pressure tablet dose taken at home.',
          key_points: [
            'Duration: 4 days of fever and dry cough',
            'Positional nocturnal chest heaviness when supine',
            'Post-medication morning dizziness (possible antihypertensive hypotension)',
          ],
          original_phrases: [
            {
              native: 'গত চার দিন ধরে আমার হালকা জ্বর আর শুকনো কাশি হচ্ছে।',
              gloss: 'Low-grade fever and dry cough for the past 4 days.',
            },
            {
              native: 'রাতে শুলে বুকে একটু চাপ লাগে',
              gloss: 'Mild chest pressure when lying down at night.',
            },
            {
              native: 'সকালে ওষুধ খাওয়ার পর মাথা হালকা ঘোরে।',
              gloss: 'Mild dizziness after taking morning medicine.',
            },
          ],
          flags: [
            {
              id: 'flag-1',
              severity: 'warning',
              label: 'Cardiac / Orthopnea Check',
              detail: 'Patient mentioned chest pressure when lying flat — clarify if accompanied by shortness of breath or sweating.',
              question_english: 'Does the chest tightness come with shortness of breath, jaw pain, or sweating?',
              question_native: 'রাতে বুকে চাপ লাগার সময় কি শ্বাসকষ্ট, ঘাম বা হাতে ব্যথা হয়?',
            },
            {
              id: 'flag-2',
              severity: 'ambiguity',
              label: 'Current Morning Medication Unclear',
              detail: 'Morning tablet causing dizziness was not named. Verify dose and whether taken before food.',
              question_english: 'Which tablet do you take in the morning, and do you take it before or after eating?',
              question_native: 'সকালে আপনি কোন ওষুধ খান, আর সেটা খালি পেটে না ভরা পেটে খান?',
            },
          ],
        },
        plan: null,
        play_count: 0,
        quick_check: null,
        documents: null,
      },
      {
        id: 'visit-102',
        token_number: 2,
        doctor_id: 'doc-1',
        doctor_code: 'DR-DEMO1',
        doctor_name: 'Dr. Ananya Sen',
        hospital: 'District Sadar Hospital, Howrah',
        department: 'General Medicine OPD',
        patient_id: 'pat-3',
        patient_name: 'Pranab Kalita',
        patient_age: 39,
        patient_sex: 'Male',
        patient_district: 'Kamrup',
        patient_language: 'as',
        language_experimental: true,
        local_doctor_name: 'Dr. B. Sarma',
        asha_name: 'Rupa Devi',
        status: VISIT_STATUS.SUMMARY_READY,
        created_at: minsAgo(19),
        updated_at: minsAgo(15),
        intake: {
          raw_text: 'তিনিদিন ধৰি পেটত বিষ আৰু বমি ভাব হৈছে। খোৱাৰ পাছত বুকুত জ্বলা-পোৰা লাগে।',
          readback_native: 'আপোনাৰ তিনিদিন ধৰি পেটৰ বিষ আৰু বমি ভাব আছে। আহাৰ গ্ৰহণৰ পাছত বুকুত জ্বলা-পোৰা অনুভৱ হৈছে।',
          confirmed_at: minsAgo(15),
        },
        summary: {
          chief_complaint: 'Epigastric pain, nausea, and post-prandial burning for 3 days.',
          english_summary:
            '39-year-old male reporting 3 days of upper abdominal pain with nausea and burning chest discomfort after meals. No reported vomiting of blood or black stools, though dietary triggers and painkiller use need confirmation.',
          key_points: [
            '3-day upper abdominal discomfort with nausea',
            'Post-meal retrosternal burning sensation',
            'Language note: Assamese translation requires direct verbal confirmation',
          ],
          original_phrases: [
            {
              native: 'তিনিদিন ধৰি পেটত বিষ আৰু বমি ভাব হৈছে।',
              gloss: 'Stomach pain and nausea for three days.',
            },
            {
              native: 'খোৱাৰ পাছত বুকুত জ্বলা-পোৰা লাগে।',
              gloss: 'Burning sensation in chest after eating.',
            },
          ],
          flags: [
            {
              id: 'flag-3',
              severity: 'ambiguity',
              label: 'NSAID / Painkiller History',
              detail: 'Confirm whether patient took over-the-counter painkillers this week.',
              question_english: 'Have you taken any pain relief tablets over the last week?',
              question_native: 'যোৱা এসপ্তাহত আপুনি কোনো বিষৰ ঔষধ খাইছে নেকি?',
            },
          ],
        },
        plan: null,
        play_count: 0,
        quick_check: null,
        documents: null,
      },
      {
        id: 'visit-103',
        token_number: 3,
        doctor_id: 'doc-1',
        doctor_code: 'DR-DEMO1',
        doctor_name: 'Dr. Ananya Sen',
        hospital: 'District Sadar Hospital, Howrah',
        department: 'General Medicine OPD',
        patient_id: 'pat-4',
        patient_name: 'Meena Devi',
        patient_age: 52,
        patient_sex: 'Female',
        patient_district: 'Patna',
        patient_language: 'hi',
        language_experimental: false,
        local_doctor_name: 'Dr. R. K. Verma',
        asha_name: 'Sunita Kumari',
        status: VISIT_STATUS.PLAN_ACCEPTED,
        created_at: minsAgo(45),
        updated_at: minsAgo(6),
        intake: {
          raw_text: 'दो हफ्ते से सुबह सिर भारी रहता है और पैरों में हल्की सूजन है। शुगर की दवा नियमित नहीं ले पाई।',
          readback_native: 'पिछले दो सप्ताह से सुबह सिर भारी रहता है और पैरों में हल्की सूजन है। शुगर की दवा नियमित रूप से नहीं ली गई है।',
          confirmed_at: minsAgo(38),
        },
        summary: {
          chief_complaint: 'Morning headache, mild pedal edema, and irregular diabetes medication adherence for 2 weeks.',
          english_summary:
            '52-year-old female with known type 2 diabetes reporting 2 weeks of morning occipital heaviness, mild bilateral ankle swelling, and missed metformin doses.',
          key_points: [
            '2 weeks of morning headache and mild pedal edema',
            'Irregular oral hypoglycemic adherence',
            'Needs fasting blood glucose and BP review',
          ],
          original_phrases: [
            {
              native: 'दो हफ्ते से सुबह सिर भारी रहता है और पैरों में हल्की सूजन है।',
              gloss: 'Morning head heaviness and mild swelling in feet for two weeks.',
            },
          ],
          flags: [],
        },
        plan: {
          dictation_text:
            'Metformin 500mg morning and night after meals for 30 days. Amlodipine 5mg morning after breakfast for 30 days. Fasting blood sugar test in 7 days. Return immediately if severe headache, blurred vision, or chest pain occurs.',
          medicines: [
            {
              id: 'm-1',
              name: 'Metformin',
              dose: '500mg',
              timing: 'Morning and Night',
              duration: '30 days',
              instruction: 'After food',
              native_instruction: 'सुबह और रात भोजन के बाद 1 गोली लें',
            },
            {
              id: 'm-2',
              name: 'Amlodipine',
              dose: '5mg',
              timing: 'Morning',
              duration: '30 days',
              instruction: 'After breakfast',
              native_instruction: 'सुबह नाश्ते के बाद 1 गोली लें',
            },
          ],
          tests: [
            {
              id: 't-1',
              name: 'Fasting Blood Sugar (FBS) & BP check',
              when: 'After 7 days (morning empty stomach)',
              native_text: '7 दिन बाद सुबह खाली पेट शुगर और बीपी की जांच कराएं',
            },
          ],
          warnings: [
            {
              id: 'w-1',
              text: 'Return to hospital immediately for severe headache, blurred vision, or chest pain.',
              native_text: 'तेज सिरदर्द, धुंधला दिखना या सीने में दर्द होने पर तुरंत अस्पताल आएं।',
            },
          ],
          follow_up: 'Review at OPD or local PHC after 14 days with sugar report.',
          native_plan_text:
            '1) Metformin 500mg — सुबह और रात खाना खाने के बाद 30 दिनों तक लें।\n2) Amlodipine 5mg — सुबह नाश्ते के बाद 30 दिनों तक लें।\n3) जांच: 7 दिन बाद सुबह खाली पेट शुगर और बीपी की जांच कराएं।\n4) चेतावनी: तेज सिरदर्द, धुंधला दिखना या सीने में दर्द हो तो तुरंत अस्पताल आएं।',
          english_back_translation:
            '1) Take Metformin 500mg in the morning and night after meals for 30 days.\n2) Take Amlodipine 5mg in the morning after breakfast for 30 days.\n3) Test: Get a Fasting Blood Sugar and BP check after 7 days.\n4) Warning: Return to hospital immediately for severe headache, blurred vision, or chest pain.',
          mismatch_detected: false,
          mismatch_reasons: [],
          approved_at: minsAgo(12),
        },
        play_count: 3,
        quick_check: {
          recall_text: 'सुबह और रात खाने के बाद मेटफॉर्मिन 500mg, सुबह नाश्ते के बाद अम्लोडिपिन 5mg, और तेज सिरदर्द या सीने में दर्द होने पर तुरंत अस्पताल आऊंगी।',
          passed: true,
          correct_count: 3,
          wrong_count: 0,
          missing_count: 0,
          total: 3,
          items: [
            {
              id: 'm-1',
              label: 'Metformin (500mg)',
              expected: 'Morning and Night · After food',
              status: 'correct',
              re_explanation_native: 'Metformin 500mg सुबह और रात भोजन के बाद लें।',
              re_explanation_english: 'Take Metformin 500mg morning and night after food.',
            },
            {
              id: 'm-2',
              label: 'Amlodipine (5mg)',
              expected: 'Morning · After breakfast',
              status: 'correct',
              re_explanation_native: 'Amlodipine 5mg सुबह नाश्ते के बाद लें।',
              re_explanation_english: 'Take Amlodipine 5mg morning after breakfast.',
            },
            {
              id: 'warning-sign',
              label: 'Warning signs & when to return',
              expected: 'Return to hospital immediately for severe headache, blurred vision, or chest pain.',
              status: 'correct',
              re_explanation_native: 'तेज सिरदर्द, धुंधला दिखना या सीने में दर्द होने पर तुरंत अस्पताल आएं।',
              re_explanation_english: 'Return to hospital immediately for severe headache, blurred vision, or chest pain.',
            },
          ],
        },
        documents: null,
      },
    ],
  };
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const seed = createInitialState();
      localStorage.setItem(STORAGE_KEY, JSON.stringify(seed));
      return seed;
    }
    return JSON.parse(raw);
  } catch {
    return createInitialState();
  }
}

function saveState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

function makeApiError(status, code, message) {
  const err = new Error(message);
  err.status = status;
  err.code = code;
  return err;
}

function getAuthUserFromToken(state, token) {
  if (!token) return null;
  const parts = String(token).split(':');
  const role = parts[0];
  const id = parts[1];
  if (role === 'doctor') {
    return state.doctors.find((d) => d.id === id) || null;
  }
  if (role === 'patient') {
    return state.patients.find((p) => p.id === id) || null;
  }
  return null;
}

function synthesizeEnglishChiefComplaint(rawText) {
  const lower = String(rawText || '').toLowerCase();
  const symptoms = [];
  if (lower.includes('জ্বর') || lower.includes('बुखार') || lower.includes('fever')) symptoms.push('fever');
  if (lower.includes('কাশি') || lower.includes('खांसी') || lower.includes('cough')) symptoms.push('cough');
  if (lower.includes('শ্বাস') || lower.includes('सांस') || lower.includes('breath')) symptoms.push('mild breathlessness');
  if (lower.includes('বুক') || lower.includes('सीने') || lower.includes('chest')) symptoms.push('chest discomfort');
  if (lower.includes('পেট') || lower.includes('पेट') || lower.includes('stomach')) symptoms.push('abdominal pain');
  if (lower.includes('মাথা') || lower.includes('सिर') || lower.includes('headache') || lower.includes('dizz')) symptoms.push('headache/dizziness');

  const durationMatch =
    lower.match(/(\d+)\s*(day|days|week|weeks)/) ||
    (lower.includes('তিন দিন') || lower.includes('तीन दिन') ? [null, '3', 'days'] : null) ||
    (lower.includes('চার দিন') || lower.includes('चार दिन') ? [null, '4', 'days'] : null) ||
    (lower.includes('দুই দিন') || lower.includes('दो दिन') ? [null, '2', 'days'] : null);

  if (symptoms.length > 0) {
    const joined =
      symptoms.length === 1
        ? symptoms[0]
        : `${symptoms.slice(0, -1).join(', ')} and ${symptoms[symptoms.length - 1]}`;
    const capitalized = joined.charAt(0).toUpperCase() + joined.slice(1);
    const durationPhrase = durationMatch ? ` for ${durationMatch[1]} ${durationMatch[2]}` : '';
    const nocturnalPhrase =
      lower.includes('রাত') || lower.includes('रात') || lower.includes('night')
        ? ', worse at night'
        : '';
    return `${capitalized}${durationPhrase}${nocturnalPhrase}.`;
  }
  return String(rawText || '').slice(0, 120);
}

function buildIntakeDraft(rawText, langCode) {
  const trimmed = String(rawText || '').trim();
  const isHindi = langCode === 'hi';
  const isEnglish = langCode === 'en';
  const chiefComplaint = synthesizeEnglishChiefComplaint(trimmed);

  const readbackNative = isEnglish
    ? `You described: ${trimmed}. Please confirm if this accurately reflects how you feel so we can share a clear summary with your doctor.`
    : isHindi
      ? `आपने बताया है: "${trimmed}"। कृपया सुनकर पुष्टि करें कि क्या यह सही है, ताकि हम डॉक्टर को स्पष्ट सारांश भेज सकें।`
      : `আপনি জানিয়েছেন: "${trimmed}"। অনুগ্রহ করে শুনে নিশ্চিত করুন এটি ঠিক আছে কিনা, যাতে আমরা ডাক্তারকে স্পষ্ট সারাংশ পাঠাতে পারি।`;

  const englishSummary = `Patient reports: ${chiefComplaint} Original intake recorded in ${getLanguageMeta(langCode).englishName}. Clarify exact symptom progression, current home medications, and any respiratory or systemic red-flag signs during consultation.`;

  const flags = [
    {
      id: `flag-${Date.now()}-1`,
      severity: 'ambiguity',
      label: 'Onset & Severity Progression',
      detail: 'Confirm exact day of onset and whether symptoms are worsening at night.',
      question_english: 'Exactly how many days ago did this start, and is it getting worse at night?',
      question_native: isHindi
        ? 'यह तकलीफ ठीक कितने दिन पहले शुरू हुई थी, और क्या रात में बढ़ जाती है?'
        : isEnglish
          ? 'Exactly how many days ago did this start, and is it getting worse at night?'
          : 'এই সমস্যা ঠিক কত দিন আগে শুরু হয়েছে, আর রাতে কি বেড়ে যায়?',
    },
    {
      id: `flag-${Date.now()}-2`,
      severity: 'warning',
      label: 'Red-Flag Screening',
      detail: 'Check for high persistent fever, breathing difficulty, or inability to keep fluids down.',
      question_english: 'Have you had difficulty breathing, fainting, or trouble drinking water?',
      question_native: isHindi
        ? 'क्या आपको सांस लेने में दिक्कत, चक्कर आना या पानी पीने में परेशानी हो रही है?'
        : isEnglish
          ? 'Have you had difficulty breathing, fainting, or trouble drinking water?'
          : 'আপনার কি শ্বাসকষ্ট, মাথা ঘোরা বা জল খেতে কোনো অসুবিধা হচ্ছে?',
    },
  ];

  return {
    intake: {
      raw_text: trimmed,
      readback_native: readbackNative,
      confirmed_at: null,
    },
    summary: {
      chief_complaint: chiefComplaint,
      english_summary: englishSummary,
      key_points: [
        chiefComplaint,
        `Reported in ${getLanguageMeta(langCode).englishName}`,
        'Verify duration, current home medicines, and red-flag signs',
      ],
      original_phrases: [
        {
          native: trimmed,
          gloss: chiefComplaint,
        },
      ],
      flags,
    },
  };
}

function renderPlanTranslations(medicines, tests, warnings, followUp, langCode, forceMismatch = false) {
  const isHindi = langCode === 'hi';
  const isEnglish = langCode === 'en';

  const nativeLines = [];
  const backLines = [];

  medicines.forEach((m, idx) => {
    const slotTextNative = isHindi
      ? m.timing
          .replace(/morning/gi, 'सुबह')
          .replace(/afternoon/gi, 'दोपहर')
          .replace(/night/gi, 'रात')
          .replace(/and/gi, 'और')
      : isEnglish
        ? m.timing
        : m.timing
            .replace(/morning/gi, 'সকাল')
            .replace(/afternoon/gi, 'দুপুর')
            .replace(/night/gi, 'রাত')
            .replace(/and/gi, 'ও');

    const instNative = isHindi
      ? m.instruction.replace(/after food/gi, 'खाने के बाद').replace(/before food/gi, 'खाली पेट')
      : isEnglish
        ? m.instruction
        : m.instruction.replace(/after food/gi, 'খাওয়ার পর').replace(/before food/gi, 'খালি পেটে');

    const shownDose = forceMismatch && idx === 0 ? '250mg' : m.dose;

    nativeLines.push(
      isHindi
        ? `${idx + 1}) ${m.name} (${shownDose}) — ${slotTextNative}, ${instNative} (${m.duration})`
        : isEnglish
          ? `${idx + 1}) ${m.name} (${shownDose}) — ${m.timing}, ${m.instruction} for ${m.duration}`
          : `${idx + 1}) ${m.name} (${shownDose}) — ${slotTextNative}, ${instNative} (${m.duration})`
    );

    backLines.push(
      `${idx + 1}) Take ${m.name} ${shownDose} in the ${m.timing.toLowerCase()} (${m.instruction}) for ${m.duration}.`
    );
  });

  if (tests.length > 0) {
    tests.forEach((t) => {
      nativeLines.push(
        isHindi ? `जांच: ${t.name} — ${t.when}` : isEnglish ? `Test: ${t.name} — ${t.when}` : `পরীক্ষা: ${t.name} — ${t.when}`
      );
      backLines.push(`Test: ${t.name} (${t.when}).`);
    });
  }

  if (warnings.length > 0) {
    warnings.forEach((w) => {
      nativeLines.push(
        isHindi
          ? `चेतावनी: ${w.native_text || w.text}`
          : isEnglish
            ? `Warning: ${w.text}`
            : `সতর্কতা: ${w.native_text || w.text}`
      );
      backLines.push(`Warning: ${w.text}`);
    });
  }

  if (followUp) {
    nativeLines.push(
      isHindi ? `अगली जांच: ${followUp}` : isEnglish ? `Follow-up: ${followUp}` : `পরবর্তী ভিজিট: ${followUp}`
    );
    backLines.push(`Follow-up: ${followUp}`);
  }

  return {
    native_plan_text: nativeLines.join('\n'),
    english_back_translation: backLines.join('\n'),
  };
}

function extractDoseNear(text, keywordRegex) {
  const match = text.match(new RegExp(`(?:${keywordRegex})\\s+(\\d+\\s*(?:mg|ml|mcg|g))`, 'i'));
  return match ? match[1].replace(/\s+/g, '') : null;
}

function parseDoctorDictationToPlan(dictationText, langCode) {
  const text = String(dictationText || '').trim();
  const lower = text.toLowerCase();
  const isHindi = langCode === 'hi';
  const isEnglish = langCode === 'en';

  const forceMismatch = lower.includes('mismatch');
  const medicines = [];

  if (lower.includes('paracetamol') || lower.includes('dolo') || lower.includes('fever')) {
    const paraDose = extractDoseNear(text, 'paracetamol|dolo') || '500mg';
    medicines.push({
      id: `m-${Date.now()}-1`,
      name: 'Paracetamol',
      dose: paraDose,
      timing: lower.includes('afternoon') ? 'Morning, Afternoon and Night' : 'Morning and Night',
      duration: '3 days',
      instruction: 'After food',
      native_instruction: isHindi
        ? 'सुबह और रात खाना खाने के बाद 1 गोली लें'
        : isEnglish
          ? 'Take 1 tablet morning and night after food'
          : 'সকালে ও রাতে খাওয়ার পর ১টি ট্যাবলেট খাবেন',
    });
  }

  if (lower.includes('azithromycin') || lower.includes('amoxicillin') || lower.includes('antibiotic')) {
    const abxDose = extractDoseNear(text, 'azithromycin|amoxicillin|antibiotic') || 'unclear';
    medicines.push({
      id: `m-${Date.now()}-2`,
      name: lower.includes('amoxicillin') ? 'Amoxicillin' : 'Azithromycin',
      dose: abxDose,
      timing: lower.includes('morning') ? 'Morning' : 'Night',
      duration: '5 days',
      instruction: 'After food',
      native_instruction: isHindi
        ? 'दिन में एक बार खाना खाने के बाद लें'
        : isEnglish
          ? 'Take once daily after food'
          : 'দিনে একবার খাওয়ার পর খাবেন',
    });
  }

  if (lower.includes('pantoprazole') || lower.includes('omeprazole') || lower.includes('acidity') || lower.includes('gastric')) {
    const ppiDose = extractDoseNear(text, 'pantoprazole|omeprazole') || '40mg';
    medicines.push({
      id: `m-${Date.now()}-3`,
      name: 'Pantoprazole',
      dose: ppiDose,
      timing: 'Morning',
      duration: '14 days',
      instruction: 'Before food',
      native_instruction: isHindi
        ? 'सुबह खाली पेट नाश्ते से 30 मिनट पहले लें'
        : isEnglish
          ? 'Take in the morning 30 minutes before breakfast'
          : 'সকালে খালি পেটে নাশতার ৩০ মিনিট আগে খাবেন',
    });
  }

  if (medicines.length === 0) {
    medicines.push(
      {
        id: `m-${Date.now()}-1`,
        name: 'Paracetamol',
        dose: '500mg',
        timing: 'Morning and Night',
        duration: '5 days',
        instruction: 'After food',
        native_instruction: isHindi
          ? 'सुबह और रात खाना खाने के बाद 1 गोली लें'
          : isEnglish
            ? 'Take 1 tablet morning and night after food'
            : 'সকালে ও রাতে খাওয়ার পর ১টি ট্যাবলেট খাবেন',
      },
      {
        id: `m-${Date.now()}-2`,
        name: 'Oral Rehydration / Supportive Syrup',
        dose: lower.includes('unclear') ? 'unclear' : '10ml',
        timing: 'Afternoon',
        duration: '5 days',
        instruction: 'After lunch',
        native_instruction: isHindi
          ? 'दोपहर के खाने के बाद 10ml लें'
          : isEnglish
            ? 'Take 10ml in the afternoon after lunch'
            : 'দুপুরে খাওয়ার পর ১০ মি.লি. খাবেন',
      }
    );
  }

  const tests = [
    {
      id: `t-${Date.now()}-1`,
      name: lower.includes('x-ray') ? 'Chest X-Ray & CBC' : 'Complete Blood Count (CBC)',
      when: lower.includes('tomorrow') ? 'Tomorrow morning' : 'Within 2 days',
      native_text: isHindi
        ? '2 दिनों के भीतर ब्लड टेस्ट (CBC) करवाएं'
        : isEnglish
          ? 'Complete blood count test within 2 days'
          : '২ দিনের মধ্যে রক্ত পরীক্ষা (CBC) করান',
    },
  ];

  const warnings = [
    {
      id: `w-${Date.now()}-1`,
      text: 'Return to hospital immediately if fever crosses 102°F, breathing becomes difficult, or chest pain worsens.',
      native_text: isHindi
        ? 'तेज बुखार (102°F से अधिक), सांस लेने में कठिनाई या सीने में दर्द बढ़ने पर तुरंत अस्पताल आएं।'
        : isEnglish
          ? 'Return to hospital immediately if fever crosses 102°F, breathing becomes difficult, or chest pain worsens.'
          : 'জ্বর ১০২°F-এর বেশি হলে, শ্বাসকষ্ট হলে বা বুকে ব্যথা বাড়লে দ্রুত হাসপাতালে আসুন।',
    },
  ];

  const followUp = 'Follow up after 5 days with test report.';
  const translated = renderPlanTranslations(medicines, tests, warnings, followUp, langCode, forceMismatch);

  return {
    dictation_text: text,
    medicines,
    tests,
    warnings,
    follow_up: followUp,
    ...translated,
    mismatch_detected: forceMismatch,
    mismatch_reasons: forceMismatch
      ? ['Dose mismatch detected between table (500mg) and native translation (250mg). Regenerate translation before approving.']
      : [],
    approved_at: null,
  };
}

function buildDocumentsForVisit(visit) {
  const langCode = visit.patient_language || 'bn';
  const isHindi = langCode === 'hi';
  const isEnglish = langCode === 'en';
  const dateStr = new Date().toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

  const medSummaryEn = (visit.plan?.medicines || [])
    .map((m) => `• ${m.name} ${m.dose} — ${m.timing} (${m.instruction}) for ${m.duration}`)
    .join('\n');

  const testSummaryEn = (visit.plan?.tests || []).map((t) => `• ${t.name} (${t.when})`).join('\n');
  const warningEn = (visit.plan?.warnings || []).map((w) => `• ${w.text}`).join('\n');

  const localDoctorLetter = {
    title: 'Local Doctor Referral & Continuity Letter',
    language: 'en',
    date: dateStr,
    recipient: visit.local_doctor_name || 'Local Primary Care Physician',
    sender: `${visit.doctor_name}, ${visit.department}, ${visit.hospital}`,
    patient_line: `${visit.patient_name} (${visit.patient_age}y / ${visit.patient_sex}, ${visit.patient_district}) · Token #${String(visit.token_number).padStart(2, '0')}`,
    summary: visit.summary?.english_summary || visit.intake?.raw_text || 'OPD evaluation completed.',
    medicines_text: medSummaryEn,
    tests_text: testSummaryEn || 'No urgent investigations ordered.',
    warnings_text: warningEn,
    follow_up: visit.plan?.follow_up || 'Review at PHC in 5–7 days.',
  };

  const ashaWorkerReport = {
    title: isHindi ? 'आशा (ASHA) कार्यकर्ता फॉलो-अप रिपोर्ट' : isEnglish ? 'ASHA Worker Follow-Up Report' : 'আশা (ASHA) কর্মী ফলো-আপ রিপোর্ট',
    language: langCode,
    date: dateStr,
    asha_name: visit.asha_name || (isHindi ? 'स्थानीय आशा कार्यकर्ता' : isEnglish ? 'Assigned ASHA Worker' : 'স্থানীয় আশা কর্মী'),
    patient_name: visit.patient_name,
    home_district: visit.patient_district,
    checklist: isHindi
      ? [
          `दवा की नियमितता जांचें: ${(visit.plan?.medicines || []).map((m) => `${m.name} (${m.dose})`).join(', ')}`,
          `जांच सहायता: ${(visit.plan?.tests || []).map((t) => t.name).join(', ') || 'कोई जांच नहीं'}`,
          `चेतावनी संकेत दिखने पर तुरंत नजदीकी स्वास्थ्य केंद्र भेजें: ${(visit.plan?.warnings || [])[0]?.native_text || ''}`,
          `फॉलो-अप याद दिलाएं: ${visit.plan?.follow_up || '5 दिन बाद जांच'}`,
        ]
      : isEnglish
        ? [
            `Verify daily medicine adherence: ${(visit.plan?.medicines || []).map((m) => `${m.name} (${m.dose})`).join(', ')}`,
            `Assist with tests: ${(visit.plan?.tests || []).map((t) => t.name).join(', ') || 'None'}`,
            `Refer immediately if warning signs appear: ${(visit.plan?.warnings || [])[0]?.text || ''}`,
            `Remind follow-up visit: ${visit.plan?.follow_up || '5 days'}`,
          ]
        : [
            `প্রতিদিন ওষুধ খাওয়া নিশ্চিত করুন: ${(visit.plan?.medicines || []).map((m) => `${m.name} (${m.dose})`).join(', ')}`,
            `পরীক্ষা করাতে সাহায্য করুন: ${(visit.plan?.tests || []).map((t) => t.name).join(', ') || 'কোনো পরীক্ষা নেই'}`,
            `সতর্কতা চিহ্ন দেখলে দ্রুত স্বাস্থ্যকেন্দ্রে পাঠান: ${(visit.plan?.warnings || [])[0]?.native_text || ''}`,
            `পরবর্তী ভিজিট মনে করিয়ে দিন: ${visit.plan?.follow_up || '৫ দিন পর'}`,
          ],
  };

  const patientSchedule = {
    title: isHindi ? 'रोगी की दैनिक दवा समय-सारणी' : isEnglish ? 'Patient Daily Medicine Schedule' : 'রোগীর দৈনিক ওষুধের সময়সূচি',
    language: langCode,
    date: dateStr,
    patient_name: visit.patient_name,
    doctor_name: visit.doctor_name,
    hospital: visit.hospital,
    medicines: visit.plan?.medicines || [],
    warnings: visit.plan?.warnings || [],
    follow_up: visit.plan?.follow_up || '',
    native_summary: visit.plan?.native_plan_text || '',
  };

  return {
    generated_at: new Date().toISOString(),
    local_doctor_letter: localDoctorLetter,
    asha_worker_report: ashaWorkerReport,
    patient_daily_schedule: patientSchedule,
  };
}

/**
 * Handles all GharTak API endpoints locally when the external FastAPI server is not running.
 */
export async function handleLocalApiRequest(method, path, body, token) {
  const state = loadState();
  const cleanPath = path.split('?')[0];

  // GET /api/languages
  if (method === 'GET' && cleanPath === '/api/languages') {
    return { languages: SUPPORTED_LANGUAGES };
  }

  // POST /api/auth/login
  if (method === 'POST' && cleanPath === '/api/auth/login') {
    const role = body?.role;
    if (role === 'doctor') {
      const email = String(body?.email || '').trim().toLowerCase();
      const password = String(body?.password || '');
      const doc = state.doctors.find((d) => d.email.toLowerCase() === email && d.password === password);
      if (!doc) {
        throw makeApiError(401, 'UNAUTHORIZED', 'Incorrect doctor email or password.');
      }
      const { password: _, ...safeUser } = doc;
      return { token: `doctor:${doc.id}`, role: 'doctor', user: safeUser };
    } else {
      const phone = String(body?.phone || '').replace(/\D/g, '');
      const pin = String(body?.pin || '').trim();
      const pat = state.patients.find((p) => p.phone.replace(/\D/g, '') === phone && p.pin === pin);
      if (!pat) {
        throw makeApiError(401, 'UNAUTHORIZED', 'Incorrect phone number or PIN.');
      }
      const { pin: _, ...safeUser } = pat;
      return { token: `patient:${pat.id}`, role: 'patient', user: safeUser };
    }
  }

  // POST /api/auth/register/patient
  if (method === 'POST' && cleanPath === '/api/auth/register/patient') {
    const phone = String(body?.phone || '').replace(/\D/g, '');
    const existing = state.patients.find((p) => p.phone.replace(/\D/g, '') === phone);
    if (existing) {
      throw makeApiError(409, 'DUPLICATE_ACCOUNT', 'A patient account with this phone number already exists.');
    }
    const newPatient = {
      id: `pat-${Date.now()}`,
      role: 'patient',
      name: String(body.name || '').trim(),
      phone,
      pin: String(body.pin || '').trim(),
      preferred_language: body.preferred_language || 'bn',
      age: Number(body.age) || 30,
      sex: body.sex || 'Other',
      home_district: String(body.home_district || '').trim(),
      local_doctor_name: String(body.local_doctor_name || '').trim(),
      local_doctor_phone: String(body.local_doctor_phone || '').trim(),
      asha_name: String(body.asha_name || '').trim(),
      asha_phone: String(body.asha_phone || '').trim(),
      consent: Boolean(body.consent),
    };
    state.patients.push(newPatient);
    saveState(state);
    const { pin: _, ...safeUser } = newPatient;
    return { token: `patient:${newPatient.id}`, role: 'patient', user: safeUser };
  }

  // POST /api/auth/register/doctor
  if (method === 'POST' && cleanPath === '/api/auth/register/doctor') {
    const email = String(body?.email || '').trim().toLowerCase();
    const existing = state.doctors.find((d) => d.email.toLowerCase() === email);
    if (existing) {
      throw makeApiError(409, 'DUPLICATE_ACCOUNT', 'A doctor account with this email already exists.');
    }
    const codeSuffix = String(Math.floor(1000 + Math.random() * 9000));
    const doctorCode = `DR-${String(body.name || 'DOC')
      .replace(/[^a-zA-Z]/g, '')
      .slice(0, 3)
      .toUpperCase() || 'OPD'}${codeSuffix.slice(0, 2)}`;
    const newDoctor = {
      id: `doc-${Date.now()}`,
      role: 'doctor',
      name: String(body.name || '').trim(),
      email,
      password: String(body.password || ''),
      hospital: String(body.hospital || '').trim(),
      department: String(body.department || '').trim(),
      languages_spoken: Array.isArray(body.languages_spoken) ? body.languages_spoken : ['en'],
      doctor_code: doctorCode,
    };
    state.doctors.push(newDoctor);
    saveState(state);
    const { password: _, ...safeUser } = newDoctor;
    return { token: `doctor:${newDoctor.id}`, role: 'doctor', user: safeUser, doctor_code: doctorCode };
  }

  // Protected endpoints
  const currentUser = getAuthUserFromToken(state, token);
  if (!currentUser) {
    throw makeApiError(401, 'UNAUTHORIZED', 'Please sign in to continue.');
  }

  // GET /api/me
  if (method === 'GET' && cleanPath === '/api/me') {
    const { password: _, pin: __, ...safeUser } = currentUser;
    return { user: safeUser, role: currentUser.role };
  }

  // GET /api/patient/visits
  if (method === 'GET' && cleanPath === '/api/patient/visits') {
    const visits = state.visits
      .filter((v) => v.patient_id === currentUser.id)
      .sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
    return { visits };
  }

  // POST /api/visits
  if (method === 'POST' && cleanPath === '/api/visits') {
    const codeInput = String(body?.doctor_code || '').trim().toUpperCase();
    const doctor = state.doctors.find((d) => d.doctor_code.toUpperCase() === codeInput);
    if (!doctor) {
      throw makeApiError(404, 'DOCTOR_CODE_NOT_FOUND', `No doctor found with OPD code "${codeInput}".`);
    }
    const existingTokens = state.visits
      .filter((v) => v.doctor_id === doctor.id)
      .map((v) => Number(v.token_number) || 0);
    const nextToken = body?.token_number ? Number(body.token_number) : Math.max(0, ...existingTokens) + 1;
    const langMeta = getLanguageMeta(currentUser.preferred_language || 'bn');

    const newVisit = {
      id: `visit-${Date.now()}`,
      token_number: nextToken,
      doctor_id: doctor.id,
      doctor_code: doctor.doctor_code,
      doctor_name: doctor.name,
      hospital: doctor.hospital,
      department: doctor.department,
      patient_id: currentUser.id,
      patient_name: currentUser.name,
      patient_age: currentUser.age,
      patient_sex: currentUser.sex,
      patient_district: currentUser.home_district,
      patient_language: currentUser.preferred_language || 'bn',
      language_experimental: Boolean(langMeta.experimental),
      local_doctor_name: currentUser.local_doctor_name || '',
      asha_name: currentUser.asha_name || '',
      status: VISIT_STATUS.CREATED,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      intake: null,
      summary: null,
      plan: null,
      play_count: 0,
      quick_check: null,
      documents: null,
    };
    state.visits.push(newVisit);
    saveState(state);
    return { visit: newVisit };
  }

  // GET /api/doctor/queue
  if (method === 'GET' && cleanPath === '/api/doctor/queue') {
    const queue = sortQueueByToken(state.visits.filter((v) => v.doctor_id === currentUser.id));
    return {
      doctor_code: currentUser.doctor_code,
      queue,
    };
  }

  // Visit-scoped routes: /api/visits/:id/...
  const visitMatch = cleanPath.match(/^\/api\/visits\/([^/]+)(?:\/(.*))?$/);
  if (visitMatch) {
    const visitId = visitMatch[1];
    const subPath = visitMatch[2] || '';
    const visit = state.visits.find((v) => v.id === visitId);
    if (!visit) {
      throw makeApiError(404, 'VISIT_NOT_FOUND', 'Visit record could not be found.');
    }

    // GET /api/visits/:id
    if (method === 'GET' && subPath === '') {
      // Safety rule: never return unapproved plan payload to patient role
      if (currentUser.role === 'patient' && visit.plan && !visit.plan.approved_at) {
        return { visit: { ...visit, plan: null } };
      }
      return { visit };
    }

    // POST /api/visits/:id/intake
    if (method === 'POST' && subPath === 'intake') {
      const rawText = String(body?.raw_text || '').trim();
      if (!rawText) {
        throw makeApiError(422, 'VALIDATION_ERROR', 'Please speak or enter your symptoms first.');
      }
      const draft = buildIntakeDraft(rawText, visit.patient_language || 'bn');
      visit.intake = draft.intake;
      visit.summary = draft.summary;
      visit.status = VISIT_STATUS.INTAKE_DRAFT;
      visit.updated_at = new Date().toISOString();
      saveState(state);
      return { visit };
    }

    // POST /api/visits/:id/confirm-story
    if (method === 'POST' && subPath === 'confirm-story') {
      if (!visit.intake) {
        throw makeApiError(409, 'INVALID_STATUS', 'Please share your problem before confirming.');
      }
      visit.intake.confirmed_at = new Date().toISOString();
      visit.status = VISIT_STATUS.SUMMARY_READY;
      visit.updated_at = new Date().toISOString();
      saveState(state);
      return { visit };
    }

    // POST /api/visits/:id/plan/dictation
    if (method === 'POST' && subPath === 'plan/dictation') {
      const dictationText = String(body?.dictation_text || '').trim();
      if (!dictationText) {
        throw makeApiError(422, 'VALIDATION_ERROR', 'Please dictate or type the clinical plan in English first.');
      }
      visit.plan = parseDoctorDictationToPlan(dictationText, visit.patient_language || 'bn');
      visit.status = VISIT_STATUS.PLAN_DRAFT;
      visit.updated_at = new Date().toISOString();
      saveState(state);
      return { visit };
    }

    // PATCH /api/visits/:id/plan
    if (method === 'PATCH' && subPath === 'plan') {
      if (!visit.plan) {
        visit.plan = {
          dictation_text: '',
          medicines: [],
          tests: [],
          warnings: [],
          follow_up: '',
          native_plan_text: '',
          english_back_translation: '',
          mismatch_detected: false,
          mismatch_reasons: [],
          approved_at: null,
        };
      }
      const medicines = Array.isArray(body?.medicines) ? body.medicines : visit.plan.medicines;
      const tests = Array.isArray(body?.tests) ? body.tests : visit.plan.tests;
      const warnings = Array.isArray(body?.warnings) ? body.warnings : visit.plan.warnings;
      const followUp = body?.follow_up !== undefined ? body.follow_up : visit.plan.follow_up;

      visit.plan.medicines = medicines;
      visit.plan.tests = tests;
      visit.plan.warnings = warnings;
      visit.plan.follow_up = followUp;

      if (body?.regenerate_translation !== false) {
        const translated = renderPlanTranslations(
          medicines,
          tests,
          warnings,
          followUp,
          visit.patient_language || 'bn',
          false
        );
        visit.plan.native_plan_text = translated.native_plan_text;
        visit.plan.english_back_translation = translated.english_back_translation;
        visit.plan.mismatch_detected = false;
        visit.plan.mismatch_reasons = [];
      } else {
        const check = detectPlanMismatch(visit.plan);
        visit.plan.mismatch_detected = check.hasMismatch;
        visit.plan.mismatch_reasons = check.reasons;
      }

      visit.status = VISIT_STATUS.PLAN_DRAFT;
      visit.plan.approved_at = null;
      visit.updated_at = new Date().toISOString();
      saveState(state);
      return { visit };
    }

    // POST /api/visits/:id/plan/approve
    if (method === 'POST' && subPath === 'plan/approve') {
      if (!visit.plan) {
        throw makeApiError(409, 'INVALID_STATUS', 'Create a care plan draft before approving.');
      }
      const mismatch = detectPlanMismatch(visit.plan);
      if (mismatch.hasMismatch) {
        visit.plan.mismatch_detected = true;
        visit.plan.mismatch_reasons = mismatch.reasons;
        saveState(state);
        throw makeApiError(422, 'PLAN_MISMATCH', mismatch.reasons[0]);
      }
      visit.plan.approved_at = new Date().toISOString();
      visit.status = VISIT_STATUS.PLAN_APPROVED;
      visit.updated_at = new Date().toISOString();
      saveState(state);
      return { visit };
    }

    // POST /api/visits/:id/played
    if (method === 'POST' && subPath === 'played') {
      visit.play_count = (visit.play_count || 0) + 1;
      visit.updated_at = new Date().toISOString();
      saveState(state);
      return { play_count: visit.play_count, visit };
    }

    // POST /api/visits/:id/quick-check
    if (method === 'POST' && subPath === 'quick-check') {
      if (!visit.plan || !visit.plan.approved_at) {
        throw makeApiError(409, 'INVALID_STATUS', 'The care plan must be approved before quick check.');
      }
      const recallText = String(body?.recall_text || '').trim();
      if (!recallText) {
        throw makeApiError(422, 'VALIDATION_ERROR', 'Please repeat your plan in the box before checking.');
      }
      const evaluation = evaluateQuickCheckRecall(recallText, visit.plan, visit.patient_language || 'bn');
      visit.quick_check = {
        recall_text: recallText,
        checked_at: new Date().toISOString(),
        ...evaluation,
      };
      visit.updated_at = new Date().toISOString();
      saveState(state);
      return { quick_check: visit.quick_check, visit };
    }

    // POST /api/visits/:id/accept
    if (method === 'POST' && subPath === 'accept') {
      if (!visit.plan || !visit.plan.approved_at) {
        throw makeApiError(409, 'INVALID_STATUS', 'Plan is not approved yet.');
      }
      visit.status = VISIT_STATUS.PLAN_ACCEPTED;
      visit.accepted_at = new Date().toISOString();
      visit.updated_at = new Date().toISOString();
      saveState(state);
      return { visit };
    }

    // POST /api/visits/:id/documents
    if (method === 'POST' && subPath === 'documents') {
      if (!visit.plan || !visit.plan.approved_at) {
        throw makeApiError(409, 'INVALID_STATUS', 'Documents can only be generated after the plan is approved.');
      }
      visit.documents = buildDocumentsForVisit(visit);
      visit.updated_at = new Date().toISOString();
      saveState(state);
      return { documents: visit.documents, visit };
    }

    // POST /api/visits/:id/complete
    if (method === 'POST' && subPath === 'complete') {
      if (!visit.plan || !visit.plan.approved_at) {
        throw makeApiError(409, 'INVALID_STATUS', 'Approve the care plan before marking the visit complete.');
      }
      visit.status = VISIT_STATUS.COMPLETED;
      visit.completed_at = new Date().toISOString();
      visit.updated_at = new Date().toISOString();
      saveState(state);
      return { visit };
    }
  }

  throw makeApiError(404, 'NOT_FOUND', `Unknown endpoint: ${method} ${cleanPath}`);
}
