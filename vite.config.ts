import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { loadEnv, type Plugin } from 'vite';
import { defineConfig } from 'vitest/config';

const POLICY = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  "connect-src 'self'",
  "worker-src 'self'",
  "manifest-src 'self'",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
].join('; ');

/** Production only: the dev server needs inline scripts for hot reloading. */
const contentSecurityPolicy: Plugin = {
  name: 'content-security-policy',
  apply: 'build',
  transformIndexHtml: () => [
    {
      tag: 'meta',
      attrs: { 'http-equiv': 'Content-Security-Policy', content: POLICY },
      injectTo: 'head-prepend',
    },
  ],
};

/** The app's name for this build. Vite also fills these into index.html and the app itself. */
function setName(mode: string) {
  const { VITE_APP_NAME = 'Morse Memo', VITE_APP_SHORT_NAME = VITE_APP_NAME } = loadEnv(mode, process.cwd());
  Object.assign(process.env, { VITE_APP_NAME, VITE_APP_SHORT_NAME });
  return { name: VITE_APP_NAME, short_name: VITE_APP_SHORT_NAME };
}

export default defineConfig(({ mode }) => ({
  // Relative paths, so the build works from any folder on any host.
  base: './',
  build: { assetsInlineLimit: 0 },
  plugins: [
    react(),
    contentSecurityPolicy,
    VitePWA({
      registerType: 'prompt',
      injectRegister: false,
      includeAssets: ['theme-init.js', 'icons/apple-touch-icon.png', 'icons/favicon.svg'],
      manifest: {
        id: './',
        ...setName(mode),
        description: 'Learn Morse code by ear in short, playful daily lessons.',
        lang: 'en-GB',
        start_url: './',
        scope: './',
        display: 'standalone',
        orientation: 'any',
        background_color: '#0B1B2B',
        theme_color: '#0B1B2B',
        categories: ['education', 'games'],
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: 'icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,woff2,png,svg}'],
        globIgnores: ['**/*-{cyrillic,cyrillic-ext,greek,vietnamese,hebrew,latin-ext}-*.woff2'],
        cleanupOutdatedCaches: true,
      },
    }),
  ],
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.{ts,tsx}'],
    setupFiles: ['src/test/setup.ts'],
    css: false,
  },
}));
