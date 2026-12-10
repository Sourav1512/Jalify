import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig(({ mode }) => {
  const viteEnv = loadEnv(mode, __dirname, 'VITE_');
  if (mode === 'production') {
    const configuredUrl = viteEnv.VITE_API_BASE_URL?.trim();
    if (configuredUrl) {
      try {
        const apiUrl = new URL(configuredUrl);
        const hostname = apiUrl.hostname.replace(/^\[|\]$/g, '').toLowerCase();
        if (
          apiUrl.protocol !== 'https:' ||
          apiUrl.pathname.replace(/\/+$/, '') !== '/api' ||
          ['localhost', '127.0.0.1', '0.0.0.0', '::1'].includes(hostname) ||
          hostname.endsWith('.localhost')
        ) {
          throw new Error('Invalid production API URL.');
        }
      } catch {
        throw new Error('VITE_API_BASE_URL must be a public HTTPS URL ending in /api.');
      }
    }
  }

  return {
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, 'src'),
        '@shared': path.resolve(__dirname, '../shared'),
      },
    },
    server: {
      port: 5173,
      proxy: {
        '/api': {
          target: 'http://localhost:5000',
          changeOrigin: true,
        },
      },
      fs: {
        allow: [path.resolve(__dirname, '..')],
      },
    },
    test: {
      environment: 'jsdom',
      globals: true,
      setupFiles: './src/test/setup.js',
    },
  };
});
