import { Component, computed, effect, inject, untracked } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { httpResource } from '@angular/common/http';
import { Customer, CUSTOMERS_URL, CustomersApi, CustomerTypesApi } from '../../api/customers';
import { CountriesApi } from '../../api/organization';
import { toApiError } from '../../core/http/api-error';
import { Field, InputA11y } from '../../shared/form/field';
import { chosen, email, notBlank } from '../../shared/form/validators';
import { FormActions, FormShell, MasterFormPage } from '../../shared/master/master-form';
import { activeOptions } from '../../shared/master/options';
import { CUSTOMER } from './nouns';

@Component({
  selector: 'app-customer-form-page',
  imports: [ReactiveFormsModule, Field, InputA11y, FormShell, FormActions],
  template: `
    <app-form-shell
      [noun]="noun"
      table="customers"
      [path]="path"
      [id]="editing()"
      [ready]="ready()"
      [missing]="missing()"
      [name]="name()"
      [error]="error()"
      (retry)="reload()"
    >
      <form class="panel form" [formGroup]="form" (ngSubmit)="save()">
        <div class="pair">
          <app-field for="first-name" label="Nombre" [control]="form.controls.firstName">
            <input appInput id="first-name" formControlName="firstName" autocomplete="off" />
          </app-field>
          <app-field for="last-name" label="Apellido" [control]="form.controls.lastName">
            <input appInput id="last-name" formControlName="lastName" autocomplete="off" />
          </app-field>
        </div>
        <div class="pair">
          <app-field for="email" label="Correo" [control]="form.controls.email">
            <input appInput id="email" formControlName="email" autocomplete="off" type="email" />
          </app-field>
          <app-field for="phone" label="Teléfono" hint="Opcional" [control]="form.controls.phone">
            <input appInput id="phone" formControlName="phone" autocomplete="off" type="tel" />
          </app-field>
        </div>
        <div class="pair">
          <app-field for="country" label="País" [control]="form.controls.countryId">
            <select appInput id="country" formControlName="countryId">
              <option [ngValue]="0" disabled>Elige un país</option>
              @for (option of countryOptions(); track option.id) {
                <option [ngValue]="option.id">{{ option.label }}</option>
              }
            </select>
          </app-field>
          <app-field for="city" label="Ciudad" [control]="form.controls.city">
            <input appInput id="city" formControlName="city" autocomplete="off" />
          </app-field>
        </div>
        <app-field for="type" label="Tipo de cliente" [control]="form.controls.customerTypeId">
          <select appInput id="type" formControlName="customerTypeId">
            <option [ngValue]="0" disabled>Elige un tipo</option>
            @for (option of typeOptions(); track option.id) {
              <option [ngValue]="option.id">{{ option.label }}</option>
            }
          </select>
        </app-field>
        <app-form-actions [noun]="noun" [path]="path" [saving]="saving()" [problem]="problem()" />
      </form>
    </app-form-shell>
  `,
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
