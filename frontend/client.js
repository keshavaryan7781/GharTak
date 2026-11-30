import { useAuthStore } from '../store/useAuthStore.js';
import { mapApiError } from '../utils/clinicalLogic.js';
import { handleLocalApiRequest } from './localEngine.js';

const API_BASE_URL = (import.meta.env.VITE_API_URL || '').trim().replace(/\/$/, '');
const FALLBACK_KEY = 'ghartak-api-local-fallback';

function isLocalFallbackInitial() {
  if (!API_BASE_URL) return true;
  if (typeof window !== 'undefined') {
    const isRemoteOrigin =
      window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1';
    if (isRemoteOrigin && API_BASE_URL.includes('localhost')) {
      return true;
    }
    try {
      if (window.sessionStorage.getItem(FALLBACK_KEY) === '1') {
        return true;
      }
    } catch {
      // Ignore storage access restrictions
    }
  }
  return false;
}

let networkFallbackActive = isLocalFallbackInitial();

function enableLocalFallback() {
  networkFallbackActive = true;
  if (typeof window !== 'undefined') {
    try {
      window.sessionStorage.setItem(FALLBACK_KEY, '1');
    } catch {
      // Ignore storage access restrictions
    }
  }
}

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

export async function apiRequest(path, { method = 'GET', body, headers = {} } = {}) {
  const token = useAuthStore.getState().token;

  if (!networkFallbackActive && API_BASE_URL) {
    try {
      const response = await fetch(`${API_BASE_URL}${path}`, {
        method,
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          ...headers,
        },
        body: body !== undefined ? JSON.stringify(body) : undefined,
      });

      const contentType = response.headers.get('content-type') || '';
      const data = contentType.includes('application/json') ? await response.json() : null;

      if (!response.ok) {
        const code = data?.code || data?.detail?.code || '';
        const message =
          data?.message ||
          (typeof data?.detail === 'string' ? data.detail : data?.detail?.message) ||
          response.statusText;
        throw new ApiClientError({
          status: response.status,
          code,
          message,
          detail: data?.detail,
        });
      }

      return data;
    } catch (err) {
      if (err instanceof ApiClientError) {
        throw err;
      }
      // Network unreachable — fall back cleanly to local engine
      enableLocalFallback();
    }
  }

  try {
    return await handleLocalApiRequest(method, path, body, token);
  } catch (err) {
    throw new ApiClientError({
      status: err.status || 500,
      code: err.code || 'REQUEST_FAILED',
      message: err.message,
      detail: err.detail,
    });
  }
}
