import { defineConfig } from '@playwright/test'
import { existsSync, mkdtempSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'

const port = process.env.UI_PORT || '18480'
const baseURL = 'http://127.0.0.1:' + port
const chrome = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
export default defineConfig({
  testDir: 'tests/ui',
  workers: 1,
  use: {
    baseURL,
    viewport: { width: 1440, height: 940 },
    trace: 'retain-on-failure',
    launchOptions: existsSync(chrome) ? { executablePath: chrome } : {},
  },
  webServer: {
    command: 'node dist/scripts/start.js',
    url: baseURL + '/ready',
    timeout: 60000,
    env: {
      PORT: port,
      DATA_DIR: mkdtempSync(join(tmpdir(), 'patio-e2e-')),
      SEED_DEMO: 'true',
      DISPATCH_MS: '65',
      ADMIN_PASSWORD: '',
      WEBHOOK_URL: 'http://127.0.0.1:' + (Number(port) + 6) + '/webhook',
      LOG_LEVEL: 'error',
      NODE_NO_WARNINGS: '1',
    },
    gracefulShutdown: { signal: 'SIGTERM', timeout: 5000 },
  },
})
