import { httpResource } from '@angular/common/http';
import { Component, computed, effect, inject, untracked, viewChildren } from '@angular/core';
import {
  FormControl,
  NonNullableFormBuilder,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { FormActions } from '../../../../core/master/form-actions/form-actions';
import { FormShell } from '../../../../core/master/form-shell/form-shell';
import { MasterFormPage } from '../../../../core/master/master-form';
import { ProductsApi } from '../../../../core/services/products-api';
import { photoOf } from '../../../../core/utils/photos';
import { Field, InputA11y } from '../../../../shared/components/field/field';
import { activeOptions } from '../../../../shared/utils/options';
import { chosen, integer, money, notBlank } from '../../../../shared/utils/validators';
import { ProductPriceForm } from '../../components/product-price-form/product-price-form';
import { ProductStockForm } from '../../components/product-stock-form/product-stock-form';
import { QuickForm } from '../../components/quick-form/quick-form';
import { PRODUCT } from '../../models/nouns';
import { StockAdjustment, stockAdjustmentsUrl } from '../../models/stock-adjustment';
import { CategoriesApi } from '../../services/categories-api';

/** En un alta, precio y stock van con lo demás. Después, cada uno se cambia aparte, como en Musa. */
@Component({
  selector: 'app-product-form-page',
  imports: [
    ReactiveFormsModule,
    Field,
    InputA11y,
    FormShell,
    FormActions,
    ProductPriceForm,
    ProductStockForm,
  ],
  templateUrl: './product-form-page.html',
  styleUrl: './product-form-page.css',
})
export class ProductFormPage extends MasterFormPage {
  private readonly api = inject(ProductsApi);
  private readonly categories = inject(CategoriesApi);
  private readonly priceForm = viewChildren(ProductPriceForm);
  private readonly stockForm = viewChildren(ProductStockForm);
  protected readonly noun = PRODUCT;
  protected readonly path = '/products';
  protected readonly photo = photoOf;

  protected readonly form = inject(NonNullableFormBuilder).group({
    productCode: ['', [notBlank, Validators.maxLength(20)]],
    name: ['', [notBlank, Validators.maxLength(120)]],
    categoryId: [0, chosen],
    price: new FormControl<number | null>(null, [Validators.required, Validators.min(0), money]),
    stock: new FormControl<number | null>(null, [Validators.required, Validators.min(0), integer]),
    description: [''],
  });

  protected readonly row = computed(() =>
    this.api.all.hasValue()
      ? this.api.all.value().find((p) => p.productId === this.editing())
      : undefined,
  );
  private readonly existing = computed(() => this.row()?.productId);
  /** Si no se puede leer, no se enseña: no impide ajustar. */
  protected readonly history = httpResource<StockAdjustment[]>(() => {
    const id = this.existing();
    return id === undefined ? undefined : stockAdjustmentsUrl(id);
  });
  protected readonly changePrice = (price: number) => this.api.changePrice(this.existing()!, price);
  protected readonly adjustStock = async (delta: number, reason: string) => {
    const saved = await this.api.adjustStock(this.existing()!, delta, reason);
    this.history.reload();
    return saved;
  };
  protected readonly error = computed(() => this.api.all.error() ?? this.categories.all.error());
  protected readonly ready = computed(
    () => this.api.all.hasValue() && this.categories.all.hasValue(),
  );
  protected readonly missing = computed(
    () => this.editing() !== null && this.api.all.hasValue() && !this.row(),
  );
  protected readonly categoryOptions = computed(() =>
    activeOptions(
      this.categories.all.hasValue() ? this.categories.all.value() : [],
      (c) => c.categoryId,
      (c) => c.name,
      this.row()?.categoryId,
    ),
  );

  constructor() {
    super();
    this.categories.all.reload();
    effect(() => {
      const row = this.row();
      // Si los datos se recargan mientras alguien escribe, no se pisa lo que lleva escrito.
      if (row && untracked(() => !this.form.dirty))
        this.form.reset({ ...row, description: row.description ?? '' });
    });
  }

  override hasUnsavedChanges(): boolean {
    const quick: QuickForm[] = [...this.priceForm(), ...this.stockForm()];
    return this.form.dirty || quick.some((form) => form.dirty());
  }

  protected reload(): void {
    this.api.all.reload();
    this.categories.all.reload();
  }

  protected async send(id: number | null): Promise<string> {
    const { productCode, name, categoryId, description, price, stock } = this.form.getRawValue();
    const details = { productCode, name, categoryId, description: description.trim() || null };
    const saved = await (id === null
      ? this.api.create({ ...details, price: price!, stock: stock! })
      : this.api.update(id, details));
    return saved.name;
  }
}
