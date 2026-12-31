import { Component, computed, inject, input } from '@angular/core';
import { MasterList, RowInfo } from '../../../../core/master/master-list/master-list';
import { PAGE_SIZE } from '../../../../core/utils/config';
import { Column, queryRows } from '../../../../shared/utils/list-query';
import { statusText } from '../../../../shared/utils/noun';
import { Category } from '../../models/category';
import { CATEGORY } from '../../models/nouns';
import { CategoriesApi } from '../../services/categories-api';

@Component({
  selector: 'app-categories-page',
  imports: [MasterList],
  templateUrl: './categories-page.html',
})
export class CategoriesPage {
  protected readonly api = inject(CategoriesApi);
  protected readonly noun = CATEGORY;

  /** La URL es el estado de la lista: se comparte, se recarga y «atrás» funciona. */
  readonly q = input<string>();
  readonly status = input<string>();
  readonly sort = input<string>();
  readonly page = input<string>();

  protected readonly columns = computed((): Column<Category>[] => {
    return [
      { key: 'name', label: 'Nombre', value: (r) => r.name },
      { key: 'description', label: 'Descripción', value: (r) => r.description ?? '' },
      { key: 'status', label: 'Estado', value: (r) => statusText(CATEGORY, r.isActive) },
    ];
  });
  protected readonly info = (row: Category): RowInfo => ({
    id: row.categoryId,
    name: row.name,
    active: row.isActive,
  });
  protected readonly setActive = (id: number, active: boolean) => this.api.setActive(id, active);

  protected readonly list = computed(() => {
    if (!this.api.all.hasValue()) return undefined;
    const status = this.status() ?? 'active';
    const rows = this.api.all
      .value()
      .filter((row) => status === 'all' || row.isActive === (status !== 'retired'));
    return queryRows(rows, this.columns(), {
      text: this.q(),
      sort: this.sort() ?? 'name',
      page: Number(this.page()),
      pageSize: PAGE_SIZE,
    });
  });

  constructor() {
    this.api.all.reload(); // el maestro se comparte entre páginas: al entrar, se pone al día
  }
}
