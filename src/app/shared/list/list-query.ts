export interface Column<T> {
  key: string;
  label: string;
  value: (row: T) => string | number;
  numeric?: boolean;
}

export interface ListPage<T> {
  rows: T[];
  total: number;
  page: number;
  pages: number;
}

/** Sin mayúsculas ni acentos: «mexico» encuentra «México». */
export const normalize = (text: string): string =>
  text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();

/**
 * Busca, ordena y pagina en el navegador las listas que Musa entrega enteras. `sort` es la clave de una columna, con «-»
 * delante para descendente. Una página fuera de rango (de una URL vieja, por ejemplo) se ajusta a la última.
 */
export function queryRows<T>(
  rows: readonly T[],
  columns: readonly Column<T>[],
  query: { text?: string; sort?: string; page?: number; pageSize: number },
): ListPage<T> {
  const text = normalize(query.text?.trim() ?? '');
  const found = text
    ? rows.filter((row) => columns.some((c) => normalize(String(c.value(row))).includes(text)))
    : [...rows];

  const descending = query.sort?.startsWith('-') ?? false;
  const column = columns.find((c) => c.key === query.sort?.replace(/^-/, ''));
  if (column)
    found.sort((a, b) => {
      const [x, y] = [column.value(a), column.value(b)];
      const order =
        typeof x === 'number' && typeof y === 'number'
          ? x - y
          : String(x).localeCompare(String(y), 'es');
      return descending ? -order : order;
    });

  const pages = Math.max(1, Math.ceil(found.length / query.pageSize));
  const page = Math.min(Math.max(1, Math.trunc(query.page || 1)), pages);
  const start = (page - 1) * query.pageSize;
  return { rows: found.slice(start, start + query.pageSize), total: found.length, page, pages };
}
