import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'e2e',
  timeout: 60_000,
  fullyParallel: true,
  use: {
    baseURL: 'http://localhost:4179/',
    viewport: { width: 360, height: 640 },
    hasTouch: true,
    launchOptions: { args: ['--autoplay-policy=no-user-gesture-required'] },
  },
  projects: [{ name: 'phone' }, { name: 'desktop', grep: /@desktop/, use: { viewport: { width: 1280, height: 800 }, hasTouch: false } }],
  // Tests run against the production build, service worker and security policy included.
  webServer: { command: 'npm run build && npx vite preview --port 4179 --strictPort', url: 'http://localhost:4179/', reuseExistingServer: true, timeout: 120_000 },
});
