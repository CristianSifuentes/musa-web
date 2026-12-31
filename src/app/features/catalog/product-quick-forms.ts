import { httpResource } from '@angular/common/http';
import { Component, computed, Directive, inject, input, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import {
  AbstractControl,
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { Product, ProductsApi, StockAdjustment, stockAdjustmentsUrl } from '../../api/catalog';
import { applyFieldErrors, toApiError } from '../../core/http/api-error';
import { ToastService } from '../../core/ui/toasts';
import { Field, InputA11y } from '../../shared/form/field';
import { integer, money, notBlank } from '../../shared/form/validators';
import { formatInteger, formatMoment, formatMoney } from '../../shared/list/format';

/** Un cambio pequeño que se aplica sin salir de la página. */
@Directive()
export abstract class QuickForm {
  protected readonly api = inject(ProductsApi);
  private readonly toasts = inject(ToastService);
  readonly product = input.required<Product>();
  protected readonly saving = signal(false);
  protected readonly problem = signal('');

  protected abstract readonly form: FormGroup;
  /** Aplica el cambio en Musa y devuelve lo que se avisa. */
  protected abstract send(product: Product): Promise<string>;

  dirty(): boolean {
    return this.form.dirty;
  }

  protected async save(): Promise<void> {
    if (this.saving()) return;
    this.form.markAllAsTouched();
    if (this.form.invalid) return;
    this.saving.set(true);
    this.problem.set('');
    try {
      const message = await this.send(this.product());
      this.form.reset();
      this.toasts.success(message);
    } catch (error) {
      const { message, fields } = toApiError(error);
      this.problem.set([message, ...applyFieldErrors(this.form, fields)].join(' '));
    } finally {
      this.saving.set(false);
    }
  }
}

@Component({
  selector: 'app-product-price-form',
  imports: [ReactiveFormsModule, Field, InputA11y],
  templateUrl: './product-price-form.html',
  styleUrl: './product-quick-forms.css',
})
export class ProductPriceForm extends QuickForm {
  protected readonly form = new FormGroup({
    price: new FormControl<number | null>(null, [Validators.required, Validators.min(0), money]),
  });
  protected readonly current = computed(() => formatMoney(this.product().price));

  protected async send(product: Product): Promise<string> {
    const saved = await this.api.changePrice(product.productId, this.form.getRawValue().price!);
    return `${saved.name}: precio cambiado a ${formatMoney(saved.price)}.`;
  }
}

@Component({
  selector: 'app-product-stock-form',
  imports: [ReactiveFormsModule, Field, InputA11y],
  templateUrl: './product-stock-form.html',
  styleUrls: ['./product-quick-forms.css', './product-stock-form.css'],
})
export class ProductStockForm extends QuickForm {
  protected readonly form = new FormGroup({
    delta: new FormControl<number | null>(null, [
      Validators.required,
      integer,
      ({ value }: AbstractControl<number | null>) =>
        value === 0 ? { zero: 'Un ajuste de 0 no cambia nada.' } : null,
    ]),
    reason: new FormControl('', {
      nonNullable: true,
      validators: [notBlank, Validators.maxLength(255)],
    }),
  });
  protected readonly current = computed(() => formatInteger(this.product().stock));
  protected readonly integer = formatInteger;
  protected readonly moment = formatMoment;
  private readonly productId = computed(() => this.product().productId);
  /** Si no se puede leer, no se enseña: no impide ajustar. */
  protected readonly history = httpResource<StockAdjustment[]>(
    () => stockAdjustmentsUrl(this.productId()),
    {
      defaultValue: [],
    },
  );
  private readonly value = toSignal(this.form.controls.delta.valueChanges, { initialValue: null });

  /** Que el stock no quede negativo lo decide Musa: el que se ve aquí puede haber cambiado. */
  protected readonly hint = computed(() => {
    const delta = this.value();
    return delta && Number.isInteger(delta)
      ? `Quedarían ${formatInteger(this.product().stock + delta)}`
      : 'Negativo para restar, por ejemplo -2';
  });

  protected async send(product: Product): Promise<string> {
    const { delta, reason } = this.form.getRawValue();
    const saved = await this.api.adjustStock(product.productId, delta!, reason.trim());
    this.history.reload();
    return `${saved.name}: el stock queda en ${formatInteger(saved.stock)}.`;
  }
}
