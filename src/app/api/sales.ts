import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom, timeout } from 'rxjs';

export type OrderStatus = 'Created' | 'Paid' | 'Dispatched' | 'Completed' | 'Cancelled' | 'Failed';

export interface OrderSummary {
  orderId: number;
  customerId: number;
  branchId: number | null;
  employeeId: number | null;
  /** Instante en UTC. */
  orderDate: string;
  status: OrderStatus;
  total: number;
  trackingNumber: string | null;
}

export interface Delivery {
  street: string;
  city: string;
  country: string;
}

export interface OrderLine {
  orderLineId: number;
  productId: number;
  quantity: number;
  unitPrice: number;
}

export interface Order extends OrderSummary {
  notes: string | null;
  delivery: Delivery | null;
  lines: OrderLine[];
  /** Por qué se canceló o falló. */
  reason: string | null;
}

export interface NewOrder {
  customerId: number;
  branchId: number | null;
  employeeId: number | null;
  delivery: Delivery | null;
  lines: { productId: number; quantity: number }[];
  notes: string | null;
}

export const ORDERS_URL = '/api/sales/orders';

/** Reservar el stock puede llevarle a Musa unos 9 segundos; se le da margen antes de darlo por perdido. */
const CREATE_TIMEOUT = 30_000;

@Injectable({ providedIn: 'root' })
export class OrdersApi {
  private readonly http = inject(HttpClient);

  /** La misma clave devuelve el mismo pedido durante 24 horas: es lo que hace seguro reintentar. */
  create(order: NewOrder, idempotencyKey: string): Promise<Order> {
    return firstValueFrom(
      this.http
        .post<Order>(ORDERS_URL, order, { headers: { 'Idempotency-Key': idempotencyKey } })
        .pipe(timeout(CREATE_TIMEOUT)),
    );
  }

  pay(id: number): Promise<Order> {
    return this.change(id, 'pay');
  }
  dispatch(id: number, trackingNumber: string): Promise<Order> {
    return this.change(id, 'dispatch', { trackingNumber });
  }
  complete(id: number): Promise<Order> {
    return this.change(id, 'complete');
  }
  cancel(id: number, reason: string | null): Promise<Order> {
    return this.change(id, 'cancel', { reason });
  }

  private change(id: number, action: string, body: object | null = null): Promise<Order> {
    return firstValueFrom(this.http.post<Order>(`${ORDERS_URL}/${id}/${action}`, body));
  }
}
