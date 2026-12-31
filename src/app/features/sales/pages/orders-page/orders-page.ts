import { httpResource } from '@angular/common/http';
import { Component, computed, effect, inject, input } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { ORDERS_URL, OrderStatus, OrderSummary } from '../../../../core/models/order';
import { BranchesApi } from '../../../../core/services/branches-api';
import { CustomerNames } from '../../../../core/services/customer-names';
import { toApiError } from '../../../../core/utils/api-error';
import { PAGE_SIZE } from '../../../../core/utils/config';
import { DataTable } from '../../../../shared/components/data-table/data-table';
import { Paginator } from '../../../../shared/components/paginator/paginator';
import { formatInteger, formatMoment, formatMoney } from '../../../../shared/utils/format';
import { Column } from '../../../../shared/utils/list-query';
import { nameLookup } from '../../../../shared/utils/options';
import { positiveInt, ServerPage, visiblePage } from '../../../../shared/utils/server-list';
import { STATUS_LABEL, STATUS_MARK } from '../../models/order-rules';

@Component({
  selector: 'app-orders-page',
  imports: [DataTable, Paginator, RouterLink],
  templateUrl: './orders-page.html',
  styleUrl: './orders-page.css',
})
export class OrdersPage {
  private readonly router = inject(Router);
  private readonly branchesApi = inject(BranchesApi);
  private readonly customers = inject(CustomerNames);

  readonly status = input<string>();
  // eslint-disable-next-line @angular-eslint/no-input-rename -- en la plantilla, el @for ya llama «branch» a cada opción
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
      { key: 'id', label: 'Pedido', value: (r) => r.orderId },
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
      {
        key: 'status',
        label: 'Estado',
        value: (r) => STATUS_LABEL[r.status] ?? r.status,
        mark: (r) => STATUS_MARK[r.status] ?? 'empty',
      },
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
