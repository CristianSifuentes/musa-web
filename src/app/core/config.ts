/** D29: hasta este id, las filas vienen de SQLDeep y Musa las compara columna por columna (datos.sh). */
export const LAST_ORIGINAL_ID = {
  countries: 12,
  branches: 20,
  employees: 40,
  customerTypes: 4,
  customers: 100,
  categories: 8,
  products: 39,
} as const;

export type MasterTable = keyof typeof LAST_ORIGINAL_ID;

/** Las filas originales se ven, pero no se editan ni se retiran desde aquí. */
export const isOriginal = (table: MasterTable, id: number): boolean =>
  id <= LAST_ORIGINAL_ID[table];

export const PAGE_SIZE = 20;
