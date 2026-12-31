import { Component, computed, inject, input } from '@angular/core';
import { Router } from '@angular/router';
import { MasterList, RowInfo } from '../../../../core/master/master-list/master-list';
import { Product } from '../../../../core/models/product';
import { ProductsApi } from '../../../../core/services/products-api';
import { PAGE_SIZE } from '../../../../core/utils/config';
import { thumbOf } from '../../../../core/utils/photos';
import { formatInteger, formatMoney } from '../../../../shared/utils/format';
import { Column, queryRows } from '../../../../shared/utils/list-query';
import { statusText } from '../../../../shared/utils/noun';
import { nameLookup } from '../../../../shared/utils/options';
import { PRODUCT } from '../../models/nouns';
import { CategoriesApi } from '../../services/categories-api';

@Component({
  selector: 'app-products-page',
  imports: [MasterList],
  templateUrl: './products-page.html',
})
export class ProductsPage {
  protected readonly api = inject(ProductsApi);
  private readonly categoriesApi = inject(CategoriesApi);
  private readonly router = inject(Router);
  protected readonly noun = PRODUCT;

  readonly q = input<string>();
  readonly status = input<string>();
  readonly sort = input<string>();
  readonly page = input<string>();
  readonly category = input<string>();

  protected readonly categoryId = computed(() => Number(this.category()) || null);
  protected readonly categories = computed(() =>
    (this.categoriesApi.all.hasValue() ? [...this.categoriesApi.all.value()] : []).sort((a, b) =>
      a.name.localeCompare(b.name, 'es'),
    ),
  );

  protected readonly columns = computed((): Column<Product>[] => {
    const category = nameLookup(
      this.categories(),
      (c) => c.categoryId,
      (c) => c.name,
    );
    return [
      {
        key: 'name',
        label: 'Nombre',
        value: (r) => r.name,
        thumb: (r) => thumbOf(r.productCode),
      },
      { key: 'code', label: 'Código', value: (r) => r.productCode },
      { key: 'category', label: 'Categoría', value: (r) => category(r.categoryId) },
      {
        key: 'price',
        label: 'Precio',
        numeric: true,
        value: (r) => r.price,
        display: (r) => formatMoney(r.price),
      },
      {
        key: 'stock',
        label: 'Stock',
        numeric: true,
        value: (r) => r.stock,
        display: (r) => formatInteger(r.stock),
      },
      { key: 'status', label: 'Estado', value: (r) => statusText(PRODUCT, r.isActive) },
    ];
  });
  protected readonly info = (row: Product): RowInfo => ({
    id: row.productId,
    name: row.name,
    active: row.isActive,
  });
  protected readonly setActive = (id: number, active: boolean) => this.api.setActive(id, active);

  protected readonly list = computed(() => {
    if (!this.api.all.hasValue()) return undefined;
    const status = this.status() ?? 'active';
    const category = this.categoryId();
    const rows = this.api.all
      .value()
      .filter((row) => status === 'all' || row.isActive === (status !== 'retired'))
      .filter((row) => category === null || row.categoryId === category);
    return queryRows(rows, this.columns(), {
      text: this.q(),
      sort: this.sort() ?? 'name',
      page: Number(this.page()),
      pageSize: PAGE_SIZE,
    });
  });

  constructor() {
    this.api.all.reload();
    this.categoriesApi.all.reload();
  }

  protected filterCategory(event: Event): void {
    const category = (event.target as HTMLSelectElement).value || null;
    void this.router.navigate([], {
      queryParams: { category, page: null },
      queryParamsHandling: 'merge',
    });
  }
}
