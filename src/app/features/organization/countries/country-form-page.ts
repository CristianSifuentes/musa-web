import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { isOriginal } from '../../../core/config';
import { applyFieldErrors, toApiError } from '../../../core/http/api-error';
import { ToastService } from '../../../core/ui/toasts';
import { Field, InputA11y } from '../../../shared/form/field';
import { HasUnsavedChanges } from '../../../shared/form/unsaved-changes';
import { CountriesApi } from './countries-api';
import { countryCode, notBlank } from './country-validators';

@Component({
  selector: 'app-country-form-page',
  imports: [ReactiveFormsModule, RouterLink, Field, InputA11y],
  host: { '(window:beforeunload)': 'warnOnClose($event)' },
  template: `
    <div class="page-head">
      <h1 tabindex="-1">{{ id() ? 'Editar país' : 'Nuevo país' }}</h1>
    </div>

    @if (id() && api.all.error()) {
      <div class="notice error" role="alert">
        <p>{{ loadError() }}</p>
        <button type="button" class="btn small" (click)="api.all.reload()">Reintentar</button>
      </div>
    } @else if (id() && !api.all.hasValue()) {
      <p class="muted" role="status">Cargando el país…</p>
    } @else if (id() && !country()) {
      <p class="notice">
        No existe el país {{ id() }}. <a routerLink="/countries">Volver a países</a>
      </p>
    } @else if (readOnly()) {
      <p class="notice">
        {{ country()?.name }} es un dato original de SQLDeep y no se edita aquí.
        <a routerLink="/countries">Volver a países</a>
      </p>
    } @else {
      <form class="panel" [formGroup]="form" (ngSubmit)="save()">
        <app-field
          for="code"
          label="Código"
          hint="Dos letras mayúsculas (ISO 3166-1), por ejemplo MX"
          [control]="form.controls.countryCode"
        >
          <input
            appInput
            id="code"
            class="code"
            formControlName="countryCode"
            autocomplete="off"
            maxlength="2"
          />
        </app-field>
        <app-field for="name" label="Nombre" [control]="form.controls.name">
          <input appInput id="name" formControlName="name" autocomplete="off" />
        </app-field>
        <app-field for="continent" label="Continente" [control]="form.controls.continent">
          <input
            appInput
            id="continent"
            formControlName="continent"
            autocomplete="off"
            list="continents"
          />
        </app-field>
        <datalist id="continents">
          @for (name of continents(); track name) {
            <option [value]="name"></option>
          }
        </datalist>
        @if (problem()) {
          <p class="notice error" role="alert">{{ problem() }}</p>
        }
        <div class="actions">
          <button class="btn primary" type="submit" [disabled]="saving()">
            {{ saving() ? 'Guardando…' : 'Guardar país' }}
          </button>
          <a class="btn" routerLink="/countries">Cancelar</a>
        </div>
      </form>
    }
  `,
  styles: `
    form {
      display: grid;
      gap: 1.1rem;
      max-width: 34rem;
    }
    .code {
      width: 6rem;
      text-transform: uppercase;
    }
    .actions {
      display: flex;
      gap: 0.5rem;
    }
  `,
})
export class CountryFormPage implements HasUnsavedChanges {
  protected readonly api = inject(CountriesApi);
  private readonly router = inject(Router);
  private readonly toasts = inject(ToastService);

  /** De la ruta; sin id, es un alta. */
  readonly id = input<string>();

  protected readonly form = inject(NonNullableFormBuilder).group({
    countryCode: ['', [Validators.required, countryCode]],
    name: ['', [notBlank, Validators.maxLength(60)]],
    continent: ['', [notBlank, Validators.maxLength(40)]],
  });
  protected readonly saving = signal(false);
  protected readonly problem = signal('');

  private readonly countries = computed(() =>
    this.api.all.hasValue() ? this.api.all.value() : [],
  );
  protected readonly country = computed(() =>
    this.countries().find((c) => c.countryId === Number(this.id())),
  );
  protected readonly readOnly = computed(
    () => !!this.id() && isOriginal('countries', Number(this.id())),
  );
  protected readonly loadError = computed(() => toApiError(this.api.all.error()).message);
  protected readonly continents = computed(() =>
    [...new Set(this.countries().map((c) => c.continent))].sort(),
  );

  constructor() {
    effect(() => {
      const country = this.country();
      // Si la lista se recarga mientras alguien escribe, no se pisa lo que lleva escrito.
      if (country && untracked(() => !this.form.dirty)) this.form.reset(country);
    });
  }

  hasUnsavedChanges(): boolean {
    return this.form.dirty;
  }

  protected warnOnClose(event: BeforeUnloadEvent): void {
    if (this.form.dirty) event.preventDefault();
  }

  protected async save(): Promise<void> {
    if (this.saving()) return;
    this.form.markAllAsTouched();
    if (this.form.invalid) {
      this.focusFirstError();
      return;
    }

    this.saving.set(true);
    this.problem.set('');
    try {
      const value = this.form.getRawValue();
      const input = { ...value, countryCode: value.countryCode.toUpperCase() };
      const saved = await (this.id()
        ? this.api.update(Number(this.id()), input)
        : this.api.create(input));
      this.form.markAsPristine();
      this.toasts.success(`${saved.name}: guardado.`);
      await this.router.navigate(['/countries']);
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
