import { APIRequestContext, expect, Page, test } from '@playwright/test';
import { json, noHorizontalScroll, post, row, unique, watchConsole } from './support';

const PRODUCTS = '/api/catalog/products';
const ORDERS = '/api/sales/orders';
interface OrderPage {
  items: { orderId: number }[];
  total: number;
}
const created: number[] = [];
const open: number[] = [];
watchConsole();

// No deja pedidos de prueba vivos ni productos a la venta.
test.afterAll(async ({ request }) => {
  for (const id of open)
    await request.post(`${ORDERS}/${id}/cancel`, { data: { reason: 'Prueba E2E' } });
  for (const id of created) await request.post(`${PRODUCTS}/${id}/retire`);
});

/** Un producto nuevo que Ventas ya conoce: su alta le llega por evento, y se comprueba en su copia, solo desde la prueba. */
async function newProduct(request: APIRequestContext, stock = 5, price = 12.5) {
  const name = unique();
  const { productId } = await post<{ productId: number }>(request, PRODUCTS, {
    productCode: name.slice(0, 20),
    name,
    categoryId: 1,
    price,
    stock,
  });
  created.push(productId);
  await expect
    .poll(
      async () =>
        (
          await request.get(`https://localhost:60350/api/sales/copies/products/${productId}`, {
            ignoreHTTPSErrors: true,
          })
        ).status(),
      { timeout: 20_000 },
    )
    .toBe(200);
  return { productId, name };
}

const stockOf = async (request: APIRequestContext, id: number): Promise<number> =>
  (await json<{ stock: number }>(request.get(`${PRODUCTS}/${id}`))).stock;

async function newOrder(request: APIRequestContext, productId: number) {
  const response = await request.post(ORDERS, {
    headers: { 'Idempotency-Key': crypto.randomUUID() },
    data: {
      customerId: 1,
      delivery: { street: 'Av. Arte 1', city: 'Lima', country: 'Perú' },
      lines: [{ productId, quantity: 1 }],
    },
  });
  expect(response.status(), await response.text()).toBe(201);
  const order = (await response.json()) as { orderId: number };
  open.push(order.orderId);
  return order.orderId;
}

async function fillOnline(page: Page, product: string, quantity = 1) {
  await page.goto('/orders/new');
  await page.getByLabel('Buscar cliente').fill('martín.garcía1@');
  await expect(page.getByLabel('Cliente', { exact: true }).locator('option')).toHaveCount(2);
  await page.getByLabel('Cliente', { exact: true }).selectOption({ index: 1 });
  await addProduct(page, product);
  await page.getByLabel('Cantidad').fill(String(quantity));
  await page.getByLabel('Calle y número').fill('Av. Arte 1');
  await page.getByRole('textbox', { name: 'Ciudad' }).fill('Puebla');
  await page.getByRole('textbox', { name: 'País' }).fill('México');
}

async function addProduct(page: Page, name: string) {
  await page.getByLabel('Buscar producto').fill(name);
  await expect(page.locator('#product option')).toHaveCount(2);
  await page.locator('#product').selectOption({ index: 1 });
}

async function orderIdFromUrl(page: Page): Promise<number> {
  await expect(page).toHaveURL(/orders\/\d+$/, { timeout: 20_000 });
  const id = Number(page.url().split('/').at(-1));
  open.push(id);
  return id;
}

const confirmDialog = async (page: Page, name: string) => {
  await page.getByRole('dialog').getByRole('button', { name, exact: true }).click();
  await expect(page.getByRole('dialog')).toBeHidden();
};

test('pedido en línea: crear, pagar, despachar y completar', async ({ page, request }) => {
  const product = await newProduct(request);
  await fillOnline(page, product.name, 2);
  await expect(page.getByText('Total estimado: 25.00')).toBeVisible();
  await page.getByRole('button', { name: 'Crear pedido' }).click();
  const id = await orderIdFromUrl(page);
  await expect(page.getByRole('row', { name: /Total/ })).toContainText('25.00');
  await expect(page.getByText('Martín García')).toBeVisible();
  await expect(page.getByRole('cell', { name: product.name })).toBeVisible();
  expect(await stockOf(request, product.productId)).toBe(3);

  await expect(page.getByRole('button', { name: 'Despachar' })).toHaveCount(0); // sin pagar no se despacha
  await page.getByRole('button', { name: 'Marcar como pagado' }).click();
  await confirmDialog(page, 'Marcar como pagado');
  await expect(page.getByText(`Pedido ${id}: pagado.`)).toBeVisible();

  await page.getByRole('button', { name: 'Despachar' }).click();
  await expect(page.getByLabel('Número de guía')).toHaveAccessibleDescription(
    'Este campo es obligatorio.',
  );
  await page.getByLabel('Número de guía').fill('GUIA-1');
  await page.getByRole('button', { name: 'Despachar' }).click();
  await confirmDialog(page, 'Despachar');
  await expect(page.getByRole('button', { name: 'Cancelar pedido' })).toHaveCount(0); // despachado ya no se cancela
  await expect(page.getByText('GUIA-1')).toBeVisible();

  await page.getByRole('button', { name: 'Marcar como completado' }).click();
  await confirmDialog(page, 'Marcar como completado');
  await expect(page.getByText('Este pedido ya terminó')).toBeVisible();
  const finished = await json<{ status: string }>(request.get(`${ORDERS}/${id}`));
  expect(finished.status).toBe('Completed');
});

test('pedido de mostrador: sucursal y empleado, sin dirección; al cancelar vuelve el stock', async ({
  page,
  request,
}) => {
  const product = await newProduct(request);
  await page.goto('/orders/new');
  await page.getByLabel(/De mostrador/).check();
  await page.getByRole('button', { name: 'Crear pedido' }).click();
  await expect(page.getByLabel('Sucursal', { exact: true })).toHaveAccessibleDescription(
    'Este campo es obligatorio.',
  );
  await expect(page.getByText('Añade al menos un producto.')).toBeVisible();
  await expect(page.getByLabel('Calle y número')).toHaveCount(0);

  await page.getByLabel('Sucursal', { exact: true }).selectOption({ label: 'Sucursal Quito' });
  await page.getByLabel('Empleado', { exact: true }).selectOption({ index: 1 });
  await page.getByLabel('Cliente', { exact: true }).selectOption({ index: 1 });
  await addProduct(page, product.name);
  await page.getByRole('button', { name: 'Crear pedido' }).click();
  const id = await orderIdFromUrl(page);
  await expect(page.getByText('Sucursal Quito')).toBeVisible();
  expect(await (await request.get(`${ORDERS}/${id}`)).json()).toMatchObject({
    delivery: null,
    status: 'Created',
  });

  await page.getByLabel('Motivo de la cancelación').fill('El cliente se arrepintió');
  await page.getByRole('button', { name: 'Cancelar pedido' }).click();
  await confirmDialog(page, 'No cancelar');
  await page.getByRole('button', { name: 'Cancelar pedido' }).click();
  await confirmDialog(page, 'Cancelar pedido');
  await expect(page.getByText('El cliente se arrepintió')).toBeVisible();
  await expect.poll(() => stockOf(request, product.productId), { timeout: 20_000 }).toBe(5);
});

test('W1 · un doble clic crea un solo pedido', async ({ page, request }) => {
  const product = await newProduct(request);
  let posts = 0;
  page.on('request', (r) => (posts += r.method() === 'POST' && r.url().endsWith(ORDERS) ? 1 : 0));
  await fillOnline(page, product.name);
  await page.getByRole('button', { name: 'Crear pedido' }).dblclick();
  await orderIdFromUrl(page);
  expect(posts).toBe(1);
  expect(await stockOf(request, product.productId)).toBe(4);
});

test('W1 · si se corta la red después de crearlo, reintentar devuelve el mismo pedido', async ({
  page,
  request,
}) => {
  const product = await newProduct(request);
  const keys: string[] = [];
  let lostId = 0;
  await page.route(`**${ORDERS}`, async (route) => {
    keys.push(route.request().headers()['idempotency-key']);
    if (keys.length > 1) return route.continue();
    lostId = (await json<{ orderId: number }>(route.fetch())).orderId; // Musa lo crea…
    return route.abort('connectionreset'); // …y la respuesta se pierde
  });
  await fillOnline(page, product.name);
  await page.getByRole('button', { name: 'Crear pedido' }).click();
  await expect(page.getByRole('alert')).toContainText('no se duplicará');
  await page.getByRole('button', { name: 'Crear pedido' }).click();
  expect(await orderIdFromUrl(page)).toBe(lostId);
  expect(keys[1]).toBe(keys[0]);
  expect(await stockOf(request, product.productId)).toBe(4);
});

test('sin stock se explica, no se crea nada y corregir la cantidad funciona', async ({
  page,
  request,
}) => {
  const product = await newProduct(request, 2);
  await fillOnline(page, product.name, 3);
  await expect(page.getByText('Solo quedan 2')).toBeVisible();
  await page.getByRole('button', { name: 'Crear pedido' }).click();
  await expect(page.getByRole('alert')).toBeVisible();
  await expect(page).toHaveURL(/orders\/new/);
  expect(await stockOf(request, product.productId)).toBe(2);
  await page.getByLabel('Cantidad').fill('2');
  await page.getByRole('button', { name: 'Crear pedido' }).click();
  await orderIdFromUrl(page);
  expect(await stockOf(request, product.productId)).toBe(0);
});

test('si otra persona ya cambió el pedido, se explica y se ve su estado real', async ({
  page,
  request,
}) => {
  const product = await newProduct(request);
  const id = await newOrder(request, product.productId);
  await page.goto(`/orders/${id}`);
  await page.getByRole('button', { name: 'Marcar como pagado' }).click();
  await request.post(`${ORDERS}/${id}/cancel`, { data: { reason: 'Otra persona' } });
  await confirmDialog(page, 'Marcar como pagado');
  await expect(page.getByRole('alert')).toContainText('Cancelled');
  await expect(page.getByText('Este pedido ya terminó')).toBeVisible();
  await expect(page.getByText('Otra persona')).toBeVisible();
});

test('la lista filtra, pagina y cuenta lo mismo que Musa', async ({ page, request }) => {
  const product = await newProduct(request);
  const id = await newOrder(request, product.productId);
  await request.post(`${ORDERS}/${id}/cancel`, { data: {} });
  await expect
    .poll(
      async () =>
        (await json<OrderPage>(request.get(`${ORDERS}?status=Cancelled&pageSize=1`))).items[0]
          .orderId,
      { timeout: 20_000 },
    )
    .toBe(id);
  await page.goto('/orders');
  await page.getByLabel('Estado').selectOption({ label: 'Cancelado' });
  await expect(page).toHaveURL(/status=Cancelled/);
  await expect(row(page, String(id))).toContainText('Cancelado');
  await expect(row(page, String(id))).toContainText('Martín García'); // el nombre, no el id
  const { total } = await json<OrderPage>(request.get(`${ORDERS}?status=Cancelled&pageSize=1`));
  await expect(page.getByText(`${total.toLocaleString('es-MX')} pedidos`)).toBeVisible();
  await page.getByRole('button', { name: 'Siguiente' }).click();
  await expect(page.getByText(/Página 2 de/)).toBeVisible();
  await page.goto('/orders?from=2026-12-31&to=2026-12-01');
  await expect(page.getByRole('alert')).toContainText('no puede ser posterior');
  await page.goto('/orders?to=2020-01-01');
  await expect(page.getByText('Ningún pedido coincide')).toBeVisible();
});

test('los productos de SQLDeep no se venden desde aquí, y su historial se explica', async ({
  page,
  request,
}) => {
  const original = await json<{ name: string }>(request.get(`${PRODUCTS}/1`));
  await page.goto('/orders/new');
  await page.getByLabel('Buscar producto').fill(original.name);
  await expect(page.locator('#product option', { hasText: original.name })).toHaveCount(0);
  await page.goto('/orders/1');
  await expect(page.getByText('solo están en Reportes')).toBeVisible();
});

test('a 360 px nada se sale de la pantalla', async ({ page, request }) => {
  const product = await newProduct(request);
  const id = await newOrder(request, product.productId);
  await noHorizontalScroll(page, ['/orders', '/orders/new', `/orders/${id}`]);
  await page.setViewportSize({ width: 1150, height: 1000 });
  await page.goto(`/orders/${id}`);
  await page.getByRole('cell', { name: product.name }).waitFor();
  await page.screenshot({ path: 'test-results/pedido.png' });
  await fillOnline(page, product.name, 2);
  await page.screenshot({ path: 'test-results/pedido-nuevo.png', fullPage: true });
  await page.goto('/orders');
  await page.getByRole('row').nth(5).waitFor();
  await page.waitForTimeout(400);
  await page.screenshot({ path: 'test-results/pedidos.png' });
});
