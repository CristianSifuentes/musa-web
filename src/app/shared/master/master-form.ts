import { Component, computed, Directive, inject, input, output, signal } from '@angular/core';
import { FormGroup } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { isOriginal, MasterTable } from '../../core/config';
import { applyFieldErrors, toApiError } from '../../core/http/api-error';
import { ToastService } from '../../core/ui/toasts';
import { HasUnsavedChanges } from '../form/unsaved-changes';
import { agree, Noun } from './noun';

/** Guardar, avisar y no perder cambios: lo que hacen igual todos los formularios de maestros. */
@Directive({ host: { '(window:beforeunload)': 'warnOnClose($event)' } })
export abstract class MasterFormPage implements HasUnsavedChanges {
  private readonly router = inject(Router);
  private readonly toasts = inject(ToastService);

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

/** Lo que rodea al formulario: título, carga, error, registro inexistente y solo lectura. El `<form>` va dentro. */
@Component({
  selector: 'app-form-shell',
  imports: [RouterLink],
  template: `
    <div class="page-head">
      <h1 tabindex="-1">{{ id() === null ? agree('Nuevo') : 'Editar' }} {{ noun().one }}</h1>
    </div>
    @if (missing()) {
      <p class="notice">
        No existe {{ article() }} {{ noun().one }} {{ id() }}.
        <a [routerLink]="path()">Volver a {{ noun().many }}</a>
      </p>
    } @else if (readOnly()) {
      <p class="notice">
        {{ name() || 'Este registro' }} es un dato original de SQLDeep y no se edita aquí.
        <a [routerLink]="path()">Volver a {{ noun().many }}</a>
      </p>
    } @else if (error()) {
      <div class="notice error" role="alert">
        <p>{{ message() }}</p>
        <button type="button" class="btn small" (click)="retry.emit()">Reintentar</button>
      </div>
    } @else if (!ready()) {
      <p class="muted" role="status">Cargando…</p>
    } @else {
      <ng-content />
    }
  `,
  styles: `
    .notice .btn {
      margin-top: 0.75rem;
    }
  `,
})
export class FormShell {
  readonly noun = input.required<Noun>();
  readonly table = input.required<MasterTable>();
  readonly path = input.required<string>();
  readonly id = input.required<number | null>();
  readonly ready = input.required<boolean>();
  readonly missing = input(false);
  readonly name = input('');
  readonly error = input<unknown>();
  readonly retry = output<void>();

  protected readonly readOnly = computed(() => {
    const id = this.id();
    return id !== null && isOriginal(this.table(), id);
  });
  protected readonly message = computed(() => toApiError(this.error()).message);
  protected readonly article = computed(() => (this.noun().feminine ? 'la' : 'el'));
  protected readonly agree = (word: string) => agree(this.noun(), word);
}

@Component({
  selector: 'app-form-actions',
  imports: [RouterLink],
  template: `
    @if (problem()) {
      <p class="notice error" role="alert">{{ problem() }}</p>
    }
    <div>
      <button class="btn primary" type="submit" [disabled]="saving()">
        {{ saving() ? 'Guardando…' : 'Guardar ' + noun().one }}
      </button>
      <a class="btn" [routerLink]="path()">Cancelar</a>
    </div>
  `,
  styles: `
    :host {
      display: grid;
      gap: 1.1rem;
    }
    div {
      display: flex;
      flex-wrap: wrap;
      gap: 0.5rem;
    }
  `,
})
export class FormActions {
  readonly noun = input.required<Noun>();
  readonly path = input.required<string>();
  readonly saving = input.required<boolean>();
  readonly problem = input.required<string>();
}
