import { httpResource } from '@angular/common/http';
import { Component, computed, effect, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ProductsApi } from '../../api/catalog';
import { CustomerNames } from '../../api/customers';
import { Order, ORDERS_URL, OrderStatus, OrderSummary } from '../../api/sales';
import { toApiError } from '../../core/http/api-error';
import { SECTIONS } from '../../core/navigation';
import { photoOf } from '../../core/photos';
import { formatInteger, formatMoney } from '../../shared/list/format';
import { ServerPage } from '../../shared/list/server-list';
import { OrderRow } from './order-row';

/** Una pieza de cada rincón de la colección de la tienda. */
const SHOWCASE = ['PINT-101', 'FOTO-101', 'CER-101', 'HOG-101'];
const COVER = 'ESC-101';

@Component({
  selector: 'app-home-page',
  imports: [RouterLink, OrderRow],
  template: `
    <section class="hero">
      <div>
        <p class="label-caps text-muted">Panel de Musa</p>
        <h1 class="text-display mt-4" tabindex="-1">Cada obra, hasta su nueva casa</h1>
        <p class="mt-5 max-w-md text-base text-muted">
          Lo que falta cobrar, lo que está listo para salir y las piezas que esperan dueño.
        </p>
        <div class="mt-8 flex flex-wrap gap-3">
          <a class="btn btn-primary" routerLink="/orders">Ver los pedidos</a>
          <a class="btn btn-secondary" routerLink="/orders/new">Nuevo pedido</a>
        </div>
      </div>
      <figure>
        <img class="motion-safe:animate-ken-burns" [src]="cover().src" alt="" />
        @if (cover().order; as order) {
          <figcaption>
            <p class="label-caps">Lo último que se compró</p>
            <p class="mt-1 text-xl">{{ cover().name }}</p>
            <a class="link-cta mt-3" [routerLink]="['/orders', order]"
              >Abrir el pedido {{ order }}</a
            >
          </figcaption>
        }
      </figure>
    </section>

    <div class="queues">
      @for (queue of queues; track queue.status) {
        <section [attr.aria-labelledby]="'queue-' + queue.status">
          <div class="head">
            <div>
              <p class="label-caps mb-1 text-muted">Pedidos de tus piezas</p>
              <h2 class="text-headline" [id]="'queue-' + queue.status">{{ queue.title }}</h2>
            </div>
            <a class="link-cta" routerLink="/orders" [queryParams]="{ status: queue.status }"
              >Ver todos<span class="sr-only">: {{ queue.title.toLowerCase() }}</span></a
            >
          </div>
          @if (queue.orders.error(); as error) {
            <div class="notice error mt-4" role="alert">
              <p>{{ message(error) }}</p>
              <button type="button" class="link-cta" (click)="queue.orders.reload()">
                Reintentar
              </button>
            </div>
          } @else if (catalogError(); as error) {
            <div class="notice error mt-4" role="alert">
              <p>{{ message(error) }}</p>
              <button type="button" class="link-cta" (click)="reloadCatalog()">Reintentar</button>
            </div>
          } @else if (queue.orders.hasValue()) {
            <ul>
              @for (order of queue.orders.value().items; track order.orderId) {
                <li><app-order-row [order]="order" /></li>
              } @empty {
                <li class="py-5 text-muted">Nada pendiente de tus piezas.</li>
              }
            </ul>
          } @else {
            <p class="py-5 text-muted" role="status">Cargando…</p>
          }
        </section>
      }
    </div>

    @if (showcase().length) {
      <section class="collection" aria-labelledby="collection">
        <div class="head">
          <h2 class="text-headline" id="collection">Tus piezas</h2>
          <a class="link-cta" routerLink="/products">Ver productos</a>
        </div>
        <ul class="grid grid-cols-2 gap-x-4 gap-y-8 pt-8 lg:grid-cols-4 lg:gap-x-6">
          @for (piece of showcase(); track piece.productId) {
            <li>
              <a class="group block" [routerLink]="['/products', piece.productId, 'edit']">
                <span class="block aspect-[3/4] overflow-hidden bg-surface">
                  <img
                    class="h-full w-full object-cover transition-transform duration-700 motion-safe:group-hover:scale-103"
                    [src]="photo(piece.productCode)"
                    alt=""
                  />
                </span>
                <span class="label-caps mt-3.5 block">{{ piece.name }}</span>
                <span class="mt-1 flex justify-between gap-4 text-muted"
                  ><span>{{ left(piece.stock) }}</span
                  ><span>{{ money(piece.price) }}</span></span
                >
              </a>
            </li>
          }
        </ul>
      </section>
    }

    <nav
      class="grid grid-cols-2 gap-8 bg-surface p-6 lg:grid-cols-4 lg:p-10"
      aria-label="Secciones"
    >
      @for (section of sections; track section.title) {
        <div>
          <h2 class="label-caps">{{ section.title }}</h2>
          <ul>
            @for (link of section.links; track link.path) {
              <li class="mt-3">
                <a class="transition-colors hover:text-muted" [routerLink]="link.path">{{
                  link.label
                }}</a>
              </li>
            }
          </ul>
        </div>
      }
    </nav>
    <p class="mt-6 text-xs text-muted" role="status">
      Musa: {{ status() }}
      @if (health.error()) {
        <button type="button" class="link-cta ml-3" (click)="health.reload()">
          Comprobar de nuevo
        </button>
      }
    </p>
  `,
  styles: `
    .hero {
      display: grid;
      align-items: center;
      gap: 2.5rem 4rem;
      padding-block: 3rem 4.5rem;
    }
    h1 {
      text-wrap: balance;
    }
    figure {
      position: relative;
      aspect-ratio: 5 / 4;
      overflow: hidden;
      background: var(--color-surface);
    }
    figure img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
    figcaption {
      position: absolute;
      inset: auto 0 0;
      padding: 4rem 1.5rem 1.25rem;
      background: linear-gradient(transparent, rgb(0 0 0 / 75%));
      color: white;
    }
    figcaption .link-cta:hover {
      color: white;
    }
    .queues {
      display: grid;
      gap: 3rem 4rem;
      padding-bottom: 4.5rem;
    }
    .queues > * {
      min-width: 0;
    }
    .collection {
      padding-bottom: 4.5rem;
    }
    .head {
      display: flex;
      align-items: flex-end;
      justify-content: space-between;
      gap: 1rem;
      padding-bottom: 1rem;
      border-bottom: 1px solid var(--color-line);
    }
    @media (width >= 64rem) {
      .hero,
      .queues {
        grid-template-columns: 1fr 1fr;
      }
    }
  `,
})
export class HomePage {
  private readonly products = inject(ProductsApi);
  private readonly customers = inject(CustomerNames);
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
        ? { url: ORDERS_URL, params: { status, page: 1, pageSize: 4, productId } }
        : undefined;
    });
  }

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
