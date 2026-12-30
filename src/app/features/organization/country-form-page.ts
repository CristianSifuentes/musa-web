import { Component, computed, effect, inject, untracked } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { CountriesApi } from '../../api/organization';
import { Field, InputA11y } from '../../shared/form/field';
import { countryCode, notBlank } from '../../shared/form/validators';
import { FormActions, FormShell, MasterFormPage } from '../../shared/master/master-form';
import { COUNTRY } from './nouns';

@Component({
  selector: 'app-country-form-page',
  imports: [ReactiveFormsModule, Field, InputA11y, FormShell, FormActions],
  template: `
    <app-form-shell
      [noun]="noun"
      table="countries"
      [path]="path"
      [id]="editing()"
      [ready]="ready()"
      [missing]="missing()"
      [name]="name()"
      [error]="error()"
      (retry)="reload()"
    >
      <form class="panel form" [formGroup]="form" (ngSubmit)="save()">
        <app-field
          for="code"
          label="Código"
          hint="Dos letras (ISO 3166-1), por ejemplo MX"
          [control]="form.controls.countryCode"
        >
          <input
            appInput
            id="code"
            formControlName="countryCode"
            autocomplete="off"
            class="code"
            maxlength="2"
          />
        </app-field>
        <app-field for="name" label="Nombre" [control]="form.controls.name">
          <input appInput id="name" formControlName="name" autocomplete="off" />
        </app-field>
        <app-field for="continent" label="Continente" [control]="form.controls.continent">
          <input
            appInput
            id="continent"
            formControlName="continent"
            autocomplete="off"
            list="continents"
          />
        </app-field>
        <datalist id="continents">
          @for (name of continents(); track name) {
            <option [value]="name"></option>
          }
        </datalist>
        <app-form-actions [noun]="noun" [path]="path" [saving]="saving()" [problem]="problem()" />
      </form>
    </app-form-shell>
  `,
  styles: `
    .code {
      width: 6rem;
      text-transform: uppercase;
    }
  `,
})
export class CountryFormPage extends MasterFormPage {
  private readonly api = inject(CountriesApi);
  protected readonly noun = COUNTRY;
  protected readonly path = '/countries';

  protected readonly form = inject(NonNullableFormBuilder).group({
    countryCode: ['', [Validators.required, countryCode]],
    name: ['', [notBlank, Validators.maxLength(60)]],
    continent: ['', [notBlank, Validators.maxLength(40)]],
  });

  private readonly rows = computed(() => (this.api.all.hasValue() ? this.api.all.value() : []));
  protected readonly row = computed(() => this.rows().find((r) => r.countryId === this.editing()));
  protected readonly error = computed(() => this.api.all.error());
  protected readonly ready = computed(() => this.api.all.hasValue());
  protected readonly missing = computed(
    () => this.editing() !== null && this.api.all.hasValue() && !this.row(),
  );

  protected reload(): void {
    this.api.all.reload();
  }

  protected readonly name = computed(() => this.row()?.name ?? '');
  protected readonly continents = computed(() =>
    [...new Set(this.rows().map((c) => c.continent))].sort(),
  );

  constructor() {
    super();
    effect(() => {
      const row = this.row();
      // Si los datos se recargan mientras alguien escribe, no se pisa lo que lleva escrito.
      if (row && untracked(() => !this.form.dirty)) this.form.reset(row);
    });
  }

  protected async send(id: number | null): Promise<string> {
    const value = this.form.getRawValue();
    const input = { ...value, countryCode: value.countryCode.toUpperCase() };
    return (await (id === null ? this.api.create(input) : this.api.update(id, input))).name;
  }
}
