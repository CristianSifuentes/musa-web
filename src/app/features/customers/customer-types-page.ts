import { Component, computed, inject, input } from '@angular/core';
import { CustomerTypesApi, CustomerType } from '../../api/customers';
import { PAGE_SIZE } from '../../core/config';
import { Column, queryRows } from '../../shared/list/list-query';
import { MasterList, RowInfo } from '../../shared/master/master-list';
import { statusText } from '../../shared/master/noun';
import { CUSTOMER_TYPE } from './nouns';

@Component({
  selector: 'app-customer-types-page',
  imports: [MasterList],
  template: `
    <app-master-list
      [noun]="noun"
      table="customerTypes"
      path="/customer-types"
      retireNote="No se podrá usar en clientes nuevos. Los que ya lo tienen no cambian, y puedes reactivarlo."
      [columns]="columns()"
      [info]="info"
      [setActive]="setActive"
      [list]="list()"
      [error]="api.all.error()"
      [q]="q()"
      [status]="status()"
      [sort]="sort() ?? 'name'"
      (retry)="api.all.reload()"
    />
  `,
})
export class CustomerTypesPage {
  protected readonly api = inject(CustomerTypesApi);
  protected readonly noun = CUSTOMER_TYPE;

  /** La URL es el estado de la lista: se comparte, se recarga y «atrás» funciona. */
  readonly q = input<string>();
  readonly status = input<string>();
  readonly sort = input<string>();
  readonly page = input<string>();

  protected readonly columns = computed((): Column<CustomerType>[] => {
    return [
      { key: 'name', label: 'Nombre', value: (r) => r.name },
      { key: 'description', label: 'Descripción', value: (r) => r.description ?? '' },
      { key: 'status', label: 'Estado', value: (r) => statusText(CUSTOMER_TYPE, r.isActive) },
    ];
  });
  protected readonly info = (row: CustomerType): RowInfo => ({
    id: row.customerTypeId,
    name: row.name,
    active: row.isActive,
  });
  protected readonly setActive = (id: number, active: boolean) => this.api.setActive(id, active);

  protected readonly list = computed(() => {
    if (!this.api.all.hasValue()) return undefined;
    const status = this.status() ?? 'active';
    const rows = this.api.all
      .value()
      .filter((row) => status === 'all' || row.isActive === (status !== 'retired'));
    return queryRows(rows, this.columns(), {
      text: this.q(),
      sort: this.sort() ?? 'name',
      page: Number(this.page()),
      pageSize: PAGE_SIZE,
    });
  });

  constructor() {
    this.api.all.reload(); // el maestro se comparte entre páginas: al entrar, se pone al día
  }
}
