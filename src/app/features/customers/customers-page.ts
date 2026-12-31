import { httpResource } from '@angular/common/http';
import { Component, computed, effect, inject, input } from '@angular/core';
import { Router } from '@angular/router';
import { Customer, CUSTOMERS_URL, CustomersApi, CustomerTypesApi } from '../../api/customers';
import { CountriesApi } from '../../api/organization';
import { PAGE_SIZE } from '../../core/config';
import { Column } from '../../shared/list/list-query';
import { positiveInt, ServerPage, visiblePage } from '../../shared/list/server-list';
import { MasterList, RowInfo } from '../../shared/master/master-list';
import { statusText } from '../../shared/master/noun';
import { nameLookup } from '../../shared/master/options';
import { CUSTOMER } from './nouns';

/** La única lista de esta fase que pagina Musa (D30): busca, filtra y cuenta el servidor. */
@Component({
  selector: 'app-customers-page',
  imports: [MasterList],
  template: `
    <app-master-list
      [noun]="noun"
      table="customers"
      path="/customers"
      retireNote="No podrá hacer pedidos nuevos. Los que ya hizo no cambian, y puedes reactivarlo."
      [columns]="columns()"
      [info]="info"
      [setActive]="setActive"
      [list]="list()"
      [error]="customers.error()"
      [sortable]="false"
      [searchDelay]="250"
      [q]="q()"
      [status]="status()"
      (retry)="customers.reload()"
    >
      <label filter class="filter label-caps">
        Tipo
        <select class="input-line control" (change)="filter('type', $event)">
          <option value="">Todos</option>
          @for (type of types(); track type.customerTypeId) {
            <option
              [value]="type.customerTypeId"
              [selected]="type.customerTypeId === number(type_())"
            >
              {{ type.name }}
            </option>
          }
        </select>
      </label>
      <label filter class="filter label-caps">
        País
        <select class="input-line control" (change)="filter('country', $event)">
          <option value="">Todos</option>
          @for (country of countries(); track country.countryId) {
            <option
              [value]="country.countryId"
              [selected]="country.countryId === number(country_())"
            >
              {{ country.name }}
            </option>
          }
        </select>
      </label>
    </app-master-list>
  `,
})
export class CustomersPage {
  private readonly api = inject(CustomersApi);
  private readonly typesApi = inject(CustomerTypesApi);
  private readonly countriesApi = inject(CountriesApi);
  private readonly router = inject(Router);
  protected readonly noun = CUSTOMER;
  protected readonly number = positiveInt;

  readonly q = input<string>();
  readonly status = input<string>();
  readonly page = input<string>();
  readonly type_ = input<string | undefined>(undefined, { alias: 'type' });
  readonly country_ = input<string | undefined>(undefined, { alias: 'country' });

  protected readonly types = computed(() =>
    this.typesApi.all.hasValue() ? this.typesApi.all.value() : [],
  );
  protected readonly countries = computed(() =>
    (this.countriesApi.all.hasValue() ? [...this.countriesApi.all.value()] : []).sort((a, b) =>
      a.name.localeCompare(b.name, 'es'),
    ),
  );

  protected readonly customers = httpResource<ServerPage<Customer>>(() => {
    const status = this.status() ?? 'active';
    const params: Record<string, string | number | boolean> = {
      page: positiveInt(this.page()) || 1,
      pageSize: PAGE_SIZE,
    };
    if (this.q()) params['search'] = this.q()!;
    if (status !== 'all') params['isActive'] = status !== 'retired';
    if (positiveInt(this.type_())) params['customerTypeId'] = positiveInt(this.type_());
    if (positiveInt(this.country_())) params['countryId'] = positiveInt(this.country_());
    return { url: CUSTOMERS_URL, params };
  });

  protected readonly list = visiblePage(this.customers);

  protected readonly columns = computed((): Column<Customer>[] => {
    const country = nameLookup(
      this.countries(),
      (c) => c.countryId,
      (c) => c.name,
    );
    const type = nameLookup(
      this.types(),
      (t) => t.customerTypeId,
      (t) => t.name,
    );
    return [
      { key: 'name', label: 'Nombre', value: (r) => `${r.firstName} ${r.lastName}` },
      { key: 'email', label: 'Correo', value: (r) => r.email },
      { key: 'type', label: 'Tipo', value: (r) => type(r.customerTypeId) },
      { key: 'country', label: 'País', value: (r) => country(r.countryId) },
      { key: 'city', label: 'Ciudad', value: (r) => r.city },
      { key: 'status', label: 'Estado', value: (r) => statusText(CUSTOMER, r.isActive) },
    ];
  });
  protected readonly info = (row: Customer): RowInfo => ({
    id: row.customerId,
    name: `${row.firstName} ${row.lastName}`,
    active: row.isActive,
  });
  protected readonly setActive = async (id: number, active: boolean) => {
    await this.api.setActive(id, active);
    this.customers.reload();
  };

  constructor() {
    this.typesApi.all.reload();
    this.countriesApi.all.reload();
    // Una página que ya no existe (se retiró la última fila, o la URL es vieja) lleva a la última que hay.
    effect(() => {
      const list = this.list();
      if (list && !list.rows.length && list.total > 0) this.go({ page: list.pages }, true);
    });
  }

  protected filter(key: string, event: Event): void {
    this.go({ [key]: (event.target as HTMLSelectElement).value || null, page: null });
  }

  private go(queryParams: Record<string, string | number | null>, replaceUrl = false): void {
    void this.router.navigate([], { queryParams, queryParamsHandling: 'merge', replaceUrl });
  }
}
