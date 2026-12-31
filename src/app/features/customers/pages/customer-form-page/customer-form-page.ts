import { httpResource } from '@angular/common/http';
import { Component, computed, inject } from '@angular/core';
import { form, FormField } from '@angular/forms/signals';
import { FormActions } from '../../../../core/master/form-actions/form-actions';
import { FormShell } from '../../../../core/master/form-shell/form-shell';
import { MasterSignalForm } from '../../../../core/master/master-signal-form';
import { Customer, CUSTOMERS_URL } from '../../../../core/models/customer';
import { CountriesApi } from '../../../../core/services/countries-api';
import { toApiError } from '../../../../core/utils/api-error';
import { SignalField, SignalInput } from '../../../../shared/components/signal-field/signal-field';
import { editable } from '../../../../shared/utils/editable';
import { activeOptions } from '../../../../shared/utils/options';
import { email, maxChars, notBlank } from '../../../../shared/utils/rules';
import { CUSTOMER } from '../../models/nouns';
import { CustomerTypesApi } from '../../services/customer-types-api';
import { CustomersApi } from '../../services/customers-api';

interface CustomerModel {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  /** El id, como texto: una lista desplegable solo da texto. Se convierte al enviar. */
  countryId: string;
  city: string;
  customerTypeId: string;
}

@Component({
  selector: 'app-customer-form-page',
  imports: [FormField, SignalField, SignalInput, FormShell, FormActions],
  templateUrl: './customer-form-page.html',
})
export class CustomerFormPage extends MasterSignalForm<CustomerModel> {
  private readonly api = inject(CustomersApi);
  private readonly types = inject(CustomerTypesApi);
  private readonly countries = inject(CountriesApi);
  protected readonly noun = CUSTOMER;
  protected readonly path = '/customers';

  private readonly customer = httpResource<Customer>(() =>
    this.editing() === null ? undefined : `${CUSTOMERS_URL}/${this.editing()}`,
  );
  protected readonly row = computed(() =>
    this.customer.hasValue() ? this.customer.value() : undefined,
  );

  private readonly model = editable(this.row, (row): CustomerModel => ({
    firstName: row?.firstName ?? '',
    lastName: row?.lastName ?? '',
    email: row?.email ?? '',
    phone: row?.phone ?? '',
    countryId: row ? String(row.countryId) : '',
    city: row?.city ?? '',
    customerTypeId: row ? String(row.customerTypeId) : '',
  }));
  protected readonly form = form(this.model, (p) => {
    notBlank(p.firstName);
    maxChars(p.firstName, 60);
    notBlank(p.lastName);
    maxChars(p.lastName, 60);
    notBlank(p.email);
    email(p.email);
    maxChars(p.email, 120);
    maxChars(p.phone, 20);
    notBlank(p.countryId);
    notBlank(p.city);
    maxChars(p.city, 60);
    notBlank(p.customerTypeId);
  });

  protected readonly missing = computed(
    () => !!this.customer.error() && toApiError(this.customer.error()).status === 404,
  );
  protected readonly error = computed(
    () => this.customer.error() ?? this.types.all.error() ?? this.countries.all.error(),
  );
  protected readonly ready = computed(
    () =>
      (this.editing() === null || !!this.row()) &&
      this.types.all.hasValue() &&
      this.countries.all.hasValue(),
  );

  protected reload(): void {
    this.customer.reload();
    this.types.all.reload();
    this.countries.all.reload();
  }

  protected readonly name = computed(() =>
    this.row() ? `${this.row()!.firstName} ${this.row()!.lastName}` : '',
  );
  protected readonly countryOptions = computed(() =>
    activeOptions(
      this.countries.all.hasValue() ? this.countries.all.value() : [],
      (c) => c.countryId,
      (c) => c.name,
      this.row()?.countryId,
    ),
  );
  protected readonly typeOptions = computed(() =>
    activeOptions(
      this.types.all.hasValue() ? this.types.all.value() : [],
      (t) => t.customerTypeId,
      (t) => t.name,
      this.row()?.customerTypeId,
    ),
  );

  constructor() {
    super();
    this.types.all.reload();
    this.countries.all.reload();
  }

  protected async send(id: number | null): Promise<string> {
    const value = this.model();
    const input = {
      ...value,
      phone: value.phone.trim() || null,
      countryId: Number(value.countryId),
      customerTypeId: Number(value.customerTypeId),
      isActive: this.row()?.isActive ?? true,
    };
    const saved = await (id === null ? this.api.create(input) : this.api.update(id, input));
    return `${saved.firstName} ${saved.lastName}`;
  }
}
