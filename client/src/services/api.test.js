import { describe, expect, it } from 'vitest';
import { api, apiBaseUrl, getApiUrl } from './api';

describe('API URL configuration', () => {
  it('uses the configured API base URL or the local Vite proxy fallback', () => {
    expect(api.defaults.baseURL).toBe(apiBaseUrl);
    expect(apiBaseUrl).toBe(import.meta.env.VITE_API_BASE_URL?.trim() || '/api');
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
