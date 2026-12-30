import { Component, computed, effect, inject, untracked } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { CustomerTypesApi } from '../../api/customers';
import { Field, InputA11y } from '../../shared/form/field';
import { notBlank } from '../../shared/form/validators';
import { FormActions, FormShell, MasterFormPage } from '../../shared/master/master-form';
import { CUSTOMER_TYPE } from './nouns';

@Component({
  selector: 'app-customer-type-form-page',
  imports: [ReactiveFormsModule, Field, InputA11y, FormShell, FormActions],
  template: `
    <app-form-shell
      [noun]="noun"
      table="customerTypes"
      [path]="path"
      [id]="editing()"
      [ready]="ready()"
      [missing]="missing()"
      [name]="name()"
      [error]="error()"
      (retry)="reload()"
    >
      <form class="panel form" [formGroup]="form" (ngSubmit)="save()">
        <app-field for="name" label="Nombre" [control]="form.controls.name">
          <input appInput id="name" formControlName="name" autocomplete="off" />
        </app-field>
        <app-field
          for="description"
          label="Descripción"
          hint="Opcional"
          [control]="form.controls.description"
        >
          <input appInput id="description" formControlName="description" autocomplete="off" />
        </app-field>
        <app-form-actions [noun]="noun" [path]="path" [saving]="saving()" [problem]="problem()" />
      </form>
    </app-form-shell>
  `,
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
