import { expect, test } from '@playwright/test';
import { retire, unique, watchConsole } from './support';

watchConsole();

// Reintentar es seguro y siempre envía (D54): nadie tiene que cambiar algo que está bien para que el botón vuelva a servir.
test('un maestro se reintenta sin editar nada, tras una caída y tras un rechazo de un campo', async ({
  page,
}) => {
  let sent = 0;
  await page.route('**/api/organization/branches', async (route) => {
    if (route.request().method() !== 'POST') return route.continue();
    sent++;
    if (sent === 1) return route.fulfill({ status: 503 });
    if (sent === 2)
      return route.fulfill({ status: 400, json: { errors: { City: ['No la conocemos.'] } } });
    return route.continue();
  });
  await page.goto('/branches/new');
  const save = page.getByRole('button', { name: 'Guardar sucursal' });
  const [name, city] = [page.getByLabel('Nombre'), page.getByLabel('Ciudad')];

  await save.click();
  await expect(name).toBeFocused(); // el foco va al primer error
  await expect(page.getByLabel('País')).toHaveAccessibleDescription('Este campo es obligatorio.');
  await name.fill('x'.repeat(101));
  await expect(name).toHaveAccessibleDescription('Tiene como máximo 100 caracteres.');
  expect(sent).toBe(0);

  const branch = unique();
  await name.fill(branch);
  await page.getByLabel('País').selectOption({ label: 'Perú' });
  await city.fill('Piura');
  await page.getByLabel('Dirección').fill('Av. Arte 1');
  await save.click();
  await expect(page.getByRole('alert')).toContainText('Musa no responde');
  await save.click();
  await expect(city).toHaveAccessibleDescription('No la conocemos.');
  await expect(city).toBeFocused();

  const request = page.waitForRequest((r) => r.method() === 'POST');
  await save.click();
  // Lo elegido en la lista viaja como número.
  expect((await request).postDataJSON()).toMatchObject({ name: branch, countryId: 3 });
  await expect(page.getByText(`${branch}: guardado.`)).toBeVisible();
  expect(sent).toBe(3);
  await page.getByRole('searchbox').fill(branch);
  await retire(page, branch);
});
