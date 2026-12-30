import { FormControl } from '@angular/forms';
import { chosen, countryCode, email, notBlank, notFuture, todayUtc } from './validators';

describe('validadores', () => {
  it.each([
    ['MX', true],
    ['mx', true],
    ['M', false],
    ['MEX', false],
    ['M1', false],
    ['ÑU', false],
  ])('código %s → %s', (value, valid) =>
    expect(countryCode(new FormControl(value, { nonNullable: true })) === null).toBe(valid),
  );

  it('un nombre de solo espacios está vacío', () =>
    expect(notBlank(new FormControl('   ', { nonNullable: true }))).toEqual({ required: true }));

  it.each([
    ['ana@musa.com', true],
    ['martín.garcía1@email.com', true],
    ['sin-arroba', false],
    ['dos@@musa.com', false],
    ['a@sinpunto', false],
    ['@musa.com', false],
    ['con espacio@musa.com', false],
    ['a@musa.', false],
  ])('correo %s → %s', (value, valid) =>
    expect(email(new FormControl(value, { nonNullable: true })) === null).toBe(valid),
  );

  it('una fecha de hoy vale y una futura no', () => {
    expect(notFuture(new FormControl(todayUtc(), { nonNullable: true }))).toBeNull();
    expect(notFuture(new FormControl('2999-01-01', { nonNullable: true }))).not.toBeNull();
  });

  it('una referencia sin elegir es obligatoria', () =>
    expect(chosen(new FormControl(0, { nonNullable: true }))).toEqual({ required: true }));
});
