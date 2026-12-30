import { Component, computed, inject, input } from '@angular/core';
import { BranchesApi, Branch, CountriesApi } from '../../api/organization';
import { PAGE_SIZE } from '../../core/config';
import { Column, queryRows } from '../../shared/list/list-query';
import { MasterList, RowInfo } from '../../shared/master/master-list';
import { statusText } from '../../shared/master/noun';
import { nameLookup } from '../../shared/master/options';
import { BRANCH } from './nouns';

@Component({
  selector: 'app-branches-page',
  imports: [MasterList],
  template: `
    <app-master-list
      [noun]="noun"
      table="branches"
      path="/branches"
      retireNote="No se podrá usar en pedidos de mostrador nuevos. Sus empleados y pedidos no cambian, y puedes reactivarla."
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
export class BranchesPage {
  protected readonly api = inject(BranchesApi);
  private readonly countries = inject(CountriesApi);
  protected readonly noun = BRANCH;

  /** La URL es el estado de la lista: se comparte, se recarga y «atrás» funciona. */
  readonly q = input<string>();
  readonly status = input<string>();
  readonly sort = input<string>();
  readonly page = input<string>();

  protected readonly columns = computed((): Column<Branch>[] => {
    const countries = this.countries.all.hasValue() ? this.countries.all.value() : [];
    const country = nameLookup(
      countries,
      (c) => c.countryId,
      (c) => c.name,
    );
    return [
      { key: 'name', label: 'Nombre', value: (r) => r.name },
      { key: 'city', label: 'Ciudad', value: (r) => r.city },
      { key: 'country', label: 'País', value: (r) => country(r.countryId) },
      { key: 'address', label: 'Dirección', value: (r) => r.address },
      { key: 'status', label: 'Estado', value: (r) => statusText(BRANCH, r.isActive) },
    ];
  });
  protected readonly info = (row: Branch): RowInfo => ({
    id: row.branchId,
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
