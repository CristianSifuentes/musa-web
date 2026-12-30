import { APIRequestContext, expect, Page, test } from '@playwright/test';

const API = '/api/organization/countries';
const created: number[] = [];
let problems: string[] = [];

/** Un código libre: Musa no borra, así que otras corridas ya usaron algunos. */
async function freeCode(request: APIRequestContext): Promise<string> {
  const used = new Set(
    (await (await request.get(API)).json()).map((c: { countryCode: string }) => c.countryCode),
  );
  const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
  const free = letters.flatMap((a) => letters.map((b) => a + b)).filter((code) => !used.has(code));
  return free[Math.floor(Math.random() * free.length)];
}

async function newCountry(request: APIRequestContext) {
  const name = `E2E-${Date.now()}`;
  const response = await request.post(API, {
    data: { countryCode: await freeCode(request), name, continent: 'Prueba' },
  });
  expect(response.status()).toBe(201);
  const country = await response.json();
  created.push(country.countryId);
  return country as { countryId: number; countryCode: string; name: string };
}

const row = (page: Page, text: string) => page.getByRole('row').filter({ hasText: text });

test.beforeEach(({ page }) => {
  problems = [];
  page.on('pageerror', (e) => problems.push(e.message));
  page.on('console', (m) => {
    // El navegador anota por su cuenta cada 4xx: las pruebas de error los provocan a propósito.
    if (m.type() === 'error' && !m.text().startsWith('Failed to load resource'))
      problems.push(m.text());
  });
});
test.afterEach(() => expect(problems, 'errores en consola').toEqual([]));
test.afterAll(async ({ request }) => {
  for (const id of created) await request.post(`${API}/${id}/retire`);
});

test('crear, buscar, editar, retirar y reactivar un país', async ({ page, request }) => {
  const name = `E2E-${Date.now()}`;
  const code = await freeCode(request);
  await page.goto('/');
  await expect(page.getByText('en marcha')).toBeVisible();
  await page.getByRole('main').getByRole('link', { name: 'Países' }).click();
  await expect(page.getByRole('heading', { name: 'Países' })).toBeFocused();

  await page.getByRole('link', { name: 'Nuevo país' }).click();
  await page.getByLabel('Código').fill(code.toLowerCase());
  await page.getByLabel('Nombre').fill(name);
  await page.getByLabel('Continente').fill('Prueba');
  const response = page.waitForResponse(
    (r) => r.url().endsWith(API) && r.request().method() === 'POST',
  );
  await page.getByRole('button', { name: 'Guardar país' }).click();
  created.push((await (await response).json()).countryId);
  await expect(page.getByText(`${name}: guardado.`)).toBeVisible();

  await page.getByLabel('Buscar').fill(name.toLowerCase());
  await expect(page).toHaveURL(/q=e2e-/);
  await expect(row(page, name)).toContainText(code);

  await page.getByRole('link', { name: `Editar ${name}` }).click();
  await expect(page.getByLabel('Nombre')).toHaveValue(name);
  await page.getByLabel('Nombre').fill(`${name} bis`);
  await page.getByRole('button', { name: 'Guardar país' }).click();
  await page.getByLabel('Buscar').fill(`${name} bis`);
  await expect(row(page, `${name} bis`)).toContainText('Activo');

  await page.getByRole('button', { name: `Retirar ${name} bis` }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Cancelar' }).click();
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(row(page, `${name} bis`)).toBeVisible();
  await page.getByRole('button', { name: `Retirar ${name} bis` }).click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: `Retirar ${name} bis` })
    .click();
  await expect(page.getByText('Ningún país coincide')).toBeVisible();

  await page.getByLabel('Estado').selectOption('retired');
  await expect(row(page, `${name} bis`)).toContainText('Retirado');
  await page.getByRole('button', { name: `Reactivar ${name} bis` }).click();
  await expect(page.getByText(`${name} bis: reactivado.`)).toBeVisible();
});

test('los errores salen junto a su campo, también los del servidor', async ({ page, request }) => {
  const country = await newCountry(request);
  await page.goto('/countries/new');
  await page.getByRole('button', { name: 'Guardar país' }).click();
  await expect(page.getByLabel('Código')).toBeFocused();
  await expect(page.getByLabel('Código')).toHaveAccessibleDescription('Este campo es obligatorio.');

  await page.getByLabel('Código').fill(country.countryCode);
  await page.getByLabel('Nombre').fill('E2E-Repetido');
  await page.getByLabel('Continente').fill('Prueba');
  await page.getByRole('button', { name: 'Guardar país' }).click();
  await expect(page.getByRole('alert')).toContainText('el código de país es único');

  await page.route(`**${API}`, (route) =>
    route.request().method() === 'POST'
      ? route.fulfill({
          status: 400,
          json: { title: 'x', errors: { Name: ['Musa dice que no.'] } },
        })
      : route.fallback(),
  );
  await page.getByRole('button', { name: 'Guardar país' }).click();
  await expect(page.getByLabel('Nombre')).toHaveAccessibleDescription('Musa dice que no.');
});

test('un doble clic en guardar crea un solo país', async ({ page, request }) => {
  const name = `E2E-${Date.now()}`;
  let posts = 0;
  page.on('request', (r) => (posts += r.method() === 'POST' && r.url().endsWith(API) ? 1 : 0));
  await page.goto('/countries/new');
  await page.getByLabel('Código').fill(await freeCode(request));
  await page.getByLabel('Nombre').fill(name);
  await page.getByLabel('Continente').fill('Prueba');
  await page.getByRole('button', { name: 'Guardar país' }).dblclick();
  await expect(page.getByText(`${name}: guardado.`)).toBeVisible();
  const all: { countryId: number; name: string }[] = await (await request.get(API)).json();
  const mine = all.filter((c) => c.name === name);
  created.push(...mine.map((c) => c.countryId));
  expect(mine).toHaveLength(1);
  expect(posts).toBe(1);
});

test('avisa al salir con cambios y deja salir si se confirma', async ({ page }) => {
  await page.goto('/countries');
  await page.getByRole('link', { name: 'Nuevo país' }).click();
  await page.getByLabel('Nombre').fill('E2E-A medias');
  await page.getByRole('link', { name: 'Cancelar' }).click();
  await page.getByRole('button', { name: 'Seguir editando' }).click();
  await expect(page.getByLabel('Nombre')).toHaveValue('E2E-A medias');
  await page.getByRole('link', { name: 'Cancelar' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape'); // Escape también es «seguir editando»
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(page).toHaveURL(/countries\/new/);
  await page.getByRole('link', { name: 'Cancelar' }).click();
  await page.getByRole('button', { name: 'Salir sin guardar' }).click();
  await expect(page).toHaveURL(/countries$/);
});

test('los datos originales de SQLDeep se ven y no se editan', async ({ page }) => {
  await page.goto('/countries?q=argentina');
  await expect(row(page, 'Argentina')).toContainText('Solo lectura');
  await expect(page.getByRole('link', { name: 'Editar Argentina' })).toHaveCount(0);
  await page.goto('/countries/1/edit');
  await expect(page.getByText('dato original de SQLDeep')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Guardar país' })).toHaveCount(0);
});

test('la URL guarda la vista: ordenar, recargar y volver atrás', async ({ page }) => {
  await page.goto('/countries?status=all');
  await page.getByRole('button', { name: 'Código' }).click();
  await expect(page).toHaveURL(/sort=code/);
  await expect(page.getByRole('columnheader', { name: 'Código' })).toHaveAttribute(
    'aria-sort',
    'ascending',
  );
  await page.reload();
  await expect(page.getByLabel('Estado')).toHaveValue('all');
  await expect(page.getByRole('columnheader', { name: 'Código' })).toHaveAttribute(
    'aria-sort',
    'ascending',
  );
  await page.goBack();
  await expect(page).not.toHaveURL(/sort=/);
});

test('si Musa no responde lo dice, y al reintentar se recupera', async ({ page }) => {
  await page.route(`**${API}`, (route) => route.fulfill({ status: 503, body: '' }));
  await page.goto('/countries');
  await expect(page.getByRole('alert')).toContainText('Musa no responde');
  await page.unroute(`**${API}`);
  await page.getByRole('button', { name: 'Reintentar' }).click();
  await expect(row(page, 'Argentina')).toBeVisible();
});

test('a 360 px no hay desplazamiento horizontal, en claro y en oscuro', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  for (const path of ['/', '/countries', '/countries/new']) {
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.getByText('Cargando')).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      360,
    );
  }
  await page.goto('/countries');
  await expect(row(page, 'Argentina')).toBeVisible();
  await page.screenshot({ path: 'test-results/movil.png' });
  await page.setViewportSize({ width: 1100, height: 760 });
  await page.screenshot({ path: 'test-results/claro.png' });
  await page.getByRole('button', { name: 'Tema oscuro' }).click();
  await page.screenshot({ path: 'test-results/oscuro.png' });
  await page.reload();
  await expect(page.getByRole('button', { name: 'Tema claro' })).toBeVisible();
});
