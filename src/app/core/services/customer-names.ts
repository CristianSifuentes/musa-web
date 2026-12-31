import { HttpClient } from '@angular/common/http';
import { inject, Injectable, signal } from '@angular/core';
import { Customer, CUSTOMERS_URL } from '../models/customer';

/** Nombres de clientes para otras pantallas. Pide solo los que faltan y los recuerda. */
@Injectable({ providedIn: 'root' })
export class CustomerNames {
  private readonly http = inject(HttpClient);
  private readonly known = signal<ReadonlyMap<number, string>>(new Map());
  private readonly asked = new Set<number>();

  /** El nombre, o el id mientras llega o si no se pudo leer. */
  name(id: number): string {
    return this.known().get(id) ?? `#${id}`;
  }

  /** Al guardar un cliente: sin esto, los pedidos seguirían con el nombre anterior. */
  remember({ customerId, firstName, lastName }: Customer): void {
    this.asked.add(customerId);
    this.known.update((map) => new Map(map).set(customerId, `${firstName} ${lastName}`));
  }

  load(ids: Iterable<number>): void {
    for (const id of new Set(ids)) {
      if (this.asked.has(id)) continue;
      this.asked.add(id);
      this.http.get<Customer>(`${CUSTOMERS_URL}/${id}`).subscribe({
        // Si se guardó mientras tanto, esta respuesta puede traer el nombre anterior.
        next: (c) => !this.known().has(id) && this.remember(c),
        error: () => this.asked.delete(id),
      });
    }
  }
}
