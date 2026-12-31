import { inject, Injectable } from '@angular/core';
import { FieldTree, submit } from '@angular/forms/signals';
import { AnyField, Refusals } from '../../shared/utils/refusals';
import { ApiError, toApiError } from '../utils/api-error';

export type Sent<T> = { ok: true; value: T } | { ok: false; error?: ApiError; orphans: string[] };

/**
 * Enviar un formulario a Musa, igual en todos: con algo mal escrito no se envía y el foco va ahí; si Musa rechaza un campo, el
 * mensaje queda en él. Volver a enviar siempre envía, y un doble clic envía una vez.
 */
@Injectable({ providedIn: 'root' })
export class FormSender {
  private readonly refusals = inject(Refusals);

  async send<M, T>(form: FieldTree<M>, action: () => Promise<T>): Promise<Sent<T>> {
    const tree = form as AnyField;
    if (tree().submitting()) return { ok: false, orphans: [] };
    this.refusals.clear(tree);
    tree().markAsTouched();
    if (tree().invalid()) {
      tree().errorSummary()[0].fieldTree().focusBoundControl();
      return { ok: false, orphans: [] };
    }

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
    if (!result.ok) this.refusals.firstOf(tree)?.().focusBoundControl();
    return result;
  }
}
