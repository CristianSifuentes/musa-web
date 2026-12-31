import { Directive, inject, input, signal } from '@angular/core';
import { FormGroup } from '@angular/forms';
import { Product } from '../../../core/models/product';
import { ProductsApi } from '../../../core/services/products-api';
import { ToastService } from '../../../core/services/toasts';
import { applyFieldErrors, toApiError } from '../../../core/utils/api-error';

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
