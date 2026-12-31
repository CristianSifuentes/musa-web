import { expect, test } from '@playwright/test';
import { json, watchConsole } from './support';

const ORDERS = '/api/sales/orders';
interface Product {
  productId: number;
  productCode: string;
}
interface OrderPage {
  items: { orderId: number }[];
}
const open: number[] = [];
watchConsole();

test.afterAll(async ({ request }) => {
  for (const id of open)
    await request.post(`${ORDERS}/${id}/cancel`, { data: { reason: 'Prueba E2E' } });
});

test('en 1440 × 900 caben al menos 10 pedidos completos', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/orders');
  await expect(page.locator('tbody tr')).toHaveCount(20);
  const complete = await page
    .locator('tbody tr')
    .evaluateAll((rows) => rows.filter((r) => r.getBoundingClientRect().bottom <= innerHeight));
  expect(complete.length).toBeGreaterThanOrEqual(10);
});

test('lo último que se compró es la portada, y se lleva hasta pagado desde el inicio', async ({
  page,
  request,
}) => {
  const products = await json<Product[]>(request.get('/api/catalog/products'));
  const piece = products.find((p) => p.productCode === 'ILUS-101')!;
  const response = await request.post(ORDERS, {
    headers: { 'Idempotency-Key': crypto.randomUUID() },
    data: {
      customerId: 1,
      delivery: { street: 'Av. Arte 1', city: 'Lima', country: 'Perú' },
      lines: [{ productId: piece.productId, quantity: 1 }],
    },
  });
  expect(response.status(), await response.text()).toBe(201);
  const { orderId } = (await response.json()) as { orderId: number };
  open.push(orderId);
  // La lista de pedidos la llena Reportes por eventos: tarda unos segundos.
  await expect
    .poll(
      async () =>
        (await json<OrderPage>(request.get(`${ORDERS}?status=Created&pageSize=1`))).items[0]
          .orderId,
      { timeout: 20_000 },
    )
    .toBe(orderId);

  await page.goto('/');
  await expect(page.locator('figure img')).toHaveAttribute('src', '/pieces/ILUS-101.webp');
  await expect(page.getByRole('link', { name: `Abrir el pedido ${orderId}` })).toBeVisible();
  await page
    .getByRole('region', { name: 'Por cobrar' })
    .getByRole('link', { name: new RegExp(`${orderId}.*Plantas de patio`) })
    .click();

  const step = page.getByRole('list', { name: 'Avance' }).locator('[aria-current="step"]');
  await expect(step).toContainText('Creado');
  await page.getByRole('button', { name: 'Marcar como pagado' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Marcar como pagado' }).click();
  await expect(step).toContainText('Pagado');
});

test('todas las fotos del panel cargan, y sin foto se ven las iniciales', async ({ page }) => {
  await page.goto('/products?q=pint-10');
  await expect(page.locator('app-thumb img')).toHaveCount(4);
  await expect
    .poll(() =>
      page
        .locator('app-thumb img')
        .evaluateAll((all) => (all as HTMLImageElement[]).every((i) => i.naturalWidth > 0)),
    )
    .toBe(true);
  await page.goto('/products?q=pint-003');
  await expect(page.locator('app-thumb')).toHaveText('PI');
});

test('el tema elegido se recuerda, y lleva a la tienda en la Mac', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/');
  const theme = page.getByRole('button', { name: 'Tema oscuro' });
  await expect(theme).toHaveAttribute('aria-pressed', 'false');
  await theme.click();
  await page.reload();
  await expect(theme).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.getByRole('link', { name: /Ver la tienda/ })).toHaveAttribute(
    'href',
    'http://localhost:4300/',
  );
});

test('en el celular, el menú enseña dónde estás', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto('/');
  await page.getByRole('navigation', { name: 'Secciones' }).getByText('Países').click();
  await expect(page).toHaveURL(/countries/);
  await expect(
    page.getByRole('navigation', { name: 'Principal' }).getByText('Países'),
  ).toBeInViewport({ ratio: 1 });
});

test('el inicio solo enseña pedidos de la colección, y si Musa no responde lo dice', async ({
  page,
  request,
}) => {
  const products = await json<Product[]>(request.get('/api/catalog/products?includeInactive=true'));
  const asked: string[] = [];
  page.on('request', (r) => {
    if (r.url().includes(`${ORDERS}?`)) asked.push(r.url());
  });
  await page.goto('/');
  await expect(page.getByText('Cargando')).toHaveCount(0);
  expect(asked.length).toBe(2);
  for (const url of asked) {
    const codes = new URL(url).searchParams
      .getAll('productId')
      .map((id) => products.find((p) => p.productId === Number(id))?.productCode);
    expect(codes).toHaveLength(24);
    expect(codes).toContain('PINT-101');
  }
  await page.route('**/api/catalog/products**', (route) => route.fulfill({ status: 503 }));
  await page.goto('/');
  await expect(page.getByRole('alert')).toHaveCount(2, { timeout: 15_000 });
});
