import { afterEach, describe, expect, it, vi } from 'vitest';
import { api, apiBaseUrl, getApiUrl } from './api';

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('API URL configuration', () => {
  it('uses the configured API base URL or the local Vite proxy fallback', () => {
    expect(api.defaults.baseURL).toBe(apiBaseUrl);
    expect(apiBaseUrl).toBe(import.meta.env.VITE_API_BASE_URL?.trim() || '/api');
    expect(api.defaults.withCredentials).toBe(true);
  });

  it('uses the same-origin API path in production regardless of the Vercel API URL variable', async () => {
    vi.stubEnv('PROD', true);
    vi.stubEnv('VITE_API_BASE_URL', 'https://jalify-api.onrender.com/api');
    vi.resetModules();

    const { api: productionApi, apiBaseUrl: productionBaseUrl } = await import('./api');

    expect(productionBaseUrl).toBe('/api');
    expect(productionApi.defaults.baseURL).toBe('/api');
    expect(productionApi.defaults.withCredentials).toBe(true);
  });

  it('builds download and export URLs under the API base without changing route paths', () => {
    expect(getApiUrl('/candidate/documents/candidate-id/document-id')).toBe(
      `${apiBaseUrl}/candidate/documents/candidate-id/document-id`
    );
    expect(getApiUrl('/admin/reports/excel?selectedOnly=true')).toBe(
      `${apiBaseUrl}/admin/reports/excel?selectedOnly=true`
    );
  });
});
