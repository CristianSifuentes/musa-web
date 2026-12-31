import { HttpResourceRef } from '@angular/common/http';
import { linkedSignal, Signal } from '@angular/core';
import { ListPage } from './list-query';

/** D30: la forma de las listas que Musa pagina en el servidor. */
export interface ServerPage<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

/** La página que se ve. Mientras llega la siguiente se queda la anterior, sin parpadeo. */
export function visiblePage<T>(
  resource: HttpResourceRef<ServerPage<T> | undefined>,
): Signal<ListPage<T> | undefined> {
  return linkedSignal<ServerPage<T> | undefined, ListPage<T> | undefined>({
    source: () => (resource.hasValue() ? resource.value() : undefined),
    computation: (page, previous) =>
      page
        ? {
            rows: page.items,
            total: page.total,
            page: page.page,
            pages: Math.max(1, Math.ceil(page.total / page.pageSize)),
          }
        : previous?.value,
  });
}

/** Un número de la URL; lo que no sea un entero positivo cuenta como ausente. */
export function positiveInt(text: string | undefined): number {
  const value = Number(text);
  return Number.isInteger(value) && value > 0 ? value : 0;
}
