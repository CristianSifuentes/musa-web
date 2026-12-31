import { Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { OrderSummary } from '../../../../core/models/order';
import { formatMoney } from '../../../../shared/utils/format';

/** Un pedido por atender. Sus piezas pueden llegar después, o no llegar: la fila sirve igual. */
@Component({
  selector: 'app-order-row',
  imports: [RouterLink],
  templateUrl: './order-row.html',
  styleUrl: './order-row.css',
})
export class OrderRow {
  readonly order = input.required<OrderSummary>();
  readonly customer = input.required<string>();
  readonly pieces = input('');
  protected readonly total = computed(() => formatMoney(this.order().total));
}
