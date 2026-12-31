import { httpResource } from '@angular/common/http';
import { Component, computed, effect, inject, input } from '@angular/core';
import { Router } from '@angular/router';
import { MasterList, RowInfo } from '../../../../core/master/master-list/master-list';
import { Customer, CUSTOMERS_URL } from '../../../../core/models/customer';
import { CountriesApi } from '../../../../core/services/countries-api';
import { PAGE_SIZE } from '../../../../core/utils/config';
import { Column } from '../../../../shared/utils/list-query';
import { statusText } from '../../../../shared/utils/noun';
import { activeOptions, nameLookup } from '../../../../shared/utils/options';
import { positiveInt, ServerPage, visiblePage } from '../../../../shared/utils/server-list';
import { CUSTOMER } from '../../models/nouns';
import { CustomerTypesApi } from '../../services/customer-types-api';
import { CustomersApi } from '../../services/customers-api';

/** La única lista de esta fase que pagina Musa (D30): busca, filtra y cuenta el servidor. */
@Component({
  selector: 'app-customers-page',
  imports: [MasterList],
  templateUrl: './customers-page.html',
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
  // eslint-disable-next-line @angular-eslint/no-input-rename -- en la plantilla, el @for ya llama «type» a cada opción
  readonly type_ = input<string | undefined>(undefined, { alias: 'type' });
  // eslint-disable-next-line @angular-eslint/no-input-rename -- en la plantilla, el @for ya llama «country» a cada opción
  readonly country_ = input<string | undefined>(undefined, { alias: 'country' });

  protected readonly types = computed(() =>
    this.typesApi.all.hasValue() ? this.typesApi.all.value() : [],
  );
  protected readonly countries = computed(() =>
    this.countriesApi.all.hasValue() ? this.countriesApi.all.value() : [],
  );
  /** Los filtros ofrecen lo activo. Lo retirado solo aparece si la URL ya lo traía. */
  protected readonly typeOptions = computed(() =>
    activeOptions(
      this.types(),
      (t) => t.customerTypeId,
      (t) => t.name,
      positiveInt(this.type_()),
    ),
  );
  protected readonly countryOptions = computed(() =>
    activeOptions(
      this.countries(),
      (c) => c.countryId,
      (c) => c.name,
      positiveInt(this.country_()),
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
