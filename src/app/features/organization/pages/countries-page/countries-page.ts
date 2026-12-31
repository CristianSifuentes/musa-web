import { Component, computed, inject, input } from '@angular/core';
import { MasterList, RowInfo } from '../../../../core/master/master-list/master-list';
import { Country } from '../../../../core/models/country';
import { CountriesApi } from '../../../../core/services/countries-api';
import { PAGE_SIZE } from '../../../../core/utils/config';
import { Column, queryRows } from '../../../../shared/utils/list-query';
import { statusText } from '../../../../shared/utils/noun';
import { COUNTRY } from '../../models/nouns';

@Component({
  selector: 'app-countries-page',
  imports: [MasterList],
  templateUrl: './countries-page.html',
})
export class CountriesPage {
  protected readonly api = inject(CountriesApi);
  protected readonly noun = COUNTRY;

  /** La URL es el estado de la lista: se comparte, se recarga y «atrás» funciona. */
  readonly q = input<string>();
  readonly status = input<string>();
  readonly sort = input<string>();
  readonly page = input<string>();

  protected readonly columns = computed((): Column<Country>[] => {
    return [
      { key: 'code', label: 'Código', value: (r) => r.countryCode },
      { key: 'name', label: 'Nombre', value: (r) => r.name },
      { key: 'continent', label: 'Continente', value: (r) => r.continent },
      { key: 'status', label: 'Estado', value: (r) => statusText(COUNTRY, r.isActive) },
    ];
  });
  protected readonly info = (row: Country): RowInfo => ({
    id: row.countryId,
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
