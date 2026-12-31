import { Component, computed, input } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import {
  AbstractControl,
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { Product } from '../../../../core/models/product';
import { Field, InputA11y } from '../../../../shared/components/field/field';
import { formatInteger, formatMoment } from '../../../../shared/utils/format';
import { integer, notBlank } from '../../../../shared/utils/validators';
import { StockAdjustment } from '../../models/stock-adjustment';
import { QuickForm } from '../quick-form/quick-form';

@Component({
  selector: 'app-product-stock-form',
  imports: [ReactiveFormsModule, Field, InputA11y],
  templateUrl: './product-stock-form.html',
  styleUrls: ['../quick-form/quick-form.css', './product-stock-form.css'],
})
export class ProductStockForm extends QuickForm {
  readonly adjust = input.required<(delta: number, reason: string) => Promise<Product>>();
  /** Los últimos ajustes; vacío si no hay o no se pudieron leer. */
  readonly history = input<readonly StockAdjustment[]>([]);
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
  private readonly value = toSignal(this.form.controls.delta.valueChanges, { initialValue: null });

  /** Que el stock no quede negativo lo decide Musa: el que se ve aquí puede haber cambiado. */
  protected readonly hint = computed(() => {
    const delta = this.value();
    return delta && Number.isInteger(delta)
      ? `Quedarían ${formatInteger(this.product().stock + delta)}`
      : 'Negativo para restar, por ejemplo -2';
  });

  protected async send(): Promise<string> {
    const { delta, reason } = this.form.getRawValue();
    const saved = await this.adjust()(delta!, reason.trim());
    return `${saved.name}: el stock queda en ${formatInteger(saved.stock)}.`;
  }
}
