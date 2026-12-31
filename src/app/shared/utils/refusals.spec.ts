import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { form } from '@angular/forms/signals';
import { AnyField, Refusals } from './refusals';

describe('Refusals', () => {
  const setup = () => {
    const refusals = TestBed.inject(Refusals);
    const model = signal({ name: 'x', delivery: { city: 'y' }, lines: [{ quantity: 1 }] });
    const tree = TestBed.runInInjectionContext(() => form(model));
    return { refusals, model, tree, root: tree as AnyField };
  };

  it('pone cada mensaje en su campo y devuelve los que no tienen', () => {
    const { refusals, tree, root } = setup();
    expect(
      refusals.set(root, {
        name: 'Muy largo.',
        'delivery.city': 'No existe.',
        lines: 'Una lista no tiene dónde.',
        other: 'Sin campo.',
      }),
    ).toEqual(['Una lista no tiene dónde.', 'Sin campo.']);
    expect(refusals.messageOf(tree.name)).toBe('Muy largo.');
    expect(refusals.messageOf(tree.delivery.city)).toBe('No existe.');
    expect(refusals.fieldsOf(root)).toEqual([tree.name, tree.delivery.city]);
  });

  it('desaparece al corregir el campo, y nunca impide volver a enviar', () => {
    const { refusals, model, tree, root } = setup();
    refusals.set(root, { name: 'Repetido.' });
    expect(tree().valid()).toBe(true);
    model.update((m) => ({ ...m, name: 'otro' }));
    expect(refusals.messageOf(tree.name)).toBeNull();
  });

  it('los de un formulario no tocan a los de otro', () => {
    const a = setup();
    const b = setup();
    a.refusals.set(a.root, { name: 'A' });
    b.refusals.set(b.root, { name: 'B' });
    b.refusals.clear(b.root);
    expect(a.refusals.messageOf(a.tree.name)).toBe('A');
    expect(b.refusals.messageOf(b.tree.name)).toBeNull();
  });
});
