import { NewOrder, OrderStatus } from '../../api/sales';

export const STATUS_LABEL: Record<OrderStatus, string> = {
  Created: 'Creado',
  Paid: 'Pagado',
  Dispatched: 'Despachado',
  Completed: 'Completado',
  Cancelled: 'Cancelado',
  Failed: 'Fallido',
};

export type OrderAction = 'pay' | 'dispatch' | 'complete' | 'cancel';

/** Lo que una persona puede hacer en cada estado. «Fallido» no aparece: lo decide Musa, nunca un botón. */
const ACTIONS: Record<OrderStatus, readonly OrderAction[]> = {
  Created: ['pay', 'cancel'],
  Paid: ['dispatch', 'cancel'],
  Dispatched: ['complete'],
  Completed: [],
  Cancelled: [],
  Failed: [],
};
export const actionsFor = (status: OrderStatus): readonly OrderAction[] => ACTIONS[status] ?? [];

/**
 * La clave de idempotencia de un intento de compra. Reintentar lo mismo conserva la clave, y Musa devuelve el mismo pedido
 * en vez de crear otro. Si cambia algo del pedido, es otro intento y lleva otra clave.
 */
export class PurchaseAttempt {
  private content = '';
  private key = '';

  constructor(private readonly newKey: () => string = () => crypto.randomUUID()) {}

  keyFor(order: NewOrder): string {
    const content = JSON.stringify(order);
    if (content !== this.content) {
      this.content = content;
      this.key = this.newKey();
    }
    return this.key;
  }
}
