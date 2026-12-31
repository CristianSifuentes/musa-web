import { Component, computed, input, signal } from '@angular/core';
import { form, FormField, validate } from '@angular/forms/signals';
import { Product } from '../../../../core/models/product';
import { SignalField, SignalInput } from '../../../../shared/components/signal-field/signal-field';
import { formatInteger, formatMoment } from '../../../../shared/utils/format';
import { integer, maxChars, notBlank, notEmpty } from '../../../../shared/utils/rules';
import { StockAdjustment } from '../../models/stock-adjustment';
import { QuickForm } from '../quick-form/quick-form';

interface StockModel {
  delta: number | null;
  reason: string;
}

@Component({
  selector: 'app-product-stock-form',
  imports: [FormField, SignalField, SignalInput],
  templateUrl: './product-stock-form.html',
  styleUrls: ['../quick-form/quick-form.css', './product-stock-form.css'],
})
export class ProductStockForm extends QuickForm<StockModel> {
  readonly adjust = input.required<(delta: number, reason: string) => Promise<Product>>();
  /** Los últimos ajustes; vacío si no hay o no se pudieron leer. */
  readonly history = input<readonly StockAdjustment[]>([]);
  private readonly model = signal<StockModel>({ delta: null, reason: '' });
  protected readonly form = form(this.model, (p) => {
    notEmpty(p.delta);
    integer(p.delta);
    validate(p.delta, ({ value }) =>
      value() === 0 ? { kind: 'zero', message: 'Un ajuste de 0 no cambia nada.' } : undefined,
    );
    notBlank(p.reason);
    maxChars(p.reason, 255);
  });
  protected readonly current = computed(() => formatInteger(this.product().stock));
  protected readonly integer = formatInteger;
  protected readonly moment = formatMoment;

  /** Que el stock no quede negativo lo decide Musa: el que se ve aquí puede haber cambiado. */
  protected readonly hint = computed(() => {
    const { delta } = this.model();
    return delta && Number.isInteger(delta)
      ? `Quedarían ${formatInteger(this.product().stock + delta)}`
      : 'Negativo para restar, por ejemplo -2';
  });

  protected clear(): void {
    this.form().reset({ delta: null, reason: '' });
  }

  protected async send(): Promise<string> {
    const { delta, reason } = this.model();
    const saved = await this.adjust()(delta!, reason.trim());
    return `${saved.name}: el stock queda en ${formatInteger(saved.stock)}.`;
  }
}
