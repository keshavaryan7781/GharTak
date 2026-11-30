import { useAuthStore } from '../store/useAuthStore.js';
import { mapApiError } from '../utils/clinicalLogic.js';

const API_BASE_URL = (import.meta.env.VITE_API_URL || '').trim().replace(/\/$/, '');
// The in-browser fake backend (localEngine.js) invents clinical content and skips every server safety check.
// It runs ONLY when explicitly switched on for offline UI work, never as a silent fallback.
const USE_LOCAL_ENGINE = import.meta.env.VITE_USE_LOCAL_ENGINE === 'true';
const TIMEOUT_MS = 90000; // one step can need up to 3 AI calls (each capped at 27 s on the server)

export class ApiClientError extends Error {
  constructor({ status, code, message, detail }) {
    super(message || 'Request failed');
    this.name = 'ApiClientError';
    this.status = status;
    this.code = code;
    this.detail = detail;
    this.mapped = mapApiError({ status, code, message, detail });
  }
}

// Server errors are {"error": "CODE", "detail": string | list of problems | list of {loc, msg}}.
function detailText(detail) {
  if (typeof detail === 'string') return detail;
  if (Array.isArray(detail)) return detail.map((d) => (typeof d === 'string' ? d : d?.msg || JSON.stringify(d))).join(' · ');
  return '';
}

export async function apiRequest(path, { method = 'GET', body, headers = {} } = {}) {
  const token = useAuthStore.getState().token;

  if (USE_LOCAL_ENGINE) {
    const { handleLocalApiRequest } = await import('./localEngine.js');
    return handleLocalApiRequest(method, path, body, token);
  }
  if (!API_BASE_URL) {
    throw new ApiClientError({ status: 0, code: 'NO_SERVER_URL', message: 'VITE_API_URL is not set. Add it to frontend/.env.local.' });
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  let response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers: {
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...headers,
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });
  } catch (err) {
    if (err.name === 'AbortError') {
      throw new ApiClientError({ status: 504, code: 'AI_TIMEOUT', message: 'The server took too long. Please try again.' });
    }
    throw new ApiClientError({ status: 0, code: 'NETWORK_ERROR', message: 'Could not reach the GharTak server. Please check your connection and try again.' });
  } finally {
    clearTimeout(timer);
  }

  const contentType = response.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await response.json() : null;
  if (!response.ok) {
    throw new ApiClientError({
      status: response.status,
      code: data?.error || '',
      message: detailText(data?.detail) || response.statusText,
      detail: data?.detail,
    });
  }
  return data;
}
