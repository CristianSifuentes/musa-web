import { httpResource } from '@angular/common/http';
import { Component, computed, effect, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Order, ORDERS_URL, OrderStatus, OrderSummary } from '../../../../core/models/order';
import { CustomerNames } from '../../../../core/services/customer-names';
import { ProductsApi } from '../../../../core/services/products-api';
import { toApiError } from '../../../../core/utils/api-error';
import { SECTIONS } from '../../../../core/utils/navigation';
import { photoOf } from '../../../../core/utils/photos';
import { formatInteger, formatMoney } from '../../../../shared/utils/format';
import { ServerPage } from '../../../../shared/utils/server-list';
import { OrderRow } from '../../components/order-row/order-row';

/** Una pieza de cada rincón de la colección de la tienda. */
const SHOWCASE = ['PINT-101', 'FOTO-101', 'CER-101', 'HOG-101'];
const COVER = 'ESC-101';
const PER_QUEUE = 4;

@Component({
  selector: 'app-home-page',
  imports: [RouterLink, OrderRow],
  templateUrl: './home-page.html',
  styleUrl: './home-page.css',
})
export class HomePage {
  private readonly products = inject(ProductsApi);
  protected readonly customers = inject(CustomerNames);
  protected readonly sections = SECTIONS;
  protected readonly photo = photoOf;
  protected readonly money = formatMoney;
  protected readonly left = (stock: number) =>
    stock === 0 ? 'Agotada' : stock === 1 ? 'Queda 1' : `Quedan ${formatInteger(stock)}`;
  protected readonly message = (error: unknown) => toApiError(error).message;

  private readonly catalog = computed(() =>
    this.products.all.hasValue() ? this.products.all.value() : [],
  );
  /** Retiradas incluidas: su pedido hay que atenderlo igual. */
  private readonly collection = computed(() =>
    this.catalog()
      .filter((p) => photoOf(p.productCode))
      .map((p) => p.productId),
  );

  protected readonly queues = [
    { status: 'Created', title: 'Por cobrar', orders: this.latest('Created') },
    { status: 'Paid', title: 'Por despachar', orders: this.latest('Paid') },
  ] as const;

  /** Los últimos que llevan alguna pieza de la colección. Los demás siguen en Pedidos. */
  private latest(status: OrderStatus) {
    return httpResource<ServerPage<OrderSummary>>(() => {
      const productId = this.collection();
      return productId.length
        ? { url: ORDERS_URL, params: { status, page: 1, pageSize: PER_QUEUE, productId } }
        : undefined;
    });
  }

  /** La lista de Musa no trae las piezas de cada pedido: se pide el detalle de los que se ven. */
  private readonly details = this.queues.flatMap(({ orders }) =>
    Array.from({ length: PER_QUEUE }, (_, i) =>
      httpResource<Order>(() => {
        const id = orders.hasValue() ? orders.value().items[i]?.orderId : undefined;
        return id === undefined ? undefined : `${ORDERS_URL}/${id}`;
      }),
    ),
  );
  /** Los nombres de las piezas de cada pedido. */
  protected readonly pieces = computed(() => {
    const names = new Map(this.catalog().map((p) => [p.productId, p.name]));
    return new Map(
      this.details
        .flatMap((detail) => (detail.hasValue() ? [detail.value()] : []))
        .map((order) => [
          order.orderId,
          order.lines.map((l) => names.get(l.productId) ?? `#${l.productId}`).join(', '),
        ]),
    );
  });

  /** El más reciente de los que siguen su curso: un número mayor es posterior. */
  private readonly newest = computed(() => {
    const ids = this.queues.flatMap((q) =>
      q.orders.hasValue() ? q.orders.value().items.map((o) => o.orderId) : [],
    );
    return ids.length ? Math.max(...ids) : undefined;
  });
  private readonly newestOrder = httpResource<Order>(() => {
    const id = this.newest();
    return id === undefined ? undefined : `${ORDERS_URL}/${id}`;
  });
  /** Lo último que se compró, si su pieza tiene foto; si no, una portada de la colección, sin decir que se vendió. */
  protected readonly cover = computed(() => {
    const order = this.newestOrder.hasValue() ? this.newestOrder.value() : undefined;
    for (const line of order?.lines ?? []) {
      const piece = this.catalog().find((p) => p.productId === line.productId);
      const src = piece && photoOf(piece.productCode);
      if (src) return { src, name: piece.name, order: order!.orderId };
    }
    return { src: photoOf(COVER), name: '', order: null };
  });
  protected readonly catalogError = computed(() => this.products.all.error());
  protected reloadCatalog(): void {
    this.products.all.reload();
  }
  protected readonly showcase = computed(() =>
    SHOWCASE.flatMap((code) =>
      this.catalog().filter((p) => p.productCode === code && p.isActive && photoOf(code)),
    ),
  );

  protected readonly health = httpResource<{ status: string }>(() => '/health');
  protected readonly status = computed(() => {
    if (this.health.error()) return 'no responde. Comprueba que esté levantada.';
    if (!this.health.hasValue()) return 'comprobando…';
    return this.health.value().status === 'Healthy' ? 'en marcha' : 'responde, pero con problemas';
  });

  constructor() {
    this.products.all.reload();
    effect(() => {
      for (const { orders } of this.queues)
        if (orders.hasValue()) this.customers.load(orders.value().items.map((o) => o.customerId));
    });
  }
}
