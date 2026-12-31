import { Component, computed, effect, inject, untracked } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { FormActions } from '../../../../core/master/form-actions/form-actions';
import { FormShell } from '../../../../core/master/form-shell/form-shell';
import { MasterFormPage } from '../../../../core/master/master-form';
import { BranchesApi } from '../../../../core/services/branches-api';
import { CountriesApi } from '../../../../core/services/countries-api';
import { Field, InputA11y } from '../../../../shared/components/field/field';
import { activeOptions } from '../../../../shared/utils/options';
import { chosen, notBlank } from '../../../../shared/utils/validators';
import { BRANCH } from '../../models/nouns';

@Component({
  selector: 'app-branch-form-page',
  imports: [ReactiveFormsModule, Field, InputA11y, FormShell, FormActions],
  templateUrl: './branch-form-page.html',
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
