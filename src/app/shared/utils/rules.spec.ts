import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { form, SchemaPath } from '@angular/forms/signals';
import * as rules from './rules';

/** El primer mensaje de una regla para un valor, o null si lo acepta. */
function check<T>(rule: (path: SchemaPath<T>) => void, value: T): string | null {
  const field = TestBed.runInInjectionContext(() =>
    form(signal({ value }), (p) => rule(p.value as unknown as SchemaPath<T>)),
  );
  return field().errorSummary()[0]?.message ?? null;
}

describe('reglas', () => {
  it.each([
    ['MX', true],
    ['mx', true],
    ['M', false],
    ['MEX', false],
    ['M1', false],
    ['ÑU', false],
  ])('código %s → %s', (value, valid) =>
    expect(check(rules.countryCode, value) === null).toBe(valid),
  );

  it.each(['', '   '])('«%s» está vacío', (value) =>
    expect(check(rules.notBlank, value)).toBe('Este campo es obligatorio.'),
  );
  it('un número sin escribir está vacío, y el cero no', () => {
    expect(check(rules.notEmpty, null)).toBe('Este campo es obligatorio.');
    expect(check(rules.notEmpty, 0)).toBeNull();
  });

  it('cuenta los caracteres', () => {
    expect(check((p: SchemaPath<string>) => rules.maxChars(p, 3), 'abc')).toBeNull();
    expect(check((p: SchemaPath<string>) => rules.maxChars(p, 3), 'abcd')).toBe(
      'Tiene como máximo 3 caracteres.',
    );
  });

  it.each([
    [-1, 'No puede ser negativo.'],
    [0, null],
    [null, null],
  ])('negativo %s → %s', (value, message) => expect(check(rules.notNegative, value)).toBe(message));

  it.each([
    ['ana@musa.com', true],
    ['martín.garcía1@email.com', true],
    ['sin-arroba', false],
    ['dos@@musa.com', false],
    ['a@sinpunto', false],
    ['@musa.com', false],
    ['con espacio@musa.com', false],
    ['a@musa.', false],
  ])('correo %s → %s', (value, valid) => expect(check(rules.email, value) === null).toBe(valid));

  it('una fecha de hoy vale y una futura no', () => {
    expect(check(rules.notFuture, rules.todayUtc())).toBeNull();
    expect(check(rules.notFuture, '2999-01-01')).toBe('La fecha no puede ser futura.');
  });

  it.each([
    [0, true],
    [10.5, true],
    [10.25, true],
    [10.255, false],
    [99_999_999.99, true],
    [100_000_000, false],
    [1e-7, false],
  ])('precio %d → %s', (value, valid) => expect(check(rules.money, value) === null).toBe(valid));

  it.each([
    [3, true],
    [-3, true],
    [1.5, false],
    [2_147_483_648, false],
  ])('entero %d → %s', (value, valid) => expect(check(rules.integer, value) === null).toBe(valid));

  it('de varias incumplidas, se enseña la primera escrita', () =>
    expect(
      check((p: SchemaPath<string>) => {
        rules.notBlank(p);
        rules.maxChars(p, 2);
      }, '    '),
    ).toBe('Este campo es obligatorio.'));

  it('cada error apunta a su campo', () => {
    const tree = TestBed.runInInjectionContext(() =>
      form(signal({ a: '', b: '' }), (p) => {
        rules.notBlank(p.a);
        rules.notBlank(p.b);
      }),
    );
    expect(
      tree()
        .errorSummary()
        .map((e) => e.fieldTree),
    ).toEqual([tree.a, tree.b]);
  });
});
