import { afterEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { env, normalizeOrigin } from '../src/config/env.js';
import { clearAuthCookie, setAuthCookie } from '../src/middleware/auth.js';

const originalAllowedOrigins = env.allowedOrigins;
const originalCookieSettings = {
  cookieName: env.cookieName,
  cookieSecure: env.cookieSecure,
  cookieSameSite: env.cookieSameSite,
};

afterEach(() => {
  env.allowedOrigins = originalAllowedOrigins;
  Object.assign(env, originalCookieSettings);
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe('CORS origin policy', () => {
  it('normalizes trusted origins and allows the production Vercel origin with credentials', async () => {
    expect(normalizeOrigin('https://jalify.vercel.app/')).toBe('https://jalify.vercel.app');
    env.allowedOrigins = [normalizeOrigin('https://jalify.vercel.app/')];

    const response = await request(createApp())
      .options('/api/auth/me')
      .set('Origin', 'https://jalify.vercel.app')
      .set('Access-Control-Request-Method', 'GET')
      .set('Access-Control-Request-Headers', 'content-type');

    expect(response.status).toBe(204);
    expect(response.headers['access-control-allow-origin']).toBe('https://jalify.vercel.app');
    expect(response.headers['access-control-allow-credentials']).toBe('true');
    expect(response.headers['access-control-allow-methods']).toContain('GET');
  });

  it('does not grant CORS access to an untrusted origin', async () => {
    env.allowedOrigins = ['https://jalify.vercel.app'];

    const response = await request(createApp())
      .options('/api/auth/me')
      .set('Origin', 'https://untrusted.example')
      .set('Access-Control-Request-Method', 'GET');

    expect(response.headers['access-control-allow-origin']).toBeUndefined();
    expect(response.headers['access-control-allow-credentials']).toBeUndefined();
  });
});

describe('authentication cookie settings', () => {
  it('uses secure, HttpOnly, SameSite=Lax cookies with the existing path and lifetime', () => {
    env.cookieName = 'jalify_token';
    env.cookieSecure = true;
    env.cookieSameSite = 'lax';
    const response = { cookie: vi.fn(), clearCookie: vi.fn() };

    setAuthCookie(response, 'test-token');
    clearAuthCookie(response);

    expect(response.cookie).toHaveBeenCalledWith(
      'jalify_token',
      'test-token',
      expect.objectContaining({
        httpOnly: true,
        secure: true,
        sameSite: 'lax',
        maxAge: 7 * 24 * 60 * 60 * 1000,
        path: '/',
      })
    );
    expect(response.clearCookie).toHaveBeenCalledWith(
      'jalify_token',
      expect.objectContaining({
        httpOnly: true,
        secure: true,
        sameSite: 'lax',
        path: '/',
      })
    );
  });

  it('forces secure SameSite=Lax defaults in production despite insecure overrides', async () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('COOKIE_SECURE', 'false');
    vi.stubEnv('COOKIE_SAME_SITE', 'none');
    vi.resetModules();

    const { env: productionEnv } = await import('../src/config/env.js');

    expect(productionEnv.cookieSecure).toBe(true);
    expect(productionEnv.cookieSameSite).toBe('lax');
  });
});
