import { defineConfig } from '@playwright/test';

/** Contra Musa real: hay que tenerla levantada (tools/verificacion/levantar.sh). Usa el Chrome instalado. */
export default defineConfig({
  testDir: 'e2e',
  workers: 1,
  forbidOnly: !!process.env['CI'],
  reporter: 'list',
  use: {
    baseURL: 'http://localhost:4200',
    channel: 'chrome',
    locale: 'es-MX',
    trace: 'retain-on-failure',
  },
  webServer: {
    command: 'npm start',
    url: 'http://localhost:4200',
    reuseExistingServer: true,
    timeout: 120_000,
  },
});
