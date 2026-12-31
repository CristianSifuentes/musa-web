import AxeBuilder from '@axe-core/playwright';
import { expect, Page, test } from '@playwright/test';
import { watchConsole } from './support';

watchConsole();

const PAGES = [
  '/',
  '/orders',
  '/orders/new',
  '/orders/1',
  '/countries',
  '/countries/new',
  '/branches',
  '/branches/new',
  '/employees',
  '/employees/new',
  '/customers',
  '/customers/new',
  '/customer-types',
  '/customer-types/new',
  '/products',
  '/products/new',
  '/categories',
  '/categories/new',
  '/no-existe',
];

/** Reglas automáticas de WCAG 2.2 A y AA. No sustituyen probar con un lector de pantalla. */
async function violations(page: Page): Promise<string[]> {
  // El contraste se mide con las animaciones terminadas, que es lo que se lee.
  await page.evaluate(() => document.getAnimations().forEach((a) => a.finish()));
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  return violations.map(
    (v) =>
      `${v.id}: ${v.nodes
        .map((n) => n.target.join(' '))
        .slice(0, 3)
        .join(' · ')}`,
  );
}

async function settled(page: Page, path: string): Promise<void> {
  await page.goto(path);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.getByText(/Cargando|comprobando/)).toHaveCount(0);
}

for (const theme of ['light', 'dark'] as const)
  test(`axe no encuentra fallos en ninguna página, tema ${theme}`, async ({ page }) => {
    test.setTimeout(120_000);
    await page.addInitScript((t) => localStorage.setItem('musa.theme', t), theme);
    for (const path of PAGES) {
      await settled(page, path);
      expect.soft(await violations(page), path).toEqual([]);
    }
  });

test('axe tampoco los encuentra con errores, diálogo y avisos a la vista, ni en móvil', async ({
  page,
}) => {
  await settled(page, '/orders/new');
  await page.getByLabel(/De mostrador/).check();
  await page.getByRole('button', { name: 'Crear pedido' }).click();
  await expect(page.getByText('Añade al menos un producto.')).toBeVisible();
  expect.soft(await violations(page), 'pedido con errores').toEqual([]);

  await page.getByRole('link', { name: 'Cancelar' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  expect.soft(await violations(page), 'diálogo').toEqual([]);
  await page.getByRole('button', { name: 'Salir sin guardar' }).click();

  await page.setViewportSize({ width: 360, height: 740 });
  for (const path of ['/orders', '/customers', '/products/new']) {
    await settled(page, path);
    expect.soft(await violations(page), `${path} en móvil`).toEqual([]);
  }
});

test('se puede usar solo con el teclado', async ({ page }) => {
  await settled(page, '/countries');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Saltar al contenido' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('#main')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Nuevo país' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Nuevo país' })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByLabel('Código')).toBeFocused();
  await page.keyboard.type('Z');
  await page.keyboard.press('Enter');
  await expect(page.getByLabel('Código')).toBeFocused(); // el foco va al primer error
  await expect(page.getByLabel('Código')).toHaveAccessibleDescription(/dos letras/);

  // El diálogo atrapa el foco y lo devuelve al cerrarse.
  await page.getByRole('link', { name: 'Cancelar' }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: 'Seguir editando' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('link', { name: 'Cancelar' })).toBeFocused();
});
