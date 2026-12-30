import { HttpClient, httpResource } from '@angular/common/http';
import { inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';

/** Un maestro que Musa entrega entero en una lista. Cada escritura recarga esa lista. */
export abstract class MasterApi<T, TInput> {
  protected readonly http = inject(HttpClient);
  readonly all;

  /** `listUrl` solo si la lista se pide con otra dirección que las escrituras. */
  constructor(
    protected readonly url: string,
    listUrl = url,
  ) {
    this.all = httpResource<T[]>(() => listUrl);
  }

  create(input: TInput): Promise<T> {
    return this.write(firstValueFrom(this.http.post<T>(this.url, input)));
  }

  update(id: number, input: TInput): Promise<T> {
    return this.write(firstValueFrom(this.http.put<T>(`${this.url}/${id}`, input)));
  }

  abstract setActive(id: number, active: boolean): Promise<T>;

  protected async write(request: Promise<T>): Promise<T> {
    try {
      return await request;
    } finally {
      this.all.reload(); // también si falló: puede que alguien lo haya cambiado antes
    }
  }
}

/** Países y tipos de cliente: Musa tiene una ruta para retirar y otra para reactivar. */
export abstract class RetirableApi<T, TInput> extends MasterApi<T, TInput> {
  setActive(id: number, active: boolean): Promise<T> {
    const action = active ? 'reactivate' : 'retire';
    return this.write(firstValueFrom(this.http.post<T>(`${this.url}/${id}/${action}`, null)));
  }
}

/**
 * Sucursales y empleados: el estado viaja en el PUT, que reemplaza la fila entera. Se vuelve a leer justo antes para no
 * pisar con datos viejos lo que otra persona haya cambiado.
 */
export abstract class ActiveFlagApi<T extends { isActive: boolean }, TInput> extends MasterApi<
  T,
  TInput
> {
  protected abstract idOf(row: T): number;

  setActive(id: number, active: boolean): Promise<T> {
    return this.write(this.putActive(id, active));
  }

  private async putActive(id: number, active: boolean): Promise<T> {
    const rows = await firstValueFrom(this.http.get<T[]>(this.url));
    const row = rows.find((r) => this.idOf(r) === id);
    if (!row) throw new Error(`No existe la fila ${id}`);
    return firstValueFrom(this.http.put<T>(`${this.url}/${id}`, { ...row, isActive: active }));
  }
}
