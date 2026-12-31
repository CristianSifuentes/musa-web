import { Component, computed, inject } from '@angular/core';
import { form, FormField } from '@angular/forms/signals';
import { FormActions } from '../../../../core/master/form-actions/form-actions';
import { FormShell } from '../../../../core/master/form-shell/form-shell';
import { MasterSignalForm } from '../../../../core/master/master-signal-form';
import { SignalField, SignalInput } from '../../../../shared/components/signal-field/signal-field';
import { editable } from '../../../../shared/utils/editable';
import { maxChars, notBlank } from '../../../../shared/utils/rules';
import { CATEGORY } from '../../models/nouns';
import { CategoriesApi } from '../../services/categories-api';

interface CategoryModel {
  name: string;
  description: string;
}

@Component({
  selector: 'app-category-form-page',
  imports: [FormField, SignalField, SignalInput, FormShell, FormActions],
  templateUrl: './category-form-page.html',
})
export class CategoryFormPage extends MasterSignalForm<CategoryModel> {
  private readonly api = inject(CategoriesApi);
  protected readonly noun = CATEGORY;
  protected readonly path = '/categories';

  private readonly rows = computed(() => (this.api.all.hasValue() ? this.api.all.value() : []));
  protected readonly row = computed(() => this.rows().find((r) => r.categoryId === this.editing()));

  private readonly model = editable(this.row, (row): CategoryModel => ({
    name: row?.name ?? '',
    description: row?.description ?? '',
  }));
  protected readonly form = form(this.model, (p) => {
    notBlank(p.name);
    maxChars(p.name, 60);
    maxChars(p.description, 255);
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

  protected async send(id: number | null): Promise<string> {
    const { name, description } = this.model();
    const input = { name, description: description.trim() || null };
    return (await (id === null ? this.api.create(input) : this.api.update(id, input))).name;
  }
}
