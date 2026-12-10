import axios from 'axios';

const configuredApiBaseUrl = import.meta.env.VITE_API_BASE_URL?.trim();

if (import.meta.env.PROD && configuredApiBaseUrl) {
  const apiUrl = new URL(configuredApiBaseUrl);
  const hostname = apiUrl.hostname.replace(/^\[|\]$/g, '').toLowerCase();
  if (
    apiUrl.protocol !== 'https:' ||
    !apiUrl.pathname.replace(/\/+$/, '').endsWith('/api') ||
    ['localhost', '127.0.0.1', '0.0.0.0', '::1'].includes(hostname) ||
    hostname.endsWith('.localhost')
  ) {
    throw new Error('VITE_API_BASE_URL must be a non-local HTTPS API URL ending in /api.');
  }
}

export const apiBaseUrl = (configuredApiBaseUrl || '/api').replace(/\/+$/, '');

export const api = axios.create({
  baseURL: apiBaseUrl,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

export function getApiUrl(path) {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return `${apiBaseUrl}${normalizedPath}`;
}

export function getApiErrorMessage(error, fallback = 'Something went wrong. Please try again.') {
  if (!error) return fallback;
  const data = error.response?.data;
  if (data?.errors && Array.isArray(data.errors) && data.errors.length > 0) {
    return `${data.message} (${data.errors.map((e) => e.message).join('; ')})`;
  }
  if (data?.message) return data.message;
  if (error.message) return error.message;
  return fallback;
}

export default api;
