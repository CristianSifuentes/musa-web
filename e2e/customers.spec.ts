import { expect, test } from '@playwright/test';
import { json, post, retire, row, unique, watchConsole } from './support';

const CUSTOMERS = '/api/customers/customers';
const TYPES = '/api/customers/customer-types';
watchConsole();

test('tipo de cliente: crear, editar, retirar y reactivar', async ({ page }) => {
  const name = unique('E2E-T');
  await page.goto('/customer-types/new');
  await page.getByLabel('Nombre').fill(name);
  await page.getByRole('button', { name: 'Guardar tipo de cliente' }).click();
  await page.getByLabel('Buscar').fill(name);
  await page.getByRole('link', { name: `Editar ${name}` }).click();
  await page.getByLabel('Descripción').fill('Compra al por mayor');
  await page.getByRole('button', { name: 'Guardar tipo de cliente' }).click();
  await page.getByLabel('Buscar').fill(name);
  await expect(row(page, name)).toContainText('Compra al por mayor');
  await retire(page, name);
  await page.getByLabel('Estado').selectOption('retired');
  await page.getByRole('button', { name: `Reactivar ${name}` }).click();
  await expect(page.getByText(`${name}: reactivado.`)).toBeVisible();
  await page.getByLabel('Estado').selectOption('active');
  await retire(page, name);
});

test('cliente: crear, buscar en el servidor, editar, retirar y reactivar', async ({ page }) => {
  const lastName = unique();
  await page.goto('/customers/new');
  await page.getByLabel('Nombre').fill('Ana');
  await page.getByLabel('Apellido').fill(lastName);
  await page.getByLabel('Correo').fill(`${lastName.toLowerCase()}@musa.test`);
  await page.getByLabel('País').selectOption({ label: 'México' });
  await page.getByLabel('Ciudad').fill('Puebla');
  await page.getByLabel('Tipo de cliente').selectOption({ label: 'Premium' });
  await page.getByRole('button', { name: 'Guardar cliente' }).click();
  await expect(page.getByText(`Ana ${lastName}: guardado.`)).toBeVisible();

  let searches = 0;
  page.on('request', (r) => (searches += r.url().includes('search=') ? 1 : 0));
  await page.getByLabel('Buscar').pressSequentially(`Ana ${lastName}`, { delay: 20 });
  await expect(page.getByText('1 cliente', { exact: true })).toBeVisible();
  expect(searches, 'una pausa al escribir, no una petición por tecla').toBeLessThan(4);
  await expect(row(page, lastName)).toContainText('Premium');
  await expect(row(page, lastName)).toContainText('México');

  await page.getByRole('link', { name: `Editar Ana ${lastName}` }).click();
  await expect(page.getByLabel('Teléfono')).toHaveValue('');
  await page.getByLabel('Teléfono').fill('2221234567');
  await page.getByLabel('Ciudad').fill('Cholula');
  await page.getByRole('button', { name: 'Guardar cliente' }).click();
  await page.goto(`/customers?q=${lastName}`);
  await expect(row(page, lastName)).toContainText('Cholula');
  await retire(page, `Ana ${lastName}`);
  await expect(page.getByText('Ningún cliente coincide')).toBeVisible();
  await page.getByLabel('Estado').selectOption('retired');
  await page.getByRole('button', { name: `Reactivar Ana ${lastName}` }).click();
  await expect(page.getByText(`Ana ${lastName}: reactivado.`)).toBeVisible();
  await page.getByLabel('Estado').selectOption('active');
  await retire(page, `Ana ${lastName}`);
});

test('los filtros y las páginas de clientes coinciden con lo que cuenta Musa', async ({
  page,
  request,
}) => {
  const total = async (query: string): Promise<number> =>
    (await json<{ total: number }>(request.get(`${CUSTOMERS}?${query}`))).total;
  await page.goto('/customers');
  await expect(page.getByText(`${await total('isActive=true')} clientes`)).toBeVisible();
  await expect(page.getByRole('row')).toHaveCount(21); // 20 y el encabezado
  await page.getByRole('button', { name: 'Siguiente' }).click();
  await expect(page).toHaveURL(/page=2/);
  await expect(page.getByText(/Página 2 de/)).toBeVisible();

  await page.getByLabel('Tipo').selectOption({ label: 'Premium' });
  await expect(page).not.toHaveURL(/page=/);
  await expect(
    page.getByText(`${await total('isActive=true&customerTypeId=2')} clientes`),
  ).toBeVisible();
  await page.reload();
  await expect(page.getByLabel('Tipo').locator('option:checked')).toHaveText('Premium');

  await page.goto('/customers?page=9999');
  await expect(page).not.toHaveURL(/9999/);
  await expect(page.getByRole('row').nth(1)).toBeVisible();
});

test('un tipo retirado se rechaza aunque el formulario ya estuviera abierto', async ({
  page,
  request,
}) => {
  const type = await post<{ customerTypeId: number }>(request, TYPES, { name: unique('E2E-T') });
  const lastName = unique();
  await page.goto('/customers/new');
  await page.getByLabel('Nombre').fill('Ana');
  await page.getByLabel('Apellido').fill(lastName);
  await page.getByLabel('Correo').fill(`${lastName.toLowerCase()}@musa.test`);
  await page.getByLabel('País').selectOption({ label: 'Perú' });
  await page.getByLabel('Ciudad').fill('Lima');
  await page.getByLabel('Tipo de cliente').selectOption({
    index: (await page.getByLabel('Tipo de cliente').locator('option').allTextContents()).findIndex(
      (t) => t.includes('E2E-T'),
    ),
  });
  await request.post(`${TYPES}/${type.customerTypeId}/retire`);
  await page.getByRole('button', { name: 'Guardar cliente' }).click();
  await expect(page.getByLabel('Tipo de cliente')).toHaveAccessibleDescription(/está retirado/);
  await expect(page.getByLabel('Tipo de cliente')).toBeFocused();
});

test('el nombre nuevo de un cliente se ve en los pedidos sin recargar la página', async ({
  page,
}) => {
  // Un cliente simulado: la prueba no crea ni cambia ninguno de verdad.
  const id = 900001;
  let customer = {
    customerId: id,
    firstName: 'Antes',
    lastName: 'Simulado',
    email: 'simulado@musa.test',
    phone: null,
    countryId: 1,
    city: 'Puebla',
    customerTypeId: 1,
    registeredOn: '2026-12-31',
    isActive: true,
  };
  await page.route(`**/api/customers/customers/${id}`, (route) => {
    if (route.request().method() === 'PUT')
      customer = { ...customer, ...(route.request().postDataJSON() as object) };
    return route.fulfill({ json: customer });
  });
  await page.route('**/api/customers/customers?*', (route) =>
    route.fulfill({ json: { items: [customer], total: 1, page: 1, pageSize: 20 } }),
  );
  await page.route('**/api/sales/orders?*', async (route) => {
    const list = (await (await route.fetch()).json()) as { items: object[] };
    const items = list.items.map((order) => ({ ...order, customerId: id }));
    return route.fulfill({ json: { ...list, items } });
  });
  // Por el menú, sin recargar: al recargar, el panel olvida los nombres y el fallo no se ve.
  const visit = (name: string) =>
    page.getByRole('navigation').getByRole('link', { name, exact: true }).click();

  await page.goto('/orders');
  await expect(page.getByRole('row').nth(1)).toContainText('Antes Simulado');
  await visit('Clientes');
  await page.getByRole('link', { name: 'Editar Antes Simulado' }).click();
  await page.getByLabel('Nombre').fill('Después');
  await page.getByRole('button', { name: 'Guardar cliente' }).click();
  await expect(page.getByText('Después Simulado: guardado.')).toBeVisible();
  await visit('Pedidos');
  await expect(page.getByRole('row').nth(1)).toContainText('Después Simulado');
});

test('los filtros ofrecen lo activo, y un enlace con algo retirado sigue filtrando', async ({
  page,
  request,
}) => {
  type Row = { name: string; isActive: boolean; customerTypeId: number };
  const types = await json<Row[]>(request.get(TYPES));
  const countries = await json<Row[]>(request.get('/api/organization/countries'));
  const active = (rows: Row[]) => rows.filter((r) => r.isActive).length + 1; // y «Todos»

  await page.goto('/customers');
  await expect(page.getByLabel('Tipo').locator('option')).toHaveCount(active(types));
  await expect(page.getByLabel('País').locator('option')).toHaveCount(active(countries));

  const retired = await post<Row>(request, TYPES, { name: unique('E2E-T') });
  await request.post(`${TYPES}/${retired.customerTypeId}/retire`);
  await page.goto(`/customers?type=${retired.customerTypeId}`);
  await expect(page.getByLabel('Tipo').locator('option:checked')).toHaveText(
    `${retired.name} (fuera de uso)`,
  );
  await expect(page.getByText('Ningún cliente coincide')).toBeVisible();
});
