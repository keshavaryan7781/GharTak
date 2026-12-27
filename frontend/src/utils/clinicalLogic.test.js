import test from 'node:test';
import assert from 'node:assert/strict';
import {
  VISIT_STATUS,
  canPatientViewPlan,
  mapApiError,
  resolveSpeechLocale,
  speechLocaleForText,
  splitForSpeech,
  findUnclearPlanFields,
  detectPlanMismatch,
  quotedPhraseIndices,
  groupMedicinesByTimeOfDay,
  evaluateQuickCheckRecall,
  sortQueueByToken,
  validateRegistration,
} from './clinicalLogic.js';

test('a refused AI key says why instead of "something went wrong"', () => {
  const mapped = mapApiError({ status: 403, code: 'AI_KEY_INVALID', message: 'Google did not accept this Gemini key.' });
  assert.equal(mapped.title, 'Choose how to use the AI');
  assert.equal(mapped.message, 'Google did not accept this Gemini key.');
});

test('canPatientViewPlan strictly blocks unapproved plans', () => {
  assert.equal(canPatientViewPlan(null), false);
  assert.equal(
    canPatientViewPlan({ status: VISIT_STATUS.PLAN_DRAFT, plan: { approved_at: null } }),
    false
  );
  assert.equal(
    canPatientViewPlan({ status: VISIT_STATUS.PLAN_APPROVED, plan: { approved_at: null } }),
    false
  );
  assert.equal(
    canPatientViewPlan({
      status: VISIT_STATUS.PLAN_APPROVED,
      plan: { approved_at: '2026-11-30T10:00:00Z' },
    }),
    true
  );
  assert.equal(
    canPatientViewPlan({
      status: VISIT_STATUS.COMPLETED,
      plan: { approved_at: '2026-11-30T10:00:00Z' },
    }),
    true
  );
});

test('mapApiError maps all required backend error codes', () => {
  const notFound = mapApiError({ status: 404, code: 'DOCTOR_CODE_NOT_FOUND' });
  assert.equal(notFound.code, 'DOCTOR_CODE_NOT_FOUND');
  assert.equal(notFound.blocksApproval, false);

  const invalidStatus = mapApiError({ status: 409, code: 'INVALID_STATUS' });
  assert.equal(invalidStatus.code, 'INVALID_STATUS');
  assert.equal(invalidStatus.severity, 'warning');

  const mismatch = mapApiError({ status: 422, code: 'PLAN_MISMATCH' });
  assert.equal(mismatch.code, 'PLAN_MISMATCH');
  assert.equal(mismatch.blocksApproval, true);
  assert.equal(mismatch.severity, 'blocker');

  const aiInvalid = mapApiError({ status: 502, code: 'AI_OUTPUT_INVALID' });
  assert.equal(aiInvalid.retryable, true);

  const aiTimeout = mapApiError({ status: 504, code: 'AI_TIMEOUT' });
  assert.equal(aiTimeout.retryable, true);
});

test('resolveSpeechLocale resolves Bengali, Hindi, and English locales', () => {
  assert.equal(resolveSpeechLocale('bn'), 'bn-IN');
  assert.equal(resolveSpeechLocale('hi-IN'), 'hi-IN');
  assert.equal(resolveSpeechLocale('en'), 'en-IN');
  assert.equal(resolveSpeechLocale(''), 'bn-IN');
});

test('findUnclearPlanFields flags unclear doses and timings', () => {
  const issues = findUnclearPlanFields({
    medicines: [
      { name: 'Paracetamol', dose: '500mg', timing: 'Morning, Night', duration: '3 days', instruction: 'After food' },
      { name: 'Amoxicillin', dose: 'unclear', timing: 'Morning', duration: '5 days', instruction: 'After food' },
    ],
    tests: [{ name: 'CBC', when: 'unclear' }],
    warnings: [{ text: 'Return if fever persists' }],
  });
  assert.equal(issues.length, 2);
  assert.equal(issues[0].field, 'dose');
  assert.equal(issues[1].field, 'when');
});

test('detectPlanMismatch detects dose divergence between table and back-translation', () => {
  const mismatch = detectPlanMismatch({
    medicines: [{ name: 'Metformin', dose: '500mg', timing: 'Morning and Night' }],
    english_back_translation: 'Take Metformin 850mg in the morning only.',
  });
  assert.equal(mismatch.hasMismatch, true);
  assert.ok(mismatch.reasons.length >= 2);

  const clean = detectPlanMismatch({
    medicines: [{ name: 'Metformin', dose: '500mg', timing: 'Morning and Night' }],
    english_back_translation: 'Take Metformin 500mg in the morning and night after meals.',
  });
  assert.equal(clean.hasMismatch, false);
});

test('groupMedicinesByTimeOfDay places medicines in correct Morning/Afternoon/Night slots', () => {
  const grouped = groupMedicinesByTimeOfDay([
    { id: '1', name: 'Med A', timing: 'Morning and Night' },
    { id: '2', name: 'Med B', timing: 'Afternoon' },
  ]);
  assert.equal(grouped.morning.length, 1);
  assert.equal(grouped.afternoon.length, 1);
  assert.equal(grouped.night.length, 1);
});

test('evaluateQuickCheckRecall scores correct, wrong, and missing items accurately', () => {
  const plan = {
    medicines: [
      { id: 'm1', name: 'Paracetamol', dose: '1 tablet', timing: 'Morning and Night', instruction: 'After food' },
    ],
    warnings: [{ text: 'Return to hospital if fever stays high' }],
  };

  const passResult = evaluateQuickCheckRecall(
    'I will take Paracetamol morning and night after food, and come to hospital if fever stays high.',
    plan,
    'en'
  );
  assert.equal(passResult.passed, true);
  assert.equal(passResult.correct_count, 2);

  const wrongResult = evaluateQuickCheckRecall('I will take 2 tablets of Paracetamol on empty stomach', plan, 'en');
  assert.equal(wrongResult.passed, false);
  assert.equal(wrongResult.wrong_count, 1);
  assert.equal(wrongResult.missing_count, 1);
});

test('sortQueueByToken orders patients numerically by token', () => {
  const sorted = sortQueueByToken([
    { id: 'v3', token_number: 12 },
    { id: 'v1', token_number: 2 },
    { id: 'v2', token_number: 5 },
  ]);
  assert.deepEqual(
    sorted.map((v) => v.token_number),
    [2, 5, 12]
  );
});

test('validateRegistration enforces required patient consent and doctor fields', () => {
  const patientErrors = validateRegistration('patient', {
    name: '',
    phone: '123',
    pin: '12',
    preferred_language: 'bn',
    age: '',
    sex: '',
    home_district: '',
    consent: false,
  });
  assert.ok(patientErrors.name);
  assert.ok(patientErrors.phone);
  assert.ok(patientErrors.pin);
  assert.ok(patientErrors.consent);

  const doctorErrors = validateRegistration('doctor', {
    name: 'Dr. Sen',
    email: 'invalid-email',
    password: '123',
    hospital: '',
    department: '',
    languages_spoken: [],
  });
  assert.ok(doctorErrors.email);
  assert.ok(doctorErrors.password);
  assert.ok(doctorErrors.hospital);
  assert.ok(doctorErrors.languages_spoken);
});

test('speechLocaleForText never gives Indian letters to an English voice', () => {
  assert.equal(speechLocaleForText('क्या आपको चक्कर आता है?', 'en'), 'hi-IN');
  assert.equal(speechLocaleForText('কি হয়েছে?', 'en'), 'bn-IN');
  assert.equal(speechLocaleForText('काय झाले?', 'mr'), 'mr-IN');
  assert.equal(speechLocaleForText('Pantoprazole रोज़ सुबह', 'hi'), 'hi-IN');
  assert.equal(speechLocaleForText('How are you?', 'en'), 'en-IN');
});

test('splitForSpeech keeps every word and never cuts a dose', () => {
  const plan = 'पैंटोप्राज़ोल 40 mg, सुबह खाने से पहले एक गोली, चौदह दिन। '.repeat(3) + 'Take 2.5 mg at night after food for three days. '.repeat(4);
  const pieces = splitForSpeech(plan);
  assert.equal(pieces.join(' ').replace(/\s+/g, ' '), plan.trim().replace(/\s+/g, ' '));
  assert.ok(pieces.every((p) => p.length <= 120));
  assert.ok(pieces.every((p) => !/\d\.$/.test(p)));
  assert.deepEqual(splitForSpeech('नमस्ते'), ['नमस्ते']);
  assert.equal(splitForSpeech('a'.repeat(250)).join(''), 'a'.repeat(250));
});

test('quotedPhraseIndices links a flag only to the phrase it quotes, never to an unrelated one', () => {
  const phrases = [{ native: 'গ্যাস' }, { native: 'বুকে চাপ লাগে' }, { native: 'একটু ঘাম হয়' }];
  assert.deepEqual(quotedPhraseIndices({ label: "'গ্যাস' (gas) / 'বুকে চাপ' (pressure on the chest)" }, phrases), [0, 1]);
  assert.deepEqual(quotedPhraseIndices({ label: 'Allergies not mentioned', detail: "Needed before prescribing; the patient's list is empty, it's unknown." }, phrases), []);
  assert.deepEqual(quotedPhraseIndices(undefined, undefined), []);
});
