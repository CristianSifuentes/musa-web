import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { Customer, CustomerInput, CUSTOMERS_URL } from '../../../core/models/customer';
import { CustomerNames } from '../../../core/services/customer-names';

/** Los clientes no se cargan enteros: cada página pide la suya. */
@Injectable({ providedIn: 'root' })
export class CustomersApi {
  private readonly http = inject(HttpClient);
  private readonly names = inject(CustomerNames);

  create(input: CustomerInput): Promise<Customer> {
    return firstValueFrom(this.http.post<Customer>(CUSTOMERS_URL, input));
  }

  async update(id: number, input: CustomerInput): Promise<Customer> {
    const saved = await firstValueFrom(this.http.put<Customer>(`${CUSTOMERS_URL}/${id}`, input));
    this.names.remember(saved);
    return saved;
  }

  /** El PUT reemplaza al cliente entero: se lee justo antes para no pisar cambios de otra persona. */
  async setActive(id: number, active: boolean): Promise<Customer> {
    const customer = await firstValueFrom(this.http.get<Customer>(`${CUSTOMERS_URL}/${id}`));
    return this.update(id, { ...customer, isActive: active });
  }
}
