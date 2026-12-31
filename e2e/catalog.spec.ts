import { APIRequestContext, expect, test } from '@playwright/test';
import { json, noHorizontalScroll, post, retire, row, unique, watchConsole } from './support';

const PRODUCTS = '/api/catalog/products';
const CATEGORIES = '/api/catalog/categories';
const created: number[] = [];
watchConsole();
test.afterAll(async ({ request }) => {
  for (const id of created) await request.post(`${PRODUCTS}/${id}/retire`);
});

async function newProduct(request: APIRequestContext, more: object = {}) {
  const name = unique();
  const product = await post<{ productId: number; productCode: string }>(request, PRODUCTS, {
    productCode: name.slice(0, 20),
    name,
    categoryId: 1,
    price: 10,
    stock: 5,
    ...more,
  });
  created.push(product.productId);
  return { ...product, name };
}

test('categoría: crear, editar, retirar y reactivar', async ({ page }) => {
  const name = unique('E2E-C');
  await page.goto('/categories/new');
  await page.getByLabel('Nombre').fill(name);
  await page.getByRole('button', { name: 'Guardar categoría' }).click();
  await page.getByLabel('Buscar').fill(name);
  await page.getByRole('link', { name: `Editar ${name}` }).click();
  await page.getByLabel('Descripción').fill('Piezas únicas');
  await page.getByRole('button', { name: 'Guardar categoría' }).click();
  await page.getByLabel('Buscar').fill(name);
  await expect(row(page, name)).toContainText('Piezas únicas');
  await retire(page, name);
  await page.getByLabel('Estado').selectOption('retired');
  await expect(row(page, name)).toContainText('Retirada');
  await page.getByRole('button', { name: `Reactivar ${name}` }).click();
  await expect(page.getByText(`${name}: reactivada.`)).toBeVisible();
  await page.getByLabel('Estado').selectOption('active');
  await retire(page, name);
});

test('producto: crear, editar, precio, stock, retirar y reactivar', async ({ page, request }) => {
  const name = unique();
  await page.goto('/products/new');
  await page.getByLabel('Código').fill(name.slice(0, 20));
  await page.getByLabel('Categoría').selectOption({ label: 'Pintura' });
  await page.getByLabel('Nombre').fill(name);
  await page.getByLabel('Precio').fill('1234.567');
  await page.getByLabel('Stock inicial').fill('-1');
  await page.getByRole('button', { name: 'Guardar producto' }).click();
  await expect(page.getByLabel('Precio')).toHaveAccessibleDescription(/dos decimales/);
  await expect(page.getByLabel('Stock inicial')).toHaveAccessibleDescription(
    'No puede ser negativo.',
  );
  await page.getByLabel('Precio').fill('1234.5');
  await page.getByLabel('Stock inicial').fill('5');
  const response = page.waitForResponse(
    (r) => r.url().endsWith(PRODUCTS) && r.request().method() === 'POST',
  );
  await page.getByRole('button', { name: 'Guardar producto' }).click();
  const id = (await json<{ productId: number }>(response)).productId;
  created.push(id);

  await page.getByLabel('Buscar').fill(name);
  await expect(row(page, name)).toContainText('1,234.50');
  await expect(row(page, name)).toContainText('Pintura');
  await page.getByRole('link', { name: `Editar ${name}` }).click();

  await page.getByLabel('Precio nuevo').fill('99.9');
  await page.getByRole('button', { name: 'Cambiar precio' }).click();
  await expect(page.getByText(`${name}: precio cambiado a 99.90.`)).toBeVisible();
  await expect(page.getByLabel('Precio nuevo')).toHaveValue('');

  await page.getByLabel('Unidades que entran o salen').fill('-2');
  await expect(page.getByText('Quedarían 3')).toBeVisible();
  await page.getByRole('button', { name: 'Ajustar stock' }).click();
  await expect(page.getByLabel('Motivo')).toHaveAccessibleDescription('Este campo es obligatorio.');
  await page.getByLabel('Motivo').fill('Rotura');
  await page.getByRole('button', { name: 'Ajustar stock' }).click();
  await expect(page.getByText(`${name}: el stock queda en 3.`)).toBeVisible();
  await expect(page.getByRole('region', { name: 'Últimos ajustes' })).toContainText(
    /-2 Rotura.*de 5 a 3/,
  );

  // Editar los detalles no toca ni el precio ni el stock.
  await page.getByLabel('Descripción').fill('Óleo sobre tela');
  await page.getByRole('button', { name: 'Guardar producto' }).click();
  await expect(page).toHaveURL(/products$/); // el aviso del alta sigue a la vista: no sirve de señal
  expect(await (await request.get(`${PRODUCTS}/${id}`)).json()).toMatchObject({
    price: 99.9,
    stock: 3,
    description: 'Óleo sobre tela',
  });

  await page.goto(`/products?q=${name}`);
  await retire(page, name);
  await expect(page.getByText('Ningún producto coincide')).toBeVisible();
  await page.getByLabel('Estado').selectOption('retired');
  await page.getByRole('button', { name: `Reactivar ${name}` }).click();
  await expect(page.getByText(`${name}: reactivado.`)).toBeVisible();
});

test('si el stock cambió mientras tanto, manda Musa', async ({ page, request }) => {
  const product = await newProduct(request);
  await page.goto(`/products/${product.productId}/edit`);
  await page.getByLabel('Unidades que entran o salen').fill('-4');
  await page.getByLabel('Motivo').fill('Prueba');
  await request.put(`${PRODUCTS}/${product.productId}/stock`, {
    data: { delta: -3, reason: 'Otra persona' },
  });
  await page.getByRole('button', { name: 'Ajustar stock' }).click();
  await expect(page.getByLabel('Unidades que entran o salen')).toHaveAccessibleDescription(
    /no puede ser negativo/,
  );
  await expect(page.locator('app-product-stock-form')).toContainText('Actual: 2'); // y enseña el de verdad
});

test('un doble clic en ajustar stock ajusta una sola vez', async ({ page, request }) => {
  const product = await newProduct(request);
  await page.goto(`/products/${product.productId}/edit`);
  await page.getByLabel('Unidades que entran o salen').fill('1');
  await page.getByLabel('Motivo').fill('Entrada');
  await page.getByRole('button', { name: 'Ajustar stock' }).dblclick();
  await expect(page.getByText(`${product.name}: el stock queda en 6.`)).toBeVisible();
  const now = await json<{ stock: number }>(request.get(`${PRODUCTS}/${product.productId}`));
  expect(now.stock).toBe(6);
});

test('un código repetido se explica, y un precio a medias avisa al salir', async ({
  page,
  request,
}) => {
  const product = await newProduct(request);
  await page.goto('/products/new');
  await page.getByLabel('Código').fill(product.productCode);
  await page.getByLabel('Categoría').selectOption({ label: 'Pintura' });
  await page.getByLabel('Nombre').fill('E2E-Repetido');
  await page.getByLabel('Precio').fill('1');
  await page.getByLabel('Stock inicial').fill('0');
  await page.getByRole('button', { name: 'Guardar producto' }).click();
  await expect(page.getByRole('alert')).toContainText('Ya existe un producto con ese código');

  await page.goto(`/products/${product.productId}/edit`);
  await page.getByLabel('Precio nuevo').fill('7');
  await page.getByRole('link', { name: 'Cancelar' }).click();
  await expect(page.getByRole('dialog')).toContainText('¿Salir sin guardar?');
  await page.getByRole('button', { name: 'Seguir editando' }).click();
  await expect(page.getByLabel('Precio nuevo')).toHaveValue('7');
});

test('una categoría retirada no se ofrece en altas y se conserva donde ya estaba', async ({
  page,
  request,
}) => {
  const name = unique('E2E-C');
  const category = await post<{ categoryId: number }>(request, CATEGORIES, { name });
  const product = await newProduct(request, { categoryId: category.categoryId });
  await request.post(`${CATEGORIES}/${category.categoryId}/retire`);
  await page.goto('/products/new');
  await expect(page.getByLabel('Categoría').locator('option', { hasText: 'Pintura' })).toHaveCount(
    1,
  );
  await expect(page.getByLabel('Categoría').locator('option', { hasText: name })).toHaveCount(0);
  await page.goto(`/products/${product.productId}/edit`);
  await expect(page.getByLabel('Categoría').locator('option:checked')).toHaveText(
    `${name} (fuera de uso)`,
  );
  await page.getByLabel('Descripción').fill('Se puede editar');
  await page.getByRole('button', { name: 'Guardar producto' }).click();
  await expect(page.getByText(`${product.name}: guardado.`)).toBeVisible();
});

test('filtrar por categoría y ordenar por precio, con SQLDeep de solo lectura', async ({
  page,
  request,
}) => {
  const all = await json<{ categoryId: number; isActive: boolean }[]>(request.get(PRODUCTS));
  await page.goto('/products?category=2&sort=-price');
  const expected = all.filter((p) => p.categoryId === 2).length;
  await expect(
    page.getByText(`${expected} ${expected === 1 ? 'producto' : 'productos'}`, { exact: true }),
  ).toBeVisible();
  const prices = (await page.locator('td[data-label="Precio"]').allTextContents()).map((t) =>
    Number(t.replace(/,/g, '')),
  );
  expect(prices).toEqual([...prices].sort((a, b) => b - a));
  for (const path of ['/products/39/edit', '/categories/8/edit']) {
    await page.goto(path);
    await expect(page.getByText('dato original de SQLDeep'), path).toBeVisible();
    await expect(page.getByRole('button', { name: /Guardar|Cambiar|Ajustar/ })).toHaveCount(0);
  }
});

test('a 360 px nada se sale de la pantalla', async ({ page, request }) => {
  const product = await newProduct(request);
  await noHorizontalScroll(page, [
    '/products',
    '/products/new',
    `/products/${product.productId}/edit`,
    '/categories',
  ]);
  await page.setViewportSize({ width: 1150, height: 760 });
  await page.goto(`/products/${product.productId}/edit`);
  await page.getByLabel('Precio nuevo').waitFor();
  await page.screenshot({ path: 'test-results/producto.png' });
});

test('un número a medio escribir se explica, y las flechas no bajan de cero', async ({ page }) => {
  await page.goto('/products/new');
  const price = page.getByLabel('Precio');
  await price.pressSequentially('1e');
  await price.blur();
  await expect(price).toHaveAttribute('aria-invalid', 'true');
  await expect(price).toHaveAccessibleDescription('El valor no es válido.');
  await price.fill('0');
  await price.press('ArrowDown');
  await expect(price).toHaveValue('0');
  await price.fill('10.255');
  await price.blur();
  await expect(price).toHaveAccessibleDescription('El precio lleva como máximo dos decimales.');
  await price.fill('-1');
  await price.blur();
  await expect(price).toHaveAccessibleDescription('No puede ser negativo.');
});
