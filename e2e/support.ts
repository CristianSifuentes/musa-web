import { APIRequestContext, APIResponse, expect, Page, Response, test } from '@playwright/test';

/** Vigila la consola en cada prueba: un error que nadie ve también es un fallo. */
export function watchConsole(): void {
  let problems: string[] = [];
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
}

export const row = (page: Page, text: string) => page.getByRole('row').filter({ hasText: text });

export const unique = (prefix = 'E2E') =>
  `${prefix}-${Date.now()}${Math.floor(Math.random() * 1000)}`;

/** Lo que responde Musa, con el tipo que la prueba espera. */
export const json = async <T>(response: Promise<APIResponse | Response>): Promise<T> =>
  (await (await response).json()) as T;

export async function post<T>(request: APIRequestContext, url: string, data: object): Promise<T> {
  const response = await request.post(url, { data });
  expect(response.status(), await response.text()).toBe(201);
  return (await response.json()) as T;
}

/** Retira desde la lista, con su confirmación. */
export async function retire(page: Page, name: string): Promise<void> {
  await page.getByRole('button', { name: `Retirar ${name}`, exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: `Retirar ${name}` }).click();
  await expect(dialog).toBeHidden();
}

export async function noHorizontalScroll(page: Page, paths: string[]): Promise<void> {
  await page.setViewportSize({ width: 360, height: 740 });
  for (const path of paths) {
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.getByText('Cargando')).toHaveCount(0);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
      path,
    ).toBeLessThanOrEqual(360);
  }
}
