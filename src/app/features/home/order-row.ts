import { httpResource } from '@angular/common/http';
import { Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ProductsApi } from '../../api/catalog';
import { CustomerNames } from '../../api/customers';
import { Order, ORDERS_URL, OrderSummary } from '../../api/sales';
import { formatMoney } from '../../shared/list/format';

/** Un pedido por atender, con sus piezas. La lista de Musa no las trae: se pide su detalle, y sin él la fila sirve igual. */
@Component({
  selector: 'app-order-row',
  imports: [RouterLink],
  templateUrl: './order-row.html',
  styleUrl: './order-row.css',
})
export class OrderRow {
  readonly order = input.required<OrderSummary>();
  protected readonly customers = inject(CustomerNames);
  private readonly products = inject(ProductsApi);
  private readonly detail = httpResource<Order>(() => `${ORDERS_URL}/${this.order().orderId}`);
  protected readonly total = computed(() => formatMoney(this.order().total));
  protected readonly pieces = computed(() => {
    if (!this.detail.hasValue() || !this.products.all.hasValue()) return '';
    const names = new Map(this.products.all.value().map((p) => [p.productId, p.name]));
    return this.detail
      .value()
      .lines.map((l) => names.get(l.productId) ?? `#${l.productId}`)
      .join(', ');
  });
}
