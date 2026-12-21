import { defineConfig } from '@playwright/test';

const chromium = { args: ['--autoplay-policy=no-user-gesture-required'] };

export default defineConfig({
  testDir: 'e2e',
  timeout: 60_000,
  // Leaves room for the start screen.
  expect: { timeout: 10_000 },
  fullyParallel: true,
  use: {
    baseURL: 'http://localhost:4179/',
    viewport: { width: 360, height: 640 },
    hasTouch: true,
  },
  projects: [
    { name: 'phone', use: { launchOptions: chromium } },
    {
      name: 'desktop',
      grep: /@desktop/,
      use: { launchOptions: chromium, viewport: { width: 1280, height: 800 }, hasTouch: false },
    },
    {
      name: 'firefox',
      testMatch: /(course|data)\.spec/,
      use: {
        browserName: 'firefox',
        launchOptions: {
          firefoxUserPrefs: { 'media.autoplay.default': 0, 'media.autoplay.blocking_policy': 0 },
        },
      },
    },
  ],
  // Tests run against the production build, service worker and security policy included.
  webServer: {
    command: 'npm run build && npx vite preview --port 4179 --strictPort',
    url: 'http://localhost:4179/',
    reuseExistingServer: true,
    timeout: 120_000,
  },
});
