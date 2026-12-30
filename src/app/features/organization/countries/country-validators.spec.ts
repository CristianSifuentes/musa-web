import { FormControl } from '@angular/forms';
import { countryCode, notBlank } from './country-validators';

describe('validadores de país', () => {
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
});
