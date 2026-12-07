import { supabase } from './supabase';

const LOCAL_API_BASE = 'http://localhost:5000/api';
const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1']);

function isLocalUrl(url) {
  return /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/i.test(url);
}

function resolveApiBase() {
  const configured = (import.meta.env.VITE_API_BASE_URL || '').trim();
  const isBrowser = typeof window !== 'undefined';
  const isProdRuntime =
    import.meta.env.PROD ||
    (isBrowser && !LOCAL_HOSTS.has(window.location.hostname));

  if (isProdRuntime) {
    if (!configured || isLocalUrl(configured)) {
      return '/api';
    }
    return configured.replace(/\/+$/, '');
  }

  return (configured || LOCAL_API_BASE).replace(/\/+$/, '');
}

export const API_BASE = resolveApiBase();

function buildApiUrl(path) {
  let normalizedPath = `/${String(path || '').replace(/^\/+/, '')}`;
  if (API_BASE.endsWith('/api') && (normalizedPath === '/api' || normalizedPath.startsWith('/api/'))) {
    normalizedPath = normalizedPath.slice(4) || '/';
  }
  return `${API_BASE}${normalizedPath}`;
}

async function getAccessToken(explicitToken) {
  if (explicitToken) return explicitToken;
  if (!supabase) return null;
  const { data, error } = await supabase.auth.getSession();
  if (error) return null;
  return data?.session?.access_token || null;
}

export async function apiRequest(path, { method = 'GET', body, isFormData = false, token: explicitToken, signal } = {}) {
  const token = await getAccessToken(explicitToken);
  const headers = {};
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  if (!isFormData && body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  const res = await fetch(buildApiUrl(path), {
    method,
    headers,
    signal,
    body: body === undefined ? undefined : isFormData ? body : JSON.stringify(body),
  });

  const contentType = res.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await res.json() : null;

  if (!res.ok) {
    const message = data?.error || `Request failed (${res.status})`;
    const error = new Error(message);
    error.status = res.status;
    error.details = data?.details;
    throw error;
  }

  return data;
}

export async function downloadApiFile(path, fallbackFilename = 'FRESHORA-Invoice.pdf') {
  const token = await getAccessToken();
  const headers = {};
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(buildApiUrl(path), { method: 'GET', headers });
  if (!res.ok) {
    const contentType = res.headers.get('content-type') || '';
    const data = contentType.includes('application/json') ? await res.json().catch(() => null) : null;
    throw new Error(data?.error || `Download failed (${res.status})`);
  }

  const blob = await res.blob();
  const disposition = res.headers.get('content-disposition') || '';
  const match = disposition.match(/filename="?([^"]+)"?/i);
  const filename = match?.[1] || fallbackFilename;

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 15000);
}

export const api = {
  get: (path, opts) => apiRequest(path, opts),
  post: (path, body) => apiRequest(path, { method: 'POST', body }),
  put: (path, body) => apiRequest(path, { method: 'PUT', body }),
  patch: (path, body) => apiRequest(path, { method: 'PATCH', body }),
  delete: (path, body) => apiRequest(path, { method: 'DELETE', body }),
  upload: (path, formData) => apiRequest(path, { method: 'POST', body: formData, isFormData: true }),
  download: downloadApiFile,
};
