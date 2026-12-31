import { computed, Directive, inject, input, output, signal } from '@angular/core';
import { FieldTree } from '@angular/forms/signals';
import { Product } from '../../../../core/models/product';
import { FormSender } from '../../../../core/utils/form-sender';

/** Un cambio pequeño que se aplica sin salir de la página. Quien la usa lo envía a Musa y avisa del resultado. */
@Directive()
export abstract class QuickForm<M extends object> {
  private readonly sender = inject(FormSender);
  readonly product = input.required<Product>();
  /** Ya se aplicó: lo que hay que contar. */
  readonly done = output<string>();
  protected readonly problem = signal('');
  protected readonly saving = computed(() => this.form().submitting());

  protected abstract readonly form: FieldTree<M>;
  /** Deja el formulario como al principio. */
  protected abstract clear(): void;
  /** Pide el cambio y devuelve lo que se avisa. */
  protected abstract send(): Promise<string>;

  dirty(): boolean {
    return this.form().dirty();
  }

  protected async save(event: Event): Promise<void> {
    event.preventDefault(); // el envío es de la aplicación, no del navegador
    if (this.saving()) return;
    this.problem.set('');
    const sent = await this.sender.send(this.form, () => this.send());
    if (sent.ok) {
      this.clear();
      this.done.emit(sent.value);
    } else if (sent.error) this.problem.set([sent.error.message, ...sent.orphans].join(' '));
  }
}
