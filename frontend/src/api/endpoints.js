import { ApiClientError, apiRequest } from './client.js';
import {
  toApiDoctorRegistration,
  toApiLogin,
  toApiPatientRegistration,
  toApiPlan,
  toUiLanguage,
  toUiPatientVisitRow,
  toUiQueueItem,
  toUiQuickCheck,
  toUiSession,
  toUiUser,
  toUiVisit,
} from './adapter.js';
import { aiAccessHeaders } from '../store/useAiAccessStore.js';
import { useAuthStore } from '../store/useAuthStore.js';

// Every function here speaks the backend contract (contract/README.md) on the wire
// and returns the shapes the screens use. All translation lives in adapter.js.

const me = () => {
  const { user, role } = useAuthStore.getState();
  return user ? { ...user, role } : null;
};
const visitResult = (v) => ({ visit: toUiVisit(v, me()) });
const rawVisit = (visitId) => apiRequest(`/api/visits/${visitId}`);
// Step endpoints return the visit without the name cards (doctor/patient); re-read it so screens get everything.
async function step(visitId, path, options) {
  await apiRequest(`/api/visits/${visitId}/${path}`, options);
  return visitResult(await rawVisit(visitId));
}

// ---------- Auth & reference
export function getHealth() {
  return apiRequest('/api/health');
}

/** Fails with a clear message if the Gemini key or access code does not work. */
export async function checkAiAccess(mode, secret) {
  if (!/^[\x21-\x7e]+$/.test(secret)) { // a browser refuses to send anything else in a header
    throw new ApiClientError({ status: 400, code: 'BAD_REQUEST', message: 'Please paste only the key or code: no spaces or other letters.' });
  }
  return apiRequest('/api/ai-access', { method: 'POST', headers: aiAccessHeaders({ mode, secret }) });
}

/** What the sample patient and doctor say: { story, dictation, recall: [with mistakes, all correct] } */
export function getSampleWords() {
  return apiRequest('/api/sample');
}

export async function getLanguages() {
  const data = await apiRequest('/api/languages');
  return { languages: data.languages.map(toUiLanguage) };
}

const captcha = (token) => (token ? { 'X-Captcha-Token': token } : {});

export async function login({ captchaToken, ...payload }) {
  return toUiSession(await apiRequest('/api/auth/login', { method: 'POST', body: toApiLogin(payload), headers: captcha(captchaToken) }));
}

export async function googleLogin(payload) {
  return toUiSession(await apiRequest('/api/auth/google', { method: 'POST', body: payload }));
}

export async function getMe() {
  const u = await apiRequest('/api/me');
  return { user: toUiUser(u), role: u.role };
}

export async function changeLanguage(language) {
  return toUiUser(await apiRequest('/api/me/language', { method: 'PATCH', body: { language } }));
}

export async function registerPatient({ captchaToken, ...payload }) {
  return toUiSession(await apiRequest('/api/auth/register/patient', { method: 'POST', body: toApiPatientRegistration(payload), headers: captcha(captchaToken) }));
}

export async function registerDoctor({ captchaToken, ...payload }) {
  return toUiSession(await apiRequest('/api/auth/register/doctor', { method: 'POST', body: toApiDoctorRegistration(payload), headers: captcha(captchaToken) }));
}

// ---------- Voice
export async function listen(recording) {
  return (await apiRequest('/api/voice/listen', { method: 'POST', body: recording })).text;
}

export function speak(text, lang) {
  return apiRequest('/api/voice/speak', { method: 'POST', body: { text, lang } }); // an audio blob
}

// ---------- Patient visit flow
export async function createVisit(payload) {
  return visitResult(await apiRequest('/api/visits', { method: 'POST', body: { doctorCode: payload.doctor_code } }));
}

export async function getPatientVisits() {
  const data = await apiRequest('/api/patient/visits');
  return { visits: data.visits.map(toUiPatientVisitRow) };
}

export async function getVisit(visitId) {
  return visitResult(await rawVisit(visitId));
}

export async function submitIntake(visitId, payload) {
  const result = await step(visitId, 'intake', { method: 'POST', body: { transcript: payload.raw_text } });
  if (result.visit.intake.insufficient_message) {
    // Not an error on the server: the story was too short. Shown to the patient like one so they speak again.
    throw new ApiClientError({ status: 400, code: 'STORY_TOO_SHORT', message: result.visit.intake.insufficient_message });
  }
  return result;
}

export async function confirmStory(visitId) {
  return step(visitId, 'confirm-story', { method: 'POST' });
}

export async function recordPlanPlayed(visitId) {
  const data = await apiRequest(`/api/visits/${visitId}/played`, { method: 'POST' });
  return { play_count: data.timesPlayed };
}

export async function submitQuickCheck(visitId, payload) {
  const result = await apiRequest(`/api/visits/${visitId}/quick-check`, { method: 'POST', body: { transcript: payload.recall_text } });
  const v = await rawVisit(visitId);
  return { quick_check: toUiQuickCheck(result, v.plan), visit: toUiVisit(v, me()) };
}

export async function acceptPlan(visitId) {
  return step(visitId, 'accept', { method: 'POST' });
}

const makingDocuments = new Map(); // visitId -> request in progress, so opening the page twice asks the AI once
export async function generateDocuments(visitId) {
  if (!makingDocuments.has(visitId)) {
    makingDocuments.set(visitId, step(visitId, 'documents', { method: 'POST' }).finally(() => makingDocuments.delete(visitId)));
  }
  const result = await makingDocuments.get(visitId);
  return { documents: result.visit.documents, visit: result.visit };
}

// ---------- Doctor consultation flow
export async function getDoctorQueue() {
  const data = await apiRequest('/api/doctor/queue');
  return { doctor_code: me()?.doctor_code, queue: data.queue.map(toUiQueueItem) };
}

export async function submitPlanDictation(visitId, payload) {
  return step(visitId, 'plan/dictation', { method: 'POST', body: { dictation: payload.dictation_text } });
}

export async function updatePlan(visitId, payload) {
  const current = await rawVisit(visitId); // the edited table holds only some fields; keep the rest from the server
  const doctorPlan = toApiPlan(payload, current.plan?.doctorPlan);
  return step(visitId, 'plan', { method: 'PATCH', body: { doctorPlan } });
}

export async function approvePlan(visitId) {
  return step(visitId, 'plan/approve', { method: 'POST' });
}

export async function completeVisit(visitId) {
  return step(visitId, 'complete', { method: 'POST' });
}
