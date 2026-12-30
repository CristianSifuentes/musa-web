import { Column, queryRows } from './list-query';

interface Row {
  name: string;
  size: number;
}
const columns: Column<Row>[] = [
  { key: 'name', label: 'Nombre', value: (r) => r.name },
  { key: 'size', label: 'Tamaño', value: (r) => r.size, numeric: true },
];
const rows: Row[] = [
  { name: 'Perú', size: 10 },
  { name: 'México', size: 9 },
  { name: 'Ángola', size: 100 },
];
const names = (query: Partial<Parameters<typeof queryRows>[2]>) =>
  queryRows(rows, columns, { pageSize: 20, ...query }).rows.map((r) => r.name);

describe('queryRows', () => {
  it('busca sin acentos ni mayúsculas', () =>
    expect(names({ text: ' mexico ' })).toEqual(['México']));

  it('ordena el texto en español y los números como números', () => {
    expect(names({ sort: 'name' })).toEqual(['Ángola', 'México', 'Perú']);
    expect(names({ sort: '-size' })).toEqual(['Ángola', 'Perú', 'México']);
  });

  it('una columna desconocida en la URL no rompe la lista', () =>
    expect(names({ sort: 'nope' })).toHaveLength(3));

  it.each([
    [0, 1],
    [NaN, 1],
    [2, 2],
    [99, 2],
  ])('ajusta la página %d a %d', (page, expected) => {
    const result = queryRows(rows, columns, { page, pageSize: 2 });
    expect(result.page).toBe(expected);
    expect(result.pages).toBe(2);
    expect(result.total).toBe(3);
  });

  it('no cambia el arreglo original', () => {
    const before = [...rows];
    queryRows(rows, columns, { sort: 'name', pageSize: 2 });
    expect(rows).toEqual(before);
  });
});
