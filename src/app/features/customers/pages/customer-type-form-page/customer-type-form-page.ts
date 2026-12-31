import { Component, computed, effect, inject, untracked } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { FormActions } from '../../../../core/master/form-actions/form-actions';
import { FormShell } from '../../../../core/master/form-shell/form-shell';
import { MasterFormPage } from '../../../../core/master/master-form';
import { Field, InputA11y } from '../../../../shared/components/field/field';
import { notBlank } from '../../../../shared/utils/validators';
import { CUSTOMER_TYPE } from '../../models/nouns';
import { CustomerTypesApi } from '../../services/customer-types-api';

@Component({
  selector: 'app-customer-type-form-page',
  imports: [ReactiveFormsModule, Field, InputA11y, FormShell, FormActions],
  templateUrl: './customer-type-form-page.html',
})
export class CustomerTypeFormPage extends MasterFormPage {
  private readonly api = inject(CustomerTypesApi);
  protected readonly noun = CUSTOMER_TYPE;
  protected readonly path = '/customer-types';

  protected readonly form = inject(NonNullableFormBuilder).group({
    name: ['', [notBlank, Validators.maxLength(30)]],
    description: ['', Validators.maxLength(255)],
  });

  private readonly rows = computed(() => (this.api.all.hasValue() ? this.api.all.value() : []));
  protected readonly row = computed(() =>
    this.rows().find((r) => r.customerTypeId === this.editing()),
  );
  protected readonly error = computed(() => this.api.all.error());
  protected readonly ready = computed(() => this.api.all.hasValue());
  protected readonly missing = computed(
    () => this.editing() !== null && this.api.all.hasValue() && !this.row(),
  );

  protected reload(): void {
    this.api.all.reload();
  }

  protected readonly name = computed(() => this.row()?.name ?? '');

  constructor() {
    super();
    effect(() => {
      const row = this.row();
      // Si los datos se recargan mientras alguien escribe, no se pisa lo que lleva escrito.
      if (row && untracked(() => !this.form.dirty))
        this.form.reset({ ...row, description: row.description ?? '' });
    });
  }

  protected async send(id: number | null): Promise<string> {
    const { name, description } = this.form.getRawValue();
    const input = { name, description: description.trim() || null };
    return (await (id === null ? this.api.create(input) : this.api.update(id, input))).name;
  }
}
