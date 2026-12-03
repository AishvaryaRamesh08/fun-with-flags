import { defineConfig } from '@playwright/test'

/**
 * End-to-end tests run against the real production build (vite preview),
 * on a phone-sized touch screen and on a desktop screen.
 * Run: npm run e2e
 */
export default defineConfig({
  testDir: 'e2e',
  timeout: 60_000,
  fullyParallel: true,
  retries: 0,
  reporter: [['list']],
  use: {
    baseURL: 'http://localhost:4173/fun-with-flags/',
    trace: 'retain-on-failure',
  },
  projects: [
    {
      name: 'phone',
      use: { browserName: 'chromium', viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 3 },
    },
    { name: 'desktop', use: { browserName: 'chromium', viewport: { width: 1440, height: 900 } } },
    {
      // The exact bundle the iOS/Android apps load (relative paths, no service worker)
      name: 'app-bundle',
      use: { browserName: 'chromium', viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, baseURL: 'http://localhost:4176/' },
    },
  ],
  webServer: [
    {
      command: 'npm run build && npx vite preview --port 4173 --strictPort',
      url: 'http://localhost:4173/fun-with-flags/',
      reuseExistingServer: false,
      timeout: 120_000,
    },
    {
      command: 'npx vite build --mode native && npx vite preview --mode native --port 4176 --strictPort',
      url: 'http://localhost:4176/',
      reuseExistingServer: false,
      timeout: 120_000,
    },
  ],
})
