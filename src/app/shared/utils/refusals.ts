import { Injectable, signal } from '@angular/core';
import { FieldTree, isFieldTree } from '@angular/forms/signals';

/** Un campo o un formulario, sin importar qué guarda. */
export type AnyField = FieldTree<unknown>;
interface Refusal {
  form: AnyField;
  field: AnyField;
  value: unknown;
  message: string;
}

/**
 * Lo que Musa rechazó, en su campo, mientras el campo siga igual (D54). Va aparte de las reglas del formulario a propósito:
 * si se le devolviera a Angular, volver a enviar no haría nada hasta editar algo (angular#67882), y aquí reintentar es seguro.
 */
@Injectable({ providedIn: 'root' })
export class Refusals {
  private readonly all = signal<readonly Refusal[]>([]);

  messageOf(field: AnyField): string | null {
    const refusal = this.all().find((r) => r.field === field);
    return refusal && refusal.value === field().value() ? refusal.message : null;
  }

  fieldsOf(form: AnyField): AnyField[] {
    return this.all().flatMap((r) => (r.form === form ? [r.field] : []));
  }

  clear(form: AnyField): void {
    this.all.update((all) => all.filter((r) => r.form !== form));
  }

  /** Pone cada mensaje en su campo (`city`, `delivery.street`). Devuelve los que no tienen campo, para mostrarlos aparte. */
  set(form: AnyField, messages: Record<string, string>): string[] {
    const refusals: Refusal[] = [];
    const orphans: string[] = [];
    for (const [path, message] of Object.entries(messages)) {
      const field = path
        .split('.')
        .reduce<unknown>((at, key) => (at as Record<string, unknown> | undefined)?.[key], form);
      const value = isFieldTree(field) ? field().value() : undefined;
      // Un grupo o una lista no tienen dónde enseñarlo.
      if (isFieldTree(field) && (value === null || typeof value !== 'object'))
        refusals.push({ form, field, value, message });
      else orphans.push(message);
    }
    this.clear(form);
    this.all.update((all) => [...all, ...refusals]);
    return orphans;
  }
}
