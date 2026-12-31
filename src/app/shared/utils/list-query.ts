import type { Mark } from '../components/status-mark/status-mark';
import type { ThumbImage } from '../components/thumb/thumb';

export interface Column<T> {
  key: string;
  label: string;
  /** Por lo que se ordena. */
  value: (row: T) => string | number;
  /** Lo que se ve y se busca, si es distinto (una fecha, por ejemplo). */
  display?: (row: T) => string;
  numeric?: boolean;
  /** El símbolo que acompaña al texto de un estado (D43). */
  mark?: (row: T) => Mark;
  /** La foto que va delante del texto (D44). */
  thumb?: (row: T) => ThumbImage;
}

export interface ListPage<T> {
  rows: T[];
  total: number;
  page: number;
  pages: number;
}

export const cellText = <T>(column: Column<T>, row: T): string =>
  column.display ? column.display(row) : String(column.value(row));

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
    ? rows.filter((row) => columns.some((c) => normalize(cellText(c, row)).includes(text)))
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
