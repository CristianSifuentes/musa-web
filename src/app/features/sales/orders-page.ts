import { httpResource } from '@angular/common/http';
import { Component, computed, effect, inject, input } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { CustomerNames } from '../../api/customers';
import { BranchesApi } from '../../api/organization';
import { ORDERS_URL, OrderStatus, OrderSummary } from '../../api/sales';
import { PAGE_SIZE } from '../../core/config';
import { toApiError } from '../../core/http/api-error';
import { DataTable } from '../../shared/list/data-table';
import { formatInteger, formatMoment, formatMoney } from '../../shared/list/format';
import { Column } from '../../shared/list/list-query';
import { Paginator } from '../../shared/list/paginator';
import { positiveInt, ServerPage, visiblePage } from '../../shared/list/server-list';
import { nameLookup } from '../../shared/master/options';
import { STATUS_LABEL } from './order-rules';

@Component({
  selector: 'app-orders-page',
  imports: [DataTable, Paginator, RouterLink],
  template: `
    <div class="page-head">
      <h1 tabindex="-1">Pedidos</h1>
      <a class="btn primary" routerLink="/orders/new">Nuevo pedido</a>
    </div>

    <form class="filters" role="search" (submit)="$event.preventDefault()">
      <label class="filter">
        Estado
        <select class="input" (change)="filter('status', $event)">
          <option value="">Todos</option>
          @for (option of statuses; track option[0]) {
            <option [value]="option[0]" [selected]="option[0] === status()">{{ option[1] }}</option>
          }
        </select>
      </label>
      <label class="filter">
        Sucursal
        <select class="input" (change)="filter('branch', $event)">
          <option value="">Todas</option>
          @for (branch of branches(); track branch.branchId) {
            <option [value]="branch.branchId" [selected]="branch.branchId === number(branch_())">
              {{ branch.name }}
            </option>
          }
        </select>
      </label>
      <label class="filter">
        Desde
        <input class="input" type="date" [value]="from() ?? ''" (change)="filter('from', $event)" />
      </label>
      <label class="filter">
        Hasta
        <input class="input" type="date" [value]="to() ?? ''" (change)="filter('to', $event)" />
      </label>
    </form>
    <p class="muted note">
      Los días se cuentan en UTC, como en Musa. Un pedido recién creado tarda unos segundos en
      aparecer.
    </p>

    @if (orders.error(); as error) {
      <div class="notice error" role="alert">
        <p>{{ message(error) }}</p>
        <button type="button" class="btn small" (click)="orders.reload()">Reintentar</button>
      </div>
    } @else if (list(); as list) {
      <p class="count muted">
        <span role="status"
          >{{ integer(list.total) }} {{ list.total === 1 ? 'pedido' : 'pedidos' }}</span
        >
        <button type="button" class="btn small" (click)="orders.reload()">Actualizar</button>
      </p>
      @if (list.total === 0) {
        <p class="panel">Ningún pedido coincide con estos filtros.</p>
      } @else {
        <app-data-table
          caption="Pedidos"
          [columns]="columns()"
          [rows]="list.rows"
          [rowId]="id"
          [sortable]="false"
        >
          <ng-template #actions let-row>
            <a
              class="btn small"
              [routerLink]="['/orders', id(row)]"
              [attr.aria-label]="'Ver el pedido ' + id(row)"
              >Ver</a
            >
          </ng-template>
        </app-data-table>
        <app-paginator
          [page]="list.page"
          [pages]="list.pages"
          (pageChange)="go({ page: $event })"
        />
      }
    } @else {
      <p class="muted" role="status">Cargando pedidos…</p>
    }
  `,
  styles: `
    .filters {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(9rem, 1fr));
      gap: 0.75rem;
      max-width: 52rem;
    }
    .note {
      margin-top: 0.5rem;
      font-size: 0.875rem;
    }
    .count {
      display: flex;
      align-items: center;
      gap: 0.75rem;
      margin: 0.9rem 0 0.4rem;
      font-size: 0.875rem;
    }
    .notice .btn {
      margin-top: 0.75rem;
    }
  `,
})
export class OrdersPage {
  private readonly router = inject(Router);
  private readonly branchesApi = inject(BranchesApi);
  private readonly customers = inject(CustomerNames);

  readonly status = input<string>();
  readonly branch_ = input<string | undefined>(undefined, { alias: 'branch' });
  readonly from = input<string>();
  readonly to = input<string>();
  readonly page = input<string>();

  protected readonly statuses = Object.entries(STATUS_LABEL) as [OrderStatus, string][];
  protected readonly number = positiveInt;
  protected readonly integer = formatInteger;
  protected readonly id = (row: OrderSummary) => row.orderId;
  protected readonly message = (error: unknown) => {
    const { message, fields } = toApiError(error);
    return Object.values(fields).join(' ') || message;
  };
  protected readonly branches = computed(() =>
    (this.branchesApi.all.hasValue() ? [...this.branchesApi.all.value()] : []).sort((a, b) =>
      a.name.localeCompare(b.name, 'es'),
    ),
  );

  protected readonly orders = httpResource<ServerPage<OrderSummary>>(() => {
    const params: Record<string, string | number> = {
      page: positiveInt(this.page()) || 1,
      pageSize: PAGE_SIZE,
    };
    if (this.status()) params['status'] = this.status()!;
    if (positiveInt(this.branch_())) params['branchId'] = positiveInt(this.branch_());
    if (this.from()) params['from'] = this.from()!;
    if (this.to()) params['to'] = this.to()!;
    return { url: ORDERS_URL, params };
  });
  protected readonly list = visiblePage(this.orders);

  protected readonly columns = computed((): Column<OrderSummary>[] => {
    const branch = nameLookup(
      this.branches(),
      (b) => b.branchId,
      (b) => b.name,
    );
    return [
      { key: 'id', label: 'Pedido', numeric: true, value: (r) => r.orderId },
      {
        key: 'date',
        label: 'Fecha',
        value: (r) => r.orderDate,
        display: (r) => formatMoment(r.orderDate),
      },
      { key: 'customer', label: 'Cliente', value: (r) => this.customers.name(r.customerId) },
      {
        key: 'channel',
        label: 'Dónde',
        value: (r) => (r.branchId === null ? 'En línea' : branch(r.branchId)),
      },
      { key: 'status', label: 'Estado', value: (r) => STATUS_LABEL[r.status] ?? r.status },
      {
        key: 'total',
        label: 'Total',
        numeric: true,
        value: (r) => r.total,
        display: (r) => formatMoney(r.total),
      },
    ];
  });

  constructor() {
    this.branchesApi.all.reload();
    effect(() => this.customers.load(this.list()?.rows.map((r) => r.customerId) ?? []));
    effect(() => {
      const list = this.list();
      if (list && !list.rows.length && list.total > 0) this.go({ page: list.pages }, true);
    });
  }

  protected filter(key: string, event: Event): void {
    this.go({
      [key]: (event.target as HTMLInputElement | HTMLSelectElement).value || null,
      page: null,
    });
  }

  protected go(queryParams: Record<string, string | number | null>, replaceUrl = false): void {
    void this.router.navigate([], { queryParams, queryParamsHandling: 'merge', replaceUrl });
  }
}
