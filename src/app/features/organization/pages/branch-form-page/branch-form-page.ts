import { Component, computed, inject } from '@angular/core';
import { form, FormField } from '@angular/forms/signals';
import { FormActions } from '../../../../core/master/form-actions/form-actions';
import { FormShell } from '../../../../core/master/form-shell/form-shell';
import { MasterSignalForm } from '../../../../core/master/master-signal-form';
import { BranchesApi } from '../../../../core/services/branches-api';
import { CountriesApi } from '../../../../core/services/countries-api';
import { SignalField, SignalInput } from '../../../../shared/components/signal-field/signal-field';
import { editable } from '../../../../shared/utils/editable';
import { activeOptions } from '../../../../shared/utils/options';
import { maxChars, notBlank } from '../../../../shared/utils/rules';
import { BRANCH } from '../../models/nouns';

interface BranchModel {
  name: string;
  /** El id, como texto: una lista desplegable solo da texto. Se convierte al enviar. */
  countryId: string;
  city: string;
  address: string;
}

@Component({
  selector: 'app-branch-form-page',
  imports: [FormField, SignalField, SignalInput, FormShell, FormActions],
  templateUrl: './branch-form-page.html',
})
export class BranchFormPage extends MasterSignalForm<BranchModel> {
  private readonly api = inject(BranchesApi);
  private readonly countries = inject(CountriesApi);
  protected readonly noun = BRANCH;
  protected readonly path = '/branches';

  private readonly rows = computed(() => (this.api.all.hasValue() ? this.api.all.value() : []));
  protected readonly row = computed(() => this.rows().find((r) => r.branchId === this.editing()));

  private readonly model = editable(this.row, (row): BranchModel => ({
    name: row?.name ?? '',
    countryId: row ? String(row.countryId) : '',
    city: row?.city ?? '',
    address: row?.address ?? '',
  }));
  protected readonly form = form(this.model, (p) => {
    notBlank(p.name);
    maxChars(p.name, 100);
    notBlank(p.countryId);
    notBlank(p.city);
    maxChars(p.city, 60);
    notBlank(p.address);
    maxChars(p.address, 200);
  });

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
  }

  protected async send(id: number | null): Promise<string> {
    const value = this.model();
    const input = {
      ...value,
      countryId: Number(value.countryId),
      isActive: this.row()?.isActive ?? true,
    };
    return (await (id === null ? this.api.create(input) : this.api.update(id, input))).name;
  }
}
