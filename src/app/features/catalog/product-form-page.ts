import { Component, computed, effect, inject, untracked, viewChildren } from '@angular/core';
import {
  FormControl,
  NonNullableFormBuilder,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { CategoriesApi, ProductsApi } from '../../api/catalog';
import { photoOf } from '../../core/photos';
import { Field, InputA11y } from '../../shared/form/field';
import { chosen, integer, money, notBlank } from '../../shared/form/validators';
import { FormActions, FormShell, MasterFormPage } from '../../shared/master/master-form';
import { activeOptions } from '../../shared/master/options';
import { PRODUCT } from './nouns';
import { ProductPriceForm, ProductStockForm, QuickForm } from './product-quick-forms';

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
  template: `
    <app-form-shell
      [noun]="noun"
      table="products"
      [path]="path"
      [id]="editing()"
      [ready]="ready()"
      [missing]="missing()"
      [name]="row()?.name ?? ''"
      [error]="error()"
      (retry)="reload()"
    >
      <div class="layout">
        <form class="form" [formGroup]="form" (ngSubmit)="save()">
          <div class="pair">
            <app-field
              for="code"
              label="Código"
              hint="Único, hasta 20 caracteres"
              [control]="form.controls.productCode"
            >
              <input appInput id="code" formControlName="productCode" autocomplete="off" />
            </app-field>
            <app-field for="category" label="Categoría" [control]="form.controls.categoryId">
              <select appInput id="category" formControlName="categoryId">
                <option [ngValue]="0" disabled>Elige una categoría</option>
                @for (option of categoryOptions(); track option.id) {
                  <option [ngValue]="option.id">{{ option.label }}</option>
                }
              </select>
            </app-field>
          </div>
          <app-field for="name" label="Nombre" [control]="form.controls.name">
            <input appInput id="name" formControlName="name" autocomplete="off" />
          </app-field>
          @if (editing() === null) {
            <div class="pair">
              <app-field for="price" label="Precio" [control]="form.controls.price">
                <input
                  appInput
                  id="price"
                  type="number"
                  step="any"
                  min="0"
                  formControlName="price"
                />
              </app-field>
              <app-field for="stock" label="Stock inicial" [control]="form.controls.stock">
                <input appInput id="stock" type="number" step="1" min="0" formControlName="stock" />
              </app-field>
            </div>
          }
          <app-field
            for="description"
            label="Descripción"
            hint="Opcional"
            [control]="form.controls.description"
          >
            <textarea appInput id="description" rows="4" formControlName="description"></textarea>
          </app-field>
          <app-form-actions [noun]="noun" [path]="path" [saving]="saving()" [problem]="problem()" />
        </form>

        @if (editing() !== null && row(); as product) {
          <div class="side">
            @if (photo(product.productCode); as src) {
              <img [src]="src" [alt]="'Foto de ' + product.name" />
            }
            <app-product-price-form [product]="product" />
            <app-product-stock-form [product]="product" />
          </div>
        }
      </div>
    </app-form-shell>
  `,
  styles: `
    .layout {
      display: grid;
      grid-template-columns: minmax(0, 1fr) 22rem;
      align-items: start;
      gap: 3rem clamp(2rem, 6vw, 6rem);
    }
    .side {
      display: grid;
      gap: 1.25rem;
    }
    img {
      width: 100%;
      aspect-ratio: 4 / 5;
      object-fit: cover;
    }
    @media (width < 64rem) {
      .layout {
        grid-template-columns: minmax(0, 1fr);
      }
      img {
        max-width: 22rem;
      }
    }
  `,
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
