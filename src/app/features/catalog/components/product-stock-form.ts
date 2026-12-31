import { httpResource } from '@angular/common/http';
import { Component, computed } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import {
  AbstractControl,
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { Product } from '../../../core/models/product';
import { Field, InputA11y } from '../../../shared/components/field';
import { formatInteger, formatMoment } from '../../../shared/utils/format';
import { integer, notBlank } from '../../../shared/utils/validators';
import { StockAdjustment, stockAdjustmentsUrl } from '../models/stock-adjustment';
import { QuickForm } from './quick-form';

@Component({
  selector: 'app-product-stock-form',
  imports: [ReactiveFormsModule, Field, InputA11y],
  templateUrl: './product-stock-form.html',
  styleUrls: ['./quick-form.css', './product-stock-form.css'],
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
