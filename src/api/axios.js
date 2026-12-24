import axios from 'axios';

// VITE_API_URL is the API *origin* without /api, e.g. http://localhost:5001
// Tolerate a trailing slash and/or a trailing /api if someone includes them.
export function normalizeApiOrigin(raw) {
  if (!raw) return '';
  let value = String(raw).trim().replace(/\/+$/, '');
  if (value.endsWith('/api')) value = value.slice(0, -4).replace(/\/+$/, '');
  return value;
}

export const API_ORIGIN = normalizeApiOrigin(import.meta.env.VITE_API_URL);
// In development with no env var, the Vite proxy forwards /api -> localhost:5001.
export const API_BASE_URL = API_ORIGIN ? `${API_ORIGIN}/api` : '/api';
// Socket.IO connects to the origin (the dev proxy does not cover websockets).
export const SOCKET_URL = API_ORIGIN || 'http://localhost:5001';

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: { 'Content-Type': 'application/json' },
  timeout: 15000,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
}, (error) => Promise.reject(error));

let redirectingToLogin = false;

api.interceptors.response.use(
  (res) => res,
  (err) => {
    const status = err.response?.status;
    const requestUrl = err.config?.url || '';
    const isAuthRequest = /\/auth\/(login|register)/.test(requestUrl);
    const path = window.location.pathname;
    const isAuthPage = path === '/login' || path === '/register';
    if (status === 401 && !isAuthRequest && !isAuthPage && !redirectingToLogin) {
      redirectingToLogin = true;
      localStorage.removeItem('token');
      const returnTo = `${path}${window.location.search}`;
      try { sessionStorage.setItem('returnTo', returnTo); } catch { /* storage unavailable */ }
      window.location.replace(`/login?returnTo=${encodeURIComponent(returnTo)}`);
    }
    return Promise.reject(err);
  }
);

// Extract the shared { success:false, message } error shape.
export function apiErrorMessage(err, fallback = 'Something went wrong') {
  return err?.response?.data?.message || fallback;
}

export default api;
