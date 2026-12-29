import { defineConfig } from '@playwright/test'

const external = process.env.BASE_URL
const local = 'http://127.0.0.1:4174'

export default defineConfig({
  testDir: 'tests',
  testMatch: '**/*.spec.js',
  workers: 3,
  timeout: 35000,
  use: {
    baseURL: external || local,
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
  },
  webServer: external ? undefined : {
    command: 'node tools/server.js',
    env: { HOST: '127.0.0.1', PORT: '4174', HUGATTO_DATA_DIR: 'test-results/board' },
    url: local,
  },
  projects: [
    { name: 'chromium', use: { browserName: 'chromium', viewport: { width: 1366, height: 768 } } },
    { name: 'firefox', use: { browserName: 'firefox', viewport: { width: 1024, height: 768 } } },
    { name: 'mobile', use: {
      browserName: 'webkit', isMobile: true, hasTouch: true,
      deviceScaleFactor: 2, viewport: { width: 390, height: 844 },
    } },
    { name: 'landscape', use: {
      browserName: 'chromium', isMobile: true, hasTouch: true,
      deviceScaleFactor: 2, viewport: { width: 844, height: 390 },
    } },
  ],
})
