import { apiRequest } from './client.js';

// Auth & Reference
export function getLanguages() {
  return apiRequest('/api/languages');
}

export function login(payload) {
  return apiRequest('/api/auth/login', { method: 'POST', body: payload });
}

export function getMe() {
  return apiRequest('/api/me');
}

export function registerPatient(payload) {
  return apiRequest('/api/auth/register/patient', { method: 'POST', body: payload });
}

export function registerDoctor(payload) {
  return apiRequest('/api/auth/register/doctor', { method: 'POST', body: payload });
}

// Patient Visit Flow
export function createVisit(payload) {
  return apiRequest('/api/visits', { method: 'POST', body: payload });
}

export function getPatientVisits() {
  return apiRequest('/api/patient/visits');
}

export function getVisit(visitId) {
  return apiRequest(`/api/visits/${visitId}`);
}

export function submitIntake(visitId, payload) {
  return apiRequest(`/api/visits/${visitId}/intake`, { method: 'POST', body: payload });
}

export function confirmStory(visitId, payload = { confirmed: true }) {
  return apiRequest(`/api/visits/${visitId}/confirm-story`, { method: 'POST', body: payload });
}

export function recordPlanPlayed(visitId, payload = {}) {
  return apiRequest(`/api/visits/${visitId}/played`, { method: 'POST', body: payload });
}

export function submitQuickCheck(visitId, payload) {
  return apiRequest(`/api/visits/${visitId}/quick-check`, { method: 'POST', body: payload });
}

export function acceptPlan(visitId) {
  return apiRequest(`/api/visits/${visitId}/accept`, { method: 'POST' });
}

export function generateDocuments(visitId) {
  return apiRequest(`/api/visits/${visitId}/documents`, { method: 'POST' });
}

// Doctor Consultation Flow
export function getDoctorQueue() {
  return apiRequest('/api/doctor/queue');
}

export function submitPlanDictation(visitId, payload) {
  return apiRequest(`/api/visits/${visitId}/plan/dictation`, { method: 'POST', body: payload });
}

export function updatePlan(visitId, payload) {
  return apiRequest(`/api/visits/${visitId}/plan`, { method: 'PATCH', body: payload });
}

export function approvePlan(visitId) {
  return apiRequest(`/api/visits/${visitId}/plan/approve`, { method: 'POST' });
}

export function completeVisit(visitId) {
  return apiRequest(`/api/visits/${visitId}/complete`, { method: 'POST' });
}
