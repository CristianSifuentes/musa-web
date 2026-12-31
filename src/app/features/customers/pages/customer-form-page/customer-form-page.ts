import { httpResource } from '@angular/common/http';
import { Component, computed, effect, inject, untracked } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { FormActions } from '../../../../core/master/form-actions/form-actions';
import { FormShell } from '../../../../core/master/form-shell/form-shell';
import { MasterFormPage } from '../../../../core/master/master-form';
import { Customer, CUSTOMERS_URL } from '../../../../core/models/customer';
import { CountriesApi } from '../../../../core/services/countries-api';
import { toApiError } from '../../../../core/utils/api-error';
import { Field, InputA11y } from '../../../../shared/components/field/field';
import { activeOptions } from '../../../../shared/utils/options';
import { chosen, email, notBlank } from '../../../../shared/utils/validators';
import { CUSTOMER } from '../../models/nouns';
import { CustomerTypesApi } from '../../services/customer-types-api';
import { CustomersApi } from '../../services/customers-api';

@Component({
  selector: 'app-customer-form-page',
  imports: [ReactiveFormsModule, Field, InputA11y, FormShell, FormActions],
  templateUrl: './customer-form-page.html',
})
export class CustomerFormPage extends MasterFormPage {
  private readonly api = inject(CustomersApi);
  private readonly types = inject(CustomerTypesApi);
  private readonly countries = inject(CountriesApi);
  protected readonly noun = CUSTOMER;
  protected readonly path = '/customers';

  protected readonly form = inject(NonNullableFormBuilder).group({
    firstName: ['', [notBlank, Validators.maxLength(60)]],
    lastName: ['', [notBlank, Validators.maxLength(60)]],
    email: ['', [notBlank, email, Validators.maxLength(120)]],
    phone: ['', Validators.maxLength(20)],
    countryId: [0, chosen],
    city: ['', [notBlank, Validators.maxLength(60)]],
    customerTypeId: [0, chosen],
  });

  private readonly customer = httpResource<Customer>(() =>
    this.editing() === null ? undefined : `${CUSTOMERS_URL}/${this.editing()}`,
  );
  protected readonly row = computed(() =>
    this.customer.hasValue() ? this.customer.value() : undefined,
  );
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
    effect(() => {
      const row = this.row();
      // Si los datos se recargan mientras alguien escribe, no se pisa lo que lleva escrito.
      if (row && untracked(() => !this.form.dirty))
        this.form.reset({ ...row, phone: row.phone ?? '' });
    });
  }

  protected async send(id: number | null): Promise<string> {
    const value = this.form.getRawValue();
    const input = {
      ...value,
      phone: value.phone.trim() || null,
      isActive: this.row()?.isActive ?? true,
    };
    const saved = await (id === null ? this.api.create(input) : this.api.update(id, input));
    return `${saved.firstName} ${saved.lastName}`;
  }
}
