import { signal } from '@angular/core';
import { editable } from './editable';

describe('editable', () => {
  const setup = () => {
    const row = signal<{ name: string } | undefined>(undefined);
    return { row, model: editable(row, (r) => ({ name: r?.name ?? '' })) };
  };

  it('empieza vacío y se llena cuando llega la fila', () => {
    const { row, model } = setup();
    expect(model()).toEqual({ name: '' });
    row.set({ name: 'Perú' });
    expect(model()).toEqual({ name: 'Perú' });
  });

  it('si nadie ha escrito, una recarga trae lo nuevo', () => {
    const { row, model } = setup();
    row.set({ name: 'Perú' });
    model();
    row.set({ name: 'Chile' });
    expect(model()).toEqual({ name: 'Chile' });
  });

  it('una recarga no pisa lo que alguien lleva escrito', () => {
    const { row, model } = setup();
    row.set({ name: 'Perú' });
    model.set({ name: 'Per' });
    row.set({ name: 'Chile' });
    expect(model()).toEqual({ name: 'Per' });
  });
});
