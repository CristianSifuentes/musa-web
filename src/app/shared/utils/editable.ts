import { linkedSignal, WritableSignal } from '@angular/core';

/**
 * Los valores de un formulario de edición: se llenan cuando llega su fila. Si la fila se recarga mientras alguien escribe, no
 * se pisa lo que lleva escrito; si no ha tocado nada, se ve lo nuevo.
 */
export function editable<R, M>(
  row: () => R | undefined,
  toModel: (row: R | undefined) => M,
): WritableSignal<M> {
  return linkedSignal<R | undefined, M>({
    source: row,
    computation: (now, before) =>
      !before || JSON.stringify(before.value) === JSON.stringify(toModel(before.source))
        ? toModel(now)
        : before.value,
  });
}
