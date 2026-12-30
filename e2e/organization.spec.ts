import { expect, test } from '@playwright/test';
import { noHorizontalScroll, post, retire, row, unique, watchConsole } from './support';

const BRANCHES = '/api/organization/branches';
const EMPLOYEES = '/api/organization/employees';
watchConsole();

test('sucursal: crear, editar, retirar y reactivar', async ({ page }) => {
  const name = unique();
  await page.goto('/branches');
  await page.getByRole('link', { name: 'Nueva sucursal' }).click();
  await page.getByRole('button', { name: 'Guardar sucursal' }).click();
  await expect(page.getByLabel('Nombre')).toBeFocused();
  await expect(page.getByLabel('País')).toHaveAccessibleDescription('Este campo es obligatorio.');
  await page.getByLabel('Nombre').fill(name);
  await page.getByLabel('País').selectOption({ label: 'Perú' });
  await page.getByLabel('Ciudad').fill('Lima');
  await page.getByLabel('Dirección').fill('Av. Arte 1');
  await page.getByRole('button', { name: 'Guardar sucursal' }).click();
  await expect(page.getByText(`${name}: guardado.`)).toBeVisible();

  await page.getByLabel('Buscar').fill(name);
  await expect(row(page, name)).toContainText('Perú');
  await page.getByRole('link', { name: `Editar ${name}` }).click();
  await expect(page.getByLabel('País').locator('option:checked')).toHaveText('Perú');
  await page.getByLabel('Ciudad').fill('Cusco');
  await page.getByRole('button', { name: 'Guardar sucursal' }).click();
  await page.getByLabel('Buscar').fill(name);
  await expect(row(page, name)).toContainText('Cusco');

  await retire(page, name);
  await expect(page.getByText('Ninguna sucursal coincide')).toBeVisible();
  await page.getByLabel('Estado').selectOption('retired');
  await expect(row(page, name)).toContainText('Retirada');
  await page.getByRole('button', { name: `Reactivar ${name}` }).click();
  await expect(page.getByText(`${name}: reactivada.`)).toBeVisible();
  await page.getByLabel('Estado').selectOption('active');
  await retire(page, name);
});

test('editar algo retirado no lo reactiva', async ({ page, request }) => {
  const name = unique();
  const branch = await post<{ branchId: number }>(request, BRANCHES, {
    name,
    city: 'Lima',
    countryId: 1,
    address: 'A',
    isActive: false,
  });
  await page.goto(`/branches/${branch.branchId}/edit`);
  await page.getByLabel('Ciudad').fill('Piura');
  await page.getByRole('button', { name: 'Guardar sucursal' }).click();
  await expect(page.getByText(`${name}: guardado.`)).toBeVisible();
  const all: { branchId: number; city: string; isActive: boolean }[] = await (
    await request.get(BRANCHES)
  ).json();
  expect(all.find((b) => b.branchId === branch.branchId)).toMatchObject({
    city: 'Piura',
    isActive: false,
  });
});

test('empleado: crear, correo repetido, editar, retirar y reactivar', async ({ page }) => {
  const lastName = unique();
  const email = `${lastName.toLowerCase()}@musa.test`;
  const fill = async () => {
    await page.getByLabel('Nombre').fill('Luz');
    await page.getByLabel('Apellido').fill(lastName);
    await page.getByLabel('Correo').fill(email);
    await page.getByLabel('Sucursal').selectOption({ index: 1 });
    await page.getByLabel('Puesto').fill('Vendedora');
    await page.getByLabel('Fecha de ingreso').fill('2026-12-01');
  };
  await page.goto('/employees/new');
  await fill();
  await page.getByLabel('Fecha de ingreso').fill('2999-01-01');
  await page.getByRole('button', { name: 'Guardar empleado' }).click();
  await expect(page.getByLabel('Fecha de ingreso')).toHaveAccessibleDescription(
    'La fecha no puede ser futura.',
  );
  await page.getByLabel('Fecha de ingreso').fill('2026-12-01');
  await page.getByRole('button', { name: 'Guardar empleado' }).click();
  await expect(page.getByText(`Luz ${lastName}: guardado.`)).toBeVisible();

  await page.getByRole('link', { name: 'Nuevo empleado' }).click();
  await fill();
  await page.getByRole('button', { name: 'Guardar empleado' }).click();
  await expect(page.getByRole('alert')).toContainText('el email es único');
  await page.getByRole('link', { name: 'Cancelar' }).click();
  await page.getByRole('button', { name: 'Salir sin guardar' }).click();
  // El foco llega al título cuando la navegación termina; escribir antes, en ese par de milisegundos, se perdería.
  await expect(page.getByRole('heading', { name: 'Empleados' })).toBeFocused();

  await page.getByLabel('Buscar').fill(lastName);
  await expect(row(page, lastName)).toContainText('01/12/2026');
  await page.getByRole('link', { name: `Editar Luz ${lastName}` }).click();
  await expect(page.getByLabel('Fecha de ingreso')).toHaveValue('2026-12-01');
  await page.getByLabel('Puesto').fill('Encargada');
  await page.getByRole('button', { name: 'Guardar empleado' }).click();
  await page.getByLabel('Buscar').fill(lastName);
  await expect(row(page, lastName)).toContainText('Encargada');
  await retire(page, `Luz ${lastName}`);
  await expect(page.getByText('Ningún empleado coincide')).toBeVisible();
  await page.getByLabel('Estado').selectOption('retired');
  await page.getByRole('button', { name: `Reactivar Luz ${lastName}` }).click();
  await expect(page.getByText(`Luz ${lastName}: reactivado.`)).toBeVisible();
  await page.getByLabel('Estado').selectOption('active');
  await retire(page, `Luz ${lastName}`);
});

test('una sucursal retirada no se ofrece en altas y se conserva donde ya estaba', async ({
  page,
  request,
}) => {
  const name = unique();
  const lastName = unique();
  const branch = await post<{ branchId: number }>(request, BRANCHES, {
    name,
    city: 'Lima',
    countryId: 1,
    address: 'A',
    isActive: false,
  });
  const employee = await post<{ employeeId: number }>(request, EMPLOYEES, {
    firstName: 'Luz',
    lastName,
    email: `${lastName.toLowerCase()}@musa.test`,
    branchId: branch.branchId,
    hireDate: '2026-12-01',
    jobTitle: 'Vendedora',
    isActive: false,
  });
  await page.goto('/employees/new');
  await expect(page.getByLabel('Sucursal').locator('option')).not.toHaveCount(1);
  await expect(page.getByLabel('Sucursal').locator('option', { hasText: name })).toHaveCount(0);
  await page.goto(`/employees/${employee.employeeId}/edit`);
  await expect(page.getByLabel('Sucursal').locator('option:checked')).toHaveText(
    `${name} (fuera de uso)`,
  );
});

test('los datos de SQLDeep son de solo lectura, y un id inexistente se explica', async ({
  page,
}) => {
  for (const path of [
    '/branches/20/edit',
    '/employees/40/edit',
    '/customers/100/edit',
    '/customer-types/4/edit',
  ]) {
    await page.goto(path);
    await expect(page.getByText('dato original de SQLDeep'), path).toBeVisible();
    await expect(page.getByRole('button', { name: /Guardar/ })).toHaveCount(0);
  }
  for (const path of ['/branches/999999/edit', '/customers/999999/edit']) {
    await page.goto(path);
    await expect(page.getByText(/No existe (la|el)/), path).toBeVisible();
  }
});

test('a 360 px nada se sale de la pantalla', async ({ page }) => {
  await noHorizontalScroll(page, [
    '/',
    '/branches',
    '/branches/new',
    '/employees',
    '/employees/new',
    '/customers',
    '/customers/new',
    '/customer-types',
    '/customer-types/new',
  ]);
});
