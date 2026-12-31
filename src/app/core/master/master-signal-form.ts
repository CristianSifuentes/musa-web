import { computed, Directive, inject, input, signal } from '@angular/core';
import { FieldTree } from '@angular/forms/signals';
import { Router } from '@angular/router';
import { HasUnsavedChanges } from '../guards/unsaved-changes';
import { FormSender } from '../services/form-sender';
import { ToastService } from '../services/toasts';

/** Guardar, avisar y no perder cambios: lo que hacen igual todos los formularios de maestros. */
@Directive({ host: { '(window:beforeunload)': 'warnOnClose($event)' } })
export abstract class MasterSignalForm<M extends object> implements HasUnsavedChanges {
  private readonly router = inject(Router);
  private readonly sender = inject(FormSender);
  protected readonly toasts = inject(ToastService);

  /** De la ruta; sin id, es un alta. */
  readonly id = input<string>();
  protected readonly editing = computed(() => (this.id() === undefined ? null : Number(this.id())));
  protected readonly problem = signal('');
  protected readonly saving = computed(() => this.form().submitting());

  protected abstract readonly form: FieldTree<M>;
  protected abstract readonly path: string;
  /** Envía el formulario a Musa y devuelve el nombre de lo guardado. */
  protected abstract send(id: number | null): Promise<string>;

  hasUnsavedChanges(): boolean {
    return this.form().dirty();
  }

  protected warnOnClose(event: BeforeUnloadEvent): void {
    if (this.form().dirty()) event.preventDefault();
  }

  protected async save(event: Event): Promise<void> {
    event.preventDefault(); // el envío es de la aplicación, no del navegador
    if (this.saving()) return;
    this.problem.set('');
    const sent = await this.sender.send(this.form, () => this.send(this.editing()));
    if (!sent.ok) {
      if (sent.error) this.problem.set([sent.error.message, ...sent.orphans].join(' '));
      return;
    }
    this.form().reset(); // ya no hay cambios que perder
    this.toasts.success(`${sent.value}: guardado.`);
    await this.router.navigate([this.path]);
  }
}
