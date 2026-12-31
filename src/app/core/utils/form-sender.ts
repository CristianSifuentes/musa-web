import { inject, Injectable } from '@angular/core';
import { FieldTree, ReadonlyFieldTree, submit } from '@angular/forms/signals';
import { AnyField, Refusals } from '../../shared/utils/refusals';
import { ApiError, toApiError } from './api-error';

export type Sent<T> = { ok: true; value: T } | { ok: false; error?: ApiError; orphans: string[] };

/**
 * Enviar un formulario a Musa, igual en todos: con algo mal escrito no se envía y el foco va ahí; si Musa rechaza un campo, el
 * mensaje queda en él. Volver a enviar siempre envía, y un doble clic envía una vez.
 */
@Injectable({ providedIn: 'root' })
export class FormSender {
  private readonly refusals = inject(Refusals);

  /** ¿Se puede enviar? Si no, señala lo que falta y lleva el foco al primer campo mal escrito. */
  ready<M>(form: FieldTree<M>): boolean {
    const tree = form as AnyField;
    tree().markAsTouched();
    if (tree().valid()) return true;
    focusFirst(
      tree()
        .errorSummary()
        .map((error) => error.fieldTree),
    );
    return false;
  }

  async send<M, T>(form: FieldTree<M>, action: () => Promise<T>): Promise<Sent<T>> {
    const tree = form as AnyField;
    if (tree().submitting()) return { ok: false, orphans: [] };
    this.refusals.clear(tree);
    if (!this.ready(form)) return { ok: false, orphans: [] };

    let result: Sent<T> = { ok: false, orphans: [] };
    await submit(form, async () => {
      try {
        result = { ok: true, value: await action() };
      } catch (cause) {
        const error = toApiError(cause);
        // Devolvérselo a Angular bloquearía el siguiente envío (D54).
        result = { ok: false, error, orphans: this.refusals.set(tree, error.fields) };
      }
    });
    if (!result.ok) focusFirst(this.refusals.fieldsOf(tree));
    return result;
  }
}

/** Lleva el foco al que está antes en la pantalla: Angular los da en otro orden cuando unos aparecen y desaparecen. */
function focusFirst(fields: readonly ReadonlyFieldTree<unknown>[]): void {
  const elements = fields.flatMap((field) =>
    field()
      .formFieldBindings()
      .map((binding) => binding.element),
  );
  const [first] = elements.sort((a, b) =>
    a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1,
  );
  first?.focus();
}
