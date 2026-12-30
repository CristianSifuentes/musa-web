import { Component, computed, effect, inject, untracked } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { BranchesApi, CountriesApi } from '../../api/organization';
import { Field, InputA11y } from '../../shared/form/field';
import { chosen, notBlank } from '../../shared/form/validators';
import { FormActions, FormShell, MasterFormPage } from '../../shared/master/master-form';
import { activeOptions } from '../../shared/master/options';
import { BRANCH } from './nouns';

@Component({
  selector: 'app-branch-form-page',
  imports: [ReactiveFormsModule, Field, InputA11y, FormShell, FormActions],
  template: `
    <app-form-shell
      [noun]="noun"
      table="branches"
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
        <app-field for="address" label="Dirección" [control]="form.controls.address">
          <input appInput id="address" formControlName="address" autocomplete="off" />
        </app-field>
        <app-form-actions [noun]="noun" [path]="path" [saving]="saving()" [problem]="problem()" />
      </form>
    </app-form-shell>
  `,
})
export class BranchFormPage extends MasterFormPage {
  private readonly api = inject(BranchesApi);
  private readonly countries = inject(CountriesApi);
  protected readonly noun = BRANCH;
  protected readonly path = '/branches';

  protected readonly form = inject(NonNullableFormBuilder).group({
    name: ['', [notBlank, Validators.maxLength(100)]],
    countryId: [0, chosen],
    city: ['', [notBlank, Validators.maxLength(60)]],
    address: ['', [notBlank, Validators.maxLength(200)]],
  });

  private readonly rows = computed(() => (this.api.all.hasValue() ? this.api.all.value() : []));
  protected readonly row = computed(() => this.rows().find((r) => r.branchId === this.editing()));
  protected readonly error = computed(() => this.api.all.error() ?? this.countries.all.error());
  protected readonly ready = computed(
    () => this.api.all.hasValue() && this.countries.all.hasValue(),
  );
  protected readonly missing = computed(
    () => this.editing() !== null && this.api.all.hasValue() && !this.row(),
  );

  protected reload(): void {
    this.api.all.reload();
    this.countries.all.reload();
  }

  protected readonly name = computed(() => this.row()?.name ?? '');
  protected readonly countryOptions = computed(() =>
    activeOptions(
      this.countries.all.hasValue() ? this.countries.all.value() : [],
      (c) => c.countryId,
      (c) => c.name,
      this.row()?.countryId,
    ),
  );

  constructor() {
    super();
    this.countries.all.reload();
    effect(() => {
      const row = this.row();
      // Si los datos se recargan mientras alguien escribe, no se pisa lo que lleva escrito.
      if (row && untracked(() => !this.form.dirty)) this.form.reset(row);
    });
  }

  protected async send(id: number | null): Promise<string> {
    const input = { ...this.form.getRawValue(), isActive: this.row()?.isActive ?? true };
    return (await (id === null ? this.api.create(input) : this.api.update(id, input))).name;
  }
}
