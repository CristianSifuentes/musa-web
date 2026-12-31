import { computed, Directive, inject, input, signal } from '@angular/core';
import { FormGroup } from '@angular/forms';
import { Router } from '@angular/router';
import { HasUnsavedChanges } from '../guards/unsaved-changes';
import { ToastService } from '../services/toasts';
import { applyFieldErrors, toApiError } from '../utils/api-error';

/** Guardar, avisar y no perder cambios: lo que hacen igual todos los formularios de maestros. */
@Directive({ host: { '(window:beforeunload)': 'warnOnClose($event)' } })
export abstract class MasterFormPage implements HasUnsavedChanges {
  private readonly router = inject(Router);
  protected readonly toasts = inject(ToastService);

  /** De la ruta; sin id, es un alta. */
  readonly id = input<string>();
  protected readonly editing = computed(() => (this.id() === undefined ? null : Number(this.id())));
  protected readonly saving = signal(false);
  protected readonly problem = signal('');

  protected abstract readonly form: FormGroup;
  protected abstract readonly path: string;
  /** Envía el formulario a Musa y devuelve el nombre de lo guardado. */
  protected abstract send(id: number | null): Promise<string>;

  hasUnsavedChanges(): boolean {
    return this.form.dirty;
  }

  protected warnOnClose(event: BeforeUnloadEvent): void {
    if (this.form.dirty) event.preventDefault();
  }

  protected async save(): Promise<void> {
    if (this.saving()) return;
    this.form.markAllAsTouched();
    if (this.form.invalid) return this.focusFirstError();

    this.saving.set(true);
    this.problem.set('');
    try {
      const name = await this.send(this.editing());
      this.form.markAsPristine();
      this.toasts.success(`${name}: guardado.`);
      await this.router.navigate([this.path]);
    } catch (error) {
      const { message, fields } = toApiError(error);
      this.problem.set([message, ...applyFieldErrors(this.form, fields)].join(' '));
      this.focusFirstError();
    } finally {
      this.saving.set(false);
    }
  }

  private focusFirstError(): void {
    // Después de pintar: hasta entonces el campo no está marcado como inválido.
    setTimeout(() => document.querySelector<HTMLElement>('form [aria-invalid="true"]')?.focus());
  }
}
