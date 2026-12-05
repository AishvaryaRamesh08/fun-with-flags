import { defineConfig } from '@playwright/test'

/** Online multiplayer tests, against the Cloudflare build served by a local worker. Run: npm run e2e:mp */
export default defineConfig({
  testDir: 'e2e-mp',
  timeout: 90_000,
  reporter: [['list']],
  use: { baseURL: 'http://localhost:8788/', browserName: 'chromium', trace: 'retain-on-failure' },
  webServer: {
    command: 'npm run build:cf && npx wrangler dev --port 8788 --persist-to .wrangler/test-state',
    url: 'http://localhost:8788/',
    reuseExistingServer: false,
    timeout: 180_000,
  },
})
