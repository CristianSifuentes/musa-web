export interface Option {
  id: number;
  label: string;
}

/**
 * Lo que se puede elegir en un campo de referencia: lo activo y, si ya estaba puesto, lo retirado. Musa rechaza usar algo
 * retirado por primera vez, pero deja conservarlo.
 */
export function activeOptions<T extends { isActive: boolean }>(
  rows: readonly T[],
  id: (row: T) => number,
  label: (row: T) => string,
  current?: number,
): Option[] {
  return rows
    .filter((row) => row.isActive || id(row) === current)
    .map((row) => ({
      id: id(row),
      label: row.isActive ? label(row) : `${label(row)} (fuera de uso)`,
    }))
    .sort((a, b) => a.label.localeCompare(b.label, 'es'));
}

/** Para mostrar nombres en vez de ids. Si aún no llegó el maestro, se ve el id y no un hueco. */
export function nameLookup<T>(
  rows: readonly T[],
  id: (row: T) => number,
  label: (row: T) => string,
): (id: number) => string {
  const names = new Map(rows.map((row) => [id(row), label(row)]));
  return (key) => names.get(key) ?? `#${key}`;
}
