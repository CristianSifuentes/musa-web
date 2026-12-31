import { Component, computed, Directive, inject, input, Signal } from '@angular/core';
import { FORM_FIELD } from '@angular/forms/signals';
import { AnyField, Refusals } from '../../utils/refusals';

/** Lo que Musa rechazó o, después de pasar por el campo, la primera regla que incumple. */
function errorOf(field: () => AnyField): Signal<string | null> {
  const refusals = inject(Refusals);
  return computed(() => {
    const refused = refusals.messageOf(field());
    if (refused) return refused;
    const state = field()();
    const [broken] = state.touched() ? state.errors() : [];
    // Sin mensaje, el aviso es del navegador: un número a medio escribir, por ejemplo «1e».
    return broken ? (broken.message ?? 'El valor no es válido.') : null;
  });
}

/** Etiqueta, ayuda y error de un campo. El control va dentro, con `appInput` y el mismo id que `for`. */
@Component({
  selector: 'app-field',
  templateUrl: './signal-field.html',
  styleUrl: './signal-field.css',
})
export class SignalField {
  readonly for = input.required<string>();
  readonly label = input.required<string>();
  readonly hint = input('');
  readonly field = input.required<AnyField>();
  protected readonly error = errorOf(this.field);
}

/** Une el control con su error para los lectores de pantalla. */
@Directive({
  selector: '[appInput]',
  host: {
    class: 'input-line control',
    // Con `[id]`, Angular entrega el valor a esta directiva y no al elemento: sin esto, su etiqueta queda suelta.
    '[id]': 'id()',
    '[attr.aria-invalid]': 'error() ? true : null',
    '[attr.aria-describedby]': 'id() + "-help"',
  },
})
export class SignalInput {
  readonly id = input.required<string>();
  private readonly bound = inject(FORM_FIELD, { self: true });
  protected readonly error = errorOf(() => this.bound.field());
}
