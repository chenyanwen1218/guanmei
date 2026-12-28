import { defineConfig } from '@playwright/test'

const port = Number(process.env.GUA_TEST_PORT || 5173)
const baseURL = process.env.GUA_TEST_URL || `http://127.0.0.1:${port}`

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  workers: 1,
  timeout: 30_000,
  reporter: 'list',
  use: {
    baseURL,
    channel: 'chrome',
    headless: true,
    viewport: { width: 1280, height: 900 },
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  webServer: process.env.GUA_TEST_URL ? undefined : {
    command: process.env.GUA_TEST_COMMAND || `node node_modules/vite/bin/vite.js --host 127.0.0.1 --port ${port} --strictPort`,
    url: baseURL,
    reuseExistingServer: !process.env.GUA_TEST_PORT,
    timeout: 30_000,
  },
})
