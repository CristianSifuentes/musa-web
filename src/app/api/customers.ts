import { HttpClient } from '@angular/common/http';
import { inject, Injectable, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { RetirableApi } from './master-api';

export interface CustomerType {
  customerTypeId: number;
  name: string;
  description: string | null;
  isActive: boolean;
}
export interface CustomerTypeInput {
  name: string;
  description: string | null;
}

export interface Customer {
  customerId: number;
  firstName: string;
  lastName: string;
  email: string;
  phone: string | null;
  countryId: number;
  city: string;
  customerTypeId: number;
  registeredOn: string;
  isActive: boolean;
}
export type CustomerInput = Omit<Customer, 'customerId' | 'registeredOn'>;

@Injectable({ providedIn: 'root' })
export class CustomerTypesApi extends RetirableApi<CustomerType, CustomerTypeInput> {
  constructor() {
    super('/api/customers/customer-types');
  }
}

export const CUSTOMERS_URL = '/api/customers/customers';

/** Los clientes no se cargan enteros: cada página pide la suya. */
@Injectable({ providedIn: 'root' })
export class CustomersApi {
  private readonly http = inject(HttpClient);

  create(input: CustomerInput): Promise<Customer> {
    return firstValueFrom(this.http.post<Customer>(CUSTOMERS_URL, input));
  }

  update(id: number, input: CustomerInput): Promise<Customer> {
    return firstValueFrom(this.http.put<Customer>(`${CUSTOMERS_URL}/${id}`, input));
  }

  /** El PUT reemplaza al cliente entero: se lee justo antes para no pisar cambios de otra persona. */
  async setActive(id: number, active: boolean): Promise<Customer> {
    const customer = await firstValueFrom(this.http.get<Customer>(`${CUSTOMERS_URL}/${id}`));
    return this.update(id, { ...customer, isActive: active });
  }
}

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

  load(ids: Iterable<number>): void {
    for (const id of new Set(ids)) {
      if (this.asked.has(id)) continue;
      this.asked.add(id);
      this.http.get<Customer>(`${CUSTOMERS_URL}/${id}`).subscribe({
        next: (c) =>
          this.known.update((map) => new Map(map).set(id, `${c.firstName} ${c.lastName}`)),
        error: () => this.asked.delete(id),
      });
    }
  }
}
