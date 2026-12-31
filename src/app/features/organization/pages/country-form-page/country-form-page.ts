import { Component, computed, effect, inject, untracked } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { FormActions } from '../../../../core/master/form-actions/form-actions';
import { FormShell } from '../../../../core/master/form-shell/form-shell';
import { MasterFormPage } from '../../../../core/master/master-form';
import { CountriesApi } from '../../../../core/services/countries-api';
import { Field, InputA11y } from '../../../../shared/components/field/field';
import { countryCode, notBlank } from '../../../../shared/utils/validators';
import { COUNTRY } from '../../models/nouns';

@Component({
  selector: 'app-country-form-page',
  imports: [ReactiveFormsModule, Field, InputA11y, FormShell, FormActions],
  templateUrl: './country-form-page.html',
  styleUrl: './country-form-page.css',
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
