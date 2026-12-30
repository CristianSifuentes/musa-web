import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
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

/** D30: la forma de las listas que Musa pagina en el servidor. */
export interface ServerPage<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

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
