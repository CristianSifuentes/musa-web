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

const QUICK_STYLES = `
  h2 {
    font-size: 1.25rem;
  }
  strong {
    font-variant-numeric: tabular-nums;
  }
`;

@Component({
  selector: 'app-product-price-form',
  imports: [ReactiveFormsModule, Field, InputA11y],
  template: `
    <form class="panel form" [formGroup]="form" (ngSubmit)="save()">
      <h2>Precio</h2>
      <p>
        Actual: <strong>{{ current() }}</strong>
      </p>
      <app-field
        for="new-price"
        label="Precio nuevo"
        hint="Los pedidos ya hechos conservan el suyo"
        [control]="form.controls.price"
      >
        <input appInput id="new-price" type="number" step="any" min="0" formControlName="price" />
      </app-field>
      @if (problem()) {
        <p class="notice error" role="alert">{{ problem() }}</p>
      }
      <div>
        <button class="btn btn-secondary" type="submit" [disabled]="saving()">
          Cambiar precio
        </button>
      </div>
    </form>
  `,
  styles: QUICK_STYLES,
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
  template: `
    <form class="panel form" [formGroup]="form" (ngSubmit)="save()">
      <h2>Stock</h2>
      <p>
        Actual: <strong>{{ current() }}</strong>
      </p>
      <app-field
        for="delta"
        label="Unidades que entran o salen"
        [hint]="hint()"
        [control]="form.controls.delta"
      >
        <input appInput id="delta" type="number" step="1" formControlName="delta" />
      </app-field>
      <app-field for="reason" label="Motivo" [control]="form.controls.reason">
        <input appInput id="reason" formControlName="reason" autocomplete="off" />
      </app-field>
      @if (problem()) {
        <p class="notice error" role="alert">{{ problem() }}</p>
      }
      <div>
        <button class="btn btn-secondary" type="submit" [disabled]="saving()">Ajustar stock</button>
      </div>
    </form>
    @if (history.hasValue() && history.value().length) {
      <section class="panel" aria-label="Últimos ajustes">
        <h2>Últimos ajustes</h2>
        <ol>
          @for (row of history.value(); track row.stockAdjustmentId) {
            <li>
              <strong>{{ row.delta > 0 ? '+' : '' }}{{ integer(row.delta) }}</strong>
              {{ row.reason }}
              <span class="text-muted"
                >{{ moment(row.createdUtc) }} · de {{ integer(row.oldStock) }} a
                {{ integer(row.newStock) }}</span
              >
            </li>
          }
        </ol>
      </section>
    }
  `,
  styles: [
    QUICK_STYLES,
    `
      :host {
        display: grid;
        gap: 1.25rem;
      }
      ol {
        max-height: 18rem;
        margin: 0.5rem 0 0;
        padding: 0;
        overflow-y: auto;
        list-style: none;
      }
      li {
        padding: 0.5rem 0;
        border-top: 1px solid var(--color-line);
        overflow-wrap: anywhere;
      }
      li span {
        display: block;
        font-size: 0.875rem;
      }
    `,
  ],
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
