import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom, timeout } from 'rxjs';
import { Order, ORDERS_URL } from '../../../core/models/order';
import { NewOrder } from '../models/new-order';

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
