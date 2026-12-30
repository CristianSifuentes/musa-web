import { isOriginal } from './config';

describe('D29 · filas originales de SQLDeep', () => {
  it('protege hasta el último id original y deja libre el siguiente', () => {
    expect(isOriginal('countries', 12)).toBe(true);
    expect(isOriginal('countries', 13)).toBe(false);
    expect(isOriginal('products', 39)).toBe(true);
    expect(isOriginal('products', 40)).toBe(false);
  });
});
