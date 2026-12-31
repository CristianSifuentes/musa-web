import { expect, Page, test } from '@playwright/test';
import { watchConsole } from './support';

watchConsole();

// Los rincones del pedido nuevo: lo que cambia al cambiar otra cosa. Ninguna de estas pruebas crea un pedido.
const add = async (page: Page, name: string) => {
  await page.getByLabel('Buscar producto').fill(name);
  await expect(page.locator('#product option')).toHaveCount(2);
  await page.locator('#product').selectOption({ index: 1 });
};
const line = (page: Page, name: string) => page.getByRole('group', { name });
const create = (page: Page) => page.getByRole('button', { name: 'Crear pedido' });
const review = (page: Page) => page.getByRole('group', { name: 'Revisar' });

test.beforeEach(({ page }) => page.goto('/orders/new'));

test('cada línea conserva su cantidad al quitar otra, y el total la sigue', async ({ page }) => {
  await add(page, 'Colibrí negro');
  await add(page, 'Plantas de patio');
  await add(page, 'Ciudad de agua');
  await line(page, 'Plantas de patio').getByLabel('Cantidad').fill('2');
  await line(page, 'Ciudad de agua').getByLabel('Cantidad').fill('3');
  await expect(page.getByText('Total estimado: 322.00')).toBeVisible(); // 120 + 2 × 38 + 3 × 42
  await page.getByRole('button', { name: 'Quitar Colibrí negro' }).click();
  await expect(line(page, 'Plantas de patio').getByLabel('Cantidad')).toHaveValue('2');
  await expect(line(page, 'Ciudad de agua').getByLabel('Cantidad')).toHaveValue('3');
  await expect(page.getByText('Total estimado: 202.00')).toBeVisible();
  await expect(review(page).getByRole('listitem')).toHaveText([
    /2 × Plantas de patio.*76\.00/s,
    /3 × Ciudad de agua.*126\.00/s,
  ]);
  // Lo quitado se puede volver a añadir, y empieza de nuevo.
  await add(page, 'Colibrí negro');
  await expect(line(page, 'Colibrí negro').getByLabel('Cantidad')).toHaveValue('1');
});

test('la cantidad se comprueba con sus mensajes, y avisar no impide', async ({ page }) => {
  await add(page, 'Horizonte'); // quedan 2
  const quantity = line(page, 'Horizonte').getByLabel('Cantidad');
  for (const [value, message] of [
    ['', 'Este campo es obligatorio.'],
    ['1.5', 'Tiene que ser un número entero.'],
    ['0', 'La cantidad es de 1 o más.'],
  ]) {
    await quantity.fill(value);
    await quantity.blur();
    await expect(quantity).toHaveAccessibleDescription(message);
  }
  await quantity.fill('5');
  await expect(quantity).toHaveAccessibleDescription('Solo quedan 2');
  await expect(quantity).not.toHaveAttribute('aria-invalid', 'true');
});

test('lo que no aplica al tipo de pedido no se pide', async ({ page }) => {
  await create(page).click();
  await expect(page.getByLabel('Cliente', { exact: true })).toBeFocused();
  await expect(page.getByLabel('Calle y número')).toHaveAttribute('aria-invalid', 'true');

  await page.getByLabel(/De mostrador/).check();
  await expect(page.getByLabel('Calle y número')).toHaveCount(0);
  await create(page).click();
  await expect(page.getByLabel('Sucursal', { exact: true })).toBeFocused();
  await expect(page.getByLabel('Empleado', { exact: true })).toHaveAttribute(
    'aria-invalid',
    'true',
  );

  // Un mostrador también puede enviar: entonces la dirección sí hace falta.
  await page.getByLabel('Enviarlo a una dirección').check();
  await expect(page.getByLabel('Calle y número')).toBeVisible();
  await page.getByLabel('Enviarlo a una dirección').uncheck();

  await page.getByLabel(/En línea/).check();
  await expect(page.getByLabel('Sucursal', { exact: true })).toHaveCount(0);
});

test('cambiar de sucursal vuelve a pedir el empleado', async ({ page }) => {
  await page.getByLabel(/De mostrador/).check();
  const [branch, employee] = [
    page.getByLabel('Sucursal', { exact: true }),
    page.getByLabel('Empleado', { exact: true }),
  ];
  await branch.selectOption({ label: 'Sucursal Quito' });
  await employee.selectOption({ index: 1 });
  const quito = await employee.locator('option').allTextContents();
  await branch.selectOption({ index: 1 });
  await expect(employee.locator('option:checked')).toHaveText('Elige un empleado');
  expect(await employee.locator('option').allTextContents()).not.toEqual(quito);
});

test('el cliente elegido sigue ahí aunque se busque otra cosa', async ({ page }) => {
  const customer = page.getByLabel('Cliente', { exact: true });
  await page.getByLabel('Buscar cliente').fill('martín.garcía1@');
  await expect(customer.locator('option')).toHaveCount(2);
  await customer.selectOption({ index: 1 });
  await page.getByLabel('Buscar cliente').fill('florencia');
  await expect(customer.locator('option', { hasText: 'Florencia' }).first()).toBeAttached();
  await expect(customer.locator('option:checked')).toContainText('Martín García');
});

test('añadir un producto ya cuenta como cambio al salir', async ({ page }) => {
  await add(page, 'Colibrí negro');
  await page.getByRole('link', { name: 'Cancelar' }).click();
  await expect(page.getByRole('dialog')).toContainText('¿Salir sin guardar?');
  await page.getByRole('button', { name: 'Seguir editando' }).click();
  await expect(line(page, 'Colibrí negro')).toBeVisible();
});

test('un rechazo de un campo se ve en él, y se reenvía sin editar nada', async ({ page }) => {
  let sent = 0;
  const keys = new Set<string>();
  await page.route('**/api/sales/orders', (route) => {
    sent++;
    keys.add(route.request().headers()['idempotency-key']);
    return sent === 1
      ? route.fulfill({
          status: 400,
          json: {
            errors: { 'Delivery.City': ['No la conocemos.'], Lines: ['Revisa las piezas.'] },
          },
        })
      : route.fulfill({ status: 503 });
  });
  await page.getByLabel('Buscar cliente').fill('martín.garcía1@');
  await expect(page.getByLabel('Cliente', { exact: true }).locator('option')).toHaveCount(2);
  await page.getByLabel('Cliente', { exact: true }).selectOption({ index: 1 });
  await add(page, 'Colibrí negro');
  await page.getByLabel('Calle y número').fill('Av. Arte 1');
  await page.getByRole('textbox', { name: 'Ciudad' }).fill('Puebla');
  await page.getByRole('textbox', { name: 'País' }).fill('México');
  await create(page).click();
  await expect(page.getByRole('textbox', { name: 'Ciudad' })).toHaveAccessibleDescription(
    'No la conocemos.',
  );
  await expect(page.getByRole('textbox', { name: 'Ciudad' })).toBeFocused();
  await expect(page.getByRole('alert')).toContainText('Revisa las piezas.');
  await create(page).click();
  await expect(page.getByRole('alert')).toContainText('Musa no responde');
  expect(sent).toBe(2);
  expect(keys.size).toBe(1); // el mismo pedido, la misma clave: no se duplica
});
