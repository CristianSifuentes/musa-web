import { defineConfig } from '@playwright/test';
import { STATE } from './e2e/global-setup';

/** Contra Musa real: hay que tenerla levantada (tools/verificacion/levantar.sh). Usa el Chrome instalado. */
const url = process.env['E2E_URL'] ?? 'http://localhost:4200';
/** E2E_OUTSIDE=1: como si viniera de fuera de la Mac. Musa aplica su puerta exterior (D34). */
const outside = process.env['E2E_OUTSIDE'] === '1';

export default defineConfig({
  testDir: 'e2e',
  globalSetup: './e2e/global-setup.ts',
  workers: 1,
  forbidOnly: !!process.env['CI'],
  reporter: 'list',
  use: {
    baseURL: url,
    storageState: outside ? STATE : undefined,
    ignoreHTTPSErrors: true, // el certificado de desarrollo de .NET
    extraHTTPHeaders: outside ? { 'X-Forwarded-For': '203.0.113.9' } : {},
    channel: 'chrome',
    locale: 'es-MX',
    trace: 'retain-on-failure',
  },
  webServer: process.env['E2E_URL']
    ? undefined
    : {
        command: 'npm start',
        url,
        reuseExistingServer: true,
        timeout: 120_000,
      },
});
