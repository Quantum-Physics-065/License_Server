/**
 * API Client
 * Axios instance with automatic JWT refresh and auth header injection.
 */

import axios, { AxiosError, InternalAxiosRequestConfig } from 'axios';

export const DEFAULT_API_URL = 'https://license-server-hazel-three.vercel.app/api';

export function getApiUrl(): string {
  if (typeof window !== 'undefined') {
    const custom = localStorage.getItem('custom_api_url');
    if (custom && custom.trim().length > 0) return custom.trim();

    // Auto-detect local development environments (localhost, 127.0.0.1, or local LAN IP like 192.168.29.77)
    // Connects to local server backend on port 5000 automatically
    const hostname = window.location.hostname;
    if (hostname === 'localhost' || hostname === '127.0.0.1') {
      return 'http://localhost:5000/api';
    }
    // Match any IPv4 LAN address (192.168.x.x, 10.x.x.x, 172.x.x.x, etc.)
    if (/^(?:192\.168\.|10\.|172\.(?:1[6-9]|2[0-9]|3[01])\.|(?:[0-9]{1,3}\.){3}[0-9]{1,3})/.test(hostname)) {
      return `http://${hostname}:5000/api`;
    }
  }
  return process.env.NEXT_PUBLIC_API_URL || DEFAULT_API_URL;
}

export function setApiUrl(url: string) {
  if (typeof window !== 'undefined') {
    if (!url || url.trim() === DEFAULT_API_URL) {
      localStorage.removeItem('custom_api_url');
    } else {
      localStorage.setItem('custom_api_url', url.trim());
    }
    api.defaults.baseURL = getApiUrl();
  }
}

export const API_URL = process.env.NEXT_PUBLIC_API_URL || DEFAULT_API_URL;

export const api = axios.create({
  baseURL: API_URL,
  withCredentials: true, // Send cookies (refresh token)
  headers: { 'Content-Type': 'application/json' },
});

// ---------------------------------------------------------------------------
// Request interceptor — inject access token & active baseURL
// ---------------------------------------------------------------------------
api.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  if (typeof window !== 'undefined') {
    const currentBase = getApiUrl();
    if (config.baseURL !== currentBase) {
      config.baseURL = currentBase;
    }
    const token = localStorage.getItem('accessToken');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
  }
  return config;
});

// ---------------------------------------------------------------------------
// Response interceptor — silent token refresh on 401
// ---------------------------------------------------------------------------
let isRefreshing = false;
let failedQueue: Array<{
  resolve: (token: string) => void;
  reject: (err: unknown) => void;
}> = [];

function processQueue(error: unknown, token: string | null) {
  failedQueue.forEach((p) => (error ? p.reject(error) : p.resolve(token!)));
  failedQueue = [];
}

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const originalRequest = error.config as (InternalAxiosRequestConfig & { _retry?: boolean }) | undefined;
    const requestUrl = originalRequest?.url || '';
    const isAuthRoute =
      requestUrl.includes('/auth/login') ||
      requestUrl.includes('/auth/register') ||
      requestUrl.includes('/auth/refresh');

    if (error.response?.status === 401 && originalRequest && !originalRequest._retry && !isAuthRoute) {
      if (isRefreshing) {
        // Queue request while refresh is in progress
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        }).then((token) => {
          originalRequest.headers.Authorization = `Bearer ${token}`;
          return api(originalRequest);
        });
      }

      originalRequest._retry = true;
      isRefreshing = true;

      try {
        const activeUrl = getApiUrl();
        const { data } = await axios.post(`${activeUrl}/auth/refresh`, {}, { withCredentials: true });
        const newToken = data.accessToken;
        localStorage.setItem('accessToken', newToken);
        processQueue(null, newToken);
        originalRequest.headers.Authorization = `Bearer ${newToken}`;
        return api(originalRequest);
      } catch (refreshError) {
        processQueue(refreshError, null);
        localStorage.removeItem('accessToken');
        if (
          typeof window !== 'undefined' &&
          !window.location.pathname.startsWith('/login') &&
          !window.location.pathname.startsWith('/register') &&
          !window.location.pathname.startsWith('/signup')
        ) {
          window.location.href = '/login';
        }
        return Promise.reject(refreshError);
      } finally {
        isRefreshing = false;
      }
    }

    return Promise.reject(error);
  }
);

// ---------------------------------------------------------------------------
// Typed API helpers
// ---------------------------------------------------------------------------

export const authApi = {
  register: (data: { name: string; email: string; password: string }) =>
    api.post('/auth/register', data),
  login: (data: { email: string; password: string }) =>
    api.post('/auth/login', data),
  logout: () => api.post('/auth/logout'),
  me: () => api.get('/auth/me'),
  refresh: () => api.post('/auth/refresh'),
};

export const licenseApi = {
  create: (data: object) => api.post('/licenses', data),
  list: (params?: object) => api.get('/licenses', { params }),
  get: (id: string) => api.get(`/licenses/${id}`),
  reveal: (id: string) => api.get(`/licenses/${id}/reveal`),
  verify: (data: { licenseKey: string; machineId?: string }) =>
    api.post('/licenses/verify', data),
  activate: (id: string, data: { machineId: string; machineLabel?: string }) =>
    api.post(`/licenses/${id}/activate`, data),
  revoke: (id: string, reason?: string) =>
    api.post(`/licenses/${id}/revoke`, { reason }),
  delete: (id: string) => api.delete(`/licenses/${id}`),
};

export const vaultApi = {
  create: (data: object) => api.post('/vault', data),
  list: (params?: object) => api.get('/vault', { params }),
  get: (id: string) => api.get(`/vault/${id}`),
  decrypt: (id: string) => api.get(`/vault/${id}/decrypt`),
  update: (id: string, data: object) => api.put(`/vault/${id}`, data),
  toggleArchive: (id: string) => api.patch(`/vault/${id}/archive`),
  delete: (id: string) => api.delete(`/vault/${id}`),
};

export default api;
