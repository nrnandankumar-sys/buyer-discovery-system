import axios from 'axios';

function resolveApiBaseUrl() {
  const raw = (import.meta.env.VITE_API_URL || '').trim();
  if (!raw) {
    if (import.meta.env.PROD && typeof window !== 'undefined' && !['localhost', '127.0.0.1'].includes(window.location.hostname)) {
      console.warn(
        '[TradePulse API] VITE_API_URL is not configured for this production build. Requests will default to relative "/api".'
      );
    }
    return '/api';
  }
  const normalized = raw.replace(/\/+$/, '');
  return normalized.endsWith('/api') ? normalized : `${normalized}/api`;
}

export function extractApiErrorMessage(err, fallback = 'Request failed.') {
  const serverMessage = err?.response?.data?.message;
  if (serverMessage) return serverMessage;

  const status = err?.response?.status;
  if (status === 405) {
    return 'API endpoint rejected POST (HTTP 405). Check that VITE_API_URL points to your Render backend (e.g. https://.../api) and redeploy the frontend.';
  }
  if (status === 403) {
    return 'Request blocked by server CORS or permission policy (HTTP 403). Verify CLIENT_URL on the backend matches this frontend origin.';
  }
  if (status === 401) {
    return 'Invalid email or password.';
  }
  if (status === 404) {
    return 'Authentication endpoint not found (HTTP 404). Verify VITE_API_URL ends with /api.';
  }
  if (status >= 500) {
    return `Server error (HTTP ${status}). Check backend logs and database connectivity.`;
  }
  if (err?.code === 'ERR_NETWORK' || (!err?.response && err?.message)) {
    return 'Unable to reach the backend API. It may be waking up, offline, or blocked by CORS.';
  }
  return fallback;
}

export const API_BASE_URL = resolveApiBaseUrl();

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('tp_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401 && !window.location.pathname.includes('/login')) {
      localStorage.removeItem('tp_token');
      localStorage.removeItem('tp_user');
    }
    return Promise.reject(err);
  }
);

export function getPdfStreamUrl(id, download = false) {
  const token = localStorage.getItem('tp_token') || '';
  return `${API_BASE_URL}/pdfs/${id}/file?token=${encodeURIComponent(token)}${download ? '&download=1' : ''}`;
}

export async function downloadWithAuth(url, filename) {
  const res = await api.get(url, { responseType: 'blob' });
  const blobUrl = window.URL.createObjectURL(res.data);
  const a = document.createElement('a');
  a.href = blobUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.URL.revokeObjectURL(blobUrl);
}

export default api;
