import { request } from '@playwright/test';
import { existsSync, readFileSync } from 'node:fs';

export const STATE = 'test-results/.acceso.json';

/** Desde fuera, Musa pide un código (D35): se entra una vez, como un invitado, y las pruebas reutilizan el pase. */
export default async function globalSetup(): Promise<void> {
  if (process.env['E2E_OUTSIDE'] !== '1') return;
  const env = process.env['MUSA_ENV'] ?? '../../NET/Musa/.env';
  const code =
    process.env['MUSA_CODIGO_ACCESO'] ??
    (existsSync(env)
      ? /^MUSA_CODIGO_ACCESO=(.+)$/m.exec(readFileSync(env, 'utf8'))?.[1]
      : undefined);
  if (!code)
    throw new Error('Falta el código de acceso: MUSA_CODIGO_ACCESO, o el .env de Musa en MUSA_ENV');
  const context = await request.newContext({
    baseURL: process.env['E2E_URL'],
    ignoreHTTPSErrors: true,
    extraHTTPHeaders: { 'X-Forwarded-For': '203.0.113.9' },
  });
  const response = await context.post('/entrar', { form: { codigo: code } });
  if (!response.ok()) throw new Error(`El código no abrió la puerta (HTTP ${response.status()})`);
  await context.storageState({ path: STATE });
  await context.dispose();
}
