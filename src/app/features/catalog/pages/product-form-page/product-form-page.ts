import { httpResource } from '@angular/common/http';
import { Component, computed, inject, viewChildren } from '@angular/core';
import { form, FormField } from '@angular/forms/signals';
import { FormActions } from '../../../../core/master/form-actions/form-actions';
import { FormShell } from '../../../../core/master/form-shell/form-shell';
import { MasterSignalForm } from '../../../../core/master/master-signal-form';
import { ProductsApi } from '../../../../core/services/products-api';
import { photoOf } from '../../../../core/utils/photos';
import { SignalField, SignalInput } from '../../../../shared/components/signal-field/signal-field';
import { editable } from '../../../../shared/utils/editable';
import { activeOptions } from '../../../../shared/utils/options';
import {
  integer,
  maxChars,
  money,
  notBlank,
  notEmpty,
  notNegative,
} from '../../../../shared/utils/rules';
import { ProductPriceForm } from '../../components/product-price-form/product-price-form';
import { ProductStockForm } from '../../components/product-stock-form/product-stock-form';
import { QuickForm } from '../../components/quick-form/quick-form';
import { PRODUCT } from '../../models/nouns';
import { StockAdjustment, stockAdjustmentsUrl } from '../../models/stock-adjustment';
import { CategoriesApi } from '../../services/categories-api';

interface ProductModel {
  productCode: string;
  name: string;
  /** El id, como texto: una lista desplegable solo da texto. Se convierte al enviar. */
  categoryId: string;
  /** En una edición no se enseñan ni se envían: cada uno se cambia aparte. */
  price: number | null;
  stock: number | null;
  description: string;
}

/** En un alta, precio y stock van con lo demás. Después, cada uno se cambia aparte, como en Musa. */
@Component({
  selector: 'app-product-form-page',
  imports: [
    FormField,
    SignalField,
    SignalInput,
    FormShell,
    FormActions,
    ProductPriceForm,
    ProductStockForm,
  ],
  templateUrl: './product-form-page.html',
  styleUrl: './product-form-page.css',
})
export class ProductFormPage extends MasterSignalForm<ProductModel> {
  private readonly api = inject(ProductsApi);
  private readonly categories = inject(CategoriesApi);
  private readonly priceForm = viewChildren(ProductPriceForm);
  private readonly stockForm = viewChildren(ProductStockForm);
  protected readonly noun = PRODUCT;
  protected readonly path = '/products';
  protected readonly photo = photoOf;

  protected readonly row = computed(() =>
    this.api.all.hasValue()
      ? this.api.all.value().find((p) => p.productId === this.editing())
      : undefined,
  );

  private readonly model = editable(this.row, (row): ProductModel => ({
    productCode: row?.productCode ?? '',
    name: row?.name ?? '',
    categoryId: row ? String(row.categoryId) : '',
    price: row?.price ?? null,
    stock: row?.stock ?? null,
    description: row?.description ?? '',
  }));
  protected readonly form = form(this.model, (p) => {
    notBlank(p.productCode);
    maxChars(p.productCode, 20);
    notBlank(p.name);
    maxChars(p.name, 120);
    notBlank(p.categoryId);
    notEmpty(p.price);
    notNegative(p.price);
    money(p.price);
    notEmpty(p.stock);
    notNegative(p.stock);
    integer(p.stock);
  });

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
  }

  override hasUnsavedChanges(): boolean {
    const quick: QuickForm[] = [...this.priceForm(), ...this.stockForm()];
    return this.form().dirty() || quick.some((form) => form.dirty());
  }

  protected reload(): void {
    this.api.all.reload();
    this.categories.all.reload();
  }

  protected async send(id: number | null): Promise<string> {
    const { productCode, name, categoryId, description, price, stock } = this.model();
    const details = {
      productCode,
      name,
      categoryId: Number(categoryId),
      description: description.trim() || null,
    };
    const saved = await (id === null
      ? this.api.create({ ...details, price: price!, stock: stock! })
      : this.api.update(id, details));
    return saved.name;
  }
}
