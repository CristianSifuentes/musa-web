import { Column, queryRows } from '../list/list-query';
import { formatDay, formatMoney } from '../list/format';
import { agree, statusText } from './noun';
import { activeOptions, nameLookup } from './options';

const rows = [
  { id: 1, name: 'Perú', isActive: true },
  { id: 2, name: 'Chile', isActive: false },
  { id: 3, name: 'Bolivia', isActive: true },
];
const options = (current?: number) =>
  activeOptions(
    rows,
    (r) => r.id,
    (r) => r.name,
    current,
  ).map((o) => o.label);

describe('activeOptions', () => {
  it('en un alta solo ofrece lo activo, por orden', () =>
    expect(options()).toEqual(['Bolivia', 'Perú']));
  it('al editar conserva lo retirado que ya estaba puesto, y lo dice', () =>
    expect(options(2)).toEqual(['Bolivia', 'Chile (fuera de uso)', 'Perú']));
});

it('nameLookup enseña el id si todavía no conoce el nombre', () => {
  const name = nameLookup(
    rows,
    (r) => r.id,
    (r) => r.name,
  );
  expect([name(1), name(9)]).toEqual(['Perú', '#9']);
});

it('los textos concuerdan con el género', () => {
  const branch = { one: 'sucursal', many: 'sucursales', feminine: true };
  expect([agree(branch, 'Nuevo'), agree(branch, 'Retirados'), statusText(branch, false)]).toEqual([
    'Nueva',
    'Retiradas',
    'Retirada',
  ]);
  expect(statusText({ one: 'país', many: 'países' }, false)).toBe('Retirado');
});

it('una fecha se ve en formato local, sin moverse de día, y se ordena por su valor', () => {
  expect(formatDay('2026-01-02')).toBe('02/01/2026');
  const column: Column<string> = { key: 'd', label: 'Fecha', value: (d) => d, display: formatDay };
  const days = ['2026-01-02', '2025-12-31'];
  expect(queryRows(days, [column], { sort: 'd', pageSize: 5 }).rows).toEqual([
    '2025-12-31',
    '2026-01-02',
  ]);
  expect(queryRows(days, [column], { text: '31/12', pageSize: 5 }).rows).toEqual(['2025-12-31']);
});

it('los precios llevan dos decimales y ningún símbolo, y se ordenan como números', () => {
  expect(formatMoney(4810.8)).toBe('4,810.80');
  const column: Column<number> = {
    key: 'p',
    label: 'Precio',
    value: (p) => p,
    display: formatMoney,
  };
  expect(queryRows([100, 9, 1000], [column], { sort: 'p', pageSize: 5 }).rows).toEqual([
    9, 100, 1000,
  ]);
});
