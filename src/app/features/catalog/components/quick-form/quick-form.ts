import { Directive, input, output, signal } from '@angular/core';
import { FormGroup } from '@angular/forms';
import { Product } from '../../../../core/models/product';
import { applyFieldErrors, toApiError } from '../../../../core/utils/api-error';

/** Un cambio pequeño que se aplica sin salir de la página. Quien la usa lo envía a Musa y avisa del resultado. */
@Directive()
export abstract class QuickForm {
  readonly product = input.required<Product>();
  /** Ya se aplicó: lo que hay que contar. */
  readonly done = output<string>();
  protected readonly saving = signal(false);
  protected readonly problem = signal('');

  protected abstract readonly form: FormGroup;
  /** Pide el cambio y devuelve lo que se avisa. */
  protected abstract send(): Promise<string>;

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
      const message = await this.send();
      this.form.reset();
      this.done.emit(message);
    } catch (error) {
      const { message, fields } = toApiError(error);
      this.problem.set([message, ...applyFieldErrors(this.form, fields)].join(' '));
    } finally {
      this.saving.set(false);
    }
  }
}
