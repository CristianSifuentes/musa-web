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
  template: `
    <a [routerLink]="['/orders', order().orderId]">
      <span>{{ order().orderId }}</span>
      <span class="who"
        >{{ customers.name(order().customerId) }}
        <span class="block truncate text-muted">{{ pieces() }}&nbsp;</span></span
      >
      <span class="tabular-nums">{{ total() }}</span>
      <span class="link-cta max-sm:hidden" aria-hidden="true">Abrir</span>
    </a>
  `,
  styles: `
    a {
      display: grid;
      grid-template-columns: 3.5rem minmax(0, 1fr) auto auto;
      align-items: center;
      gap: 1.25rem;
      padding: 0.95rem 0;
      border-bottom: 1px solid var(--color-line);
      transition:
        background-color 0.2s,
        padding 0.2s;
    }
    a:hover {
      padding-inline: 0.75rem;
      background: var(--color-surface);
    }
  `,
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
