import { Component, computed, Directive, inject, input, Signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { AbstractControl, NgControl } from '@angular/forms';
import { map, startWith, switchMap } from 'rxjs';

const MESSAGES: Record<string, (detail: { requiredLength?: number }) => string> = {
  required: () => 'Este campo es obligatorio.',
  maxlength: (d) => `Tiene como máximo ${d.requiredLength} caracteres.`,
  min: () => 'No puede ser negativo.',
};

/** El primer error visible de un control. El del servidor ya viene escrito; los demás se traducen aquí. */
export function firstError(control: AbstractControl): string | null {
  if (!control.touched || !control.errors) return null;
  const [key, detail] = Object.entries(control.errors)[0];
  return typeof detail === 'string'
    ? detail
    : (MESSAGES[key]?.(detail) ?? 'El valor no es válido.');
}

/** Los formularios reactivos no son signals: esto convierte sus eventos en uno para que la vista se entere sin zone.js. */
function errorOf(control: Signal<AbstractControl>): Signal<string | null> {
  return toSignal(
    toObservable(control).pipe(
      switchMap((c) =>
        c.events.pipe(
          startWith(null),
          map(() => firstError(c)),
        ),
      ),
    ),
    { initialValue: null },
  );
}

/** Etiqueta, ayuda y error de un campo. El control va dentro, con `appInput` y el mismo id que `for`. */
@Component({
  selector: 'app-field',
  template: `
    <label [attr.for]="for()">{{ label() }}</label>
    <ng-content />
    @if (error(); as message) {
      <p class="error" [id]="for() + '-help'">{{ message }}</p>
    } @else if (hint()) {
      <p class="muted" [id]="for() + '-help'">{{ hint() }}</p>
    }
  `,
  styles: `
    :host {
      display: grid;
      align-content: start; /* en una fila, un campo con ayuda no estira al de al lado */
      gap: 0.3rem;
    }
    label {
      font-weight: 600;
    }
    p {
      font-size: 0.875rem;
    }
    .error {
      color: var(--danger);
    }
  `,
})
export class Field {
  readonly for = input.required<string>();
  readonly label = input.required<string>();
  readonly hint = input('');
  readonly control = input.required<AbstractControl>();
  protected readonly error = errorOf(this.control);
}

/** Une el control con su error para los lectores de pantalla. */
@Directive({
  selector: '[appInput]',
  host: {
    class: 'input',
    // Con `[id]`, Angular entrega el valor a esta directiva y no al elemento: sin esto, su etiqueta queda suelta.
    '[id]': 'id()',
    '[attr.aria-invalid]': 'error() ? true : null',
    '[attr.aria-describedby]': 'id() + "-help"',
  },
})
export class InputA11y {
  readonly id = input.required<string>();
  private readonly ngControl = inject(NgControl, { self: true });
  private readonly ready = computed(() => {
    this.id(); // el control existe cuando ya llegaron las entradas
    return this.ngControl.control as AbstractControl;
  });
  protected readonly error = errorOf(this.ready);
}
