import { Component, computed, inject } from '@angular/core';
import { form, FormField, maxLength } from '@angular/forms/signals';
import { FormActions } from '../../../../core/master/form-actions/form-actions';
import { FormShell } from '../../../../core/master/form-shell/form-shell';
import { MasterSignalForm } from '../../../../core/master/master-signal-form';
import { CountriesApi } from '../../../../core/services/countries-api';
import { SignalField, SignalInput } from '../../../../shared/components/signal-field/signal-field';
import { editable } from '../../../../shared/utils/editable';
import { countryCode, maxChars, notBlank } from '../../../../shared/utils/rules';
import { COUNTRY } from '../../models/nouns';

interface CountryModel {
  countryCode: string;
  name: string;
  continent: string;
}

@Component({
  selector: 'app-country-form-page',
  imports: [FormField, SignalField, SignalInput, FormShell, FormActions],
  templateUrl: './country-form-page.html',
  styleUrl: './country-form-page.css',
})
export class CountryFormPage extends MasterSignalForm<CountryModel> {
  private readonly api = inject(CountriesApi);
  protected readonly noun = COUNTRY;
  protected readonly path = '/countries';

  private readonly rows = computed(() => (this.api.all.hasValue() ? this.api.all.value() : []));
  protected readonly row = computed(() => this.rows().find((r) => r.countryId === this.editing()));

  private readonly model = editable(this.row, (row): CountryModel => ({
    countryCode: row?.countryCode ?? '',
    name: row?.name ?? '',
    continent: row?.continent ?? '',
  }));
  protected readonly form = form(this.model, (p) => {
    notBlank(p.countryCode);
    countryCode(p.countryCode);
    maxLength(p.countryCode, 2); // aquí sí: el campo no deja escribir una tercera letra
    notBlank(p.name);
    maxChars(p.name, 60);
    notBlank(p.continent);
    maxChars(p.continent, 40);
  });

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

  protected async send(id: number | null): Promise<string> {
    const value = this.model();
    const input = { ...value, countryCode: value.countryCode.toUpperCase() };
    return (await (id === null ? this.api.create(input) : this.api.update(id, input))).name;
  }
}
