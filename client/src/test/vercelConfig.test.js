import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const vercelConfig = JSON.parse(
  readFileSync(resolve(process.cwd(), 'vercel.json'), 'utf8')
);

describe('Vercel routing configuration', () => {
  it('proxies API requests to Render before applying the SPA fallback', () => {
    expect(vercelConfig.rewrites).toEqual([
      {
        source: '/api/:path*',
        destination: 'https://jalify-api.onrender.com/api/:path*',
      },
      {
        source: '/(.*)',
        destination: '/index.html',
      },
    ]);
  });
});
