import { isOriginal, shopUrl } from './config';

describe('D29 · filas originales de SQLDeep', () => {
  it('protege hasta el último id original y deja libre el siguiente', () => {
    expect(isOriginal('countries', 12)).toBe(true);
    expect(isOriginal('countries', 13)).toBe(false);
    expect(isOriginal('products', 39)).toBe(true);
    expect(isOriginal('products', 40)).toBe(false);
  });
});

describe('enlace a la tienda (D45)', () => {
  it('en la Mac lleva a su puerto', () =>
    expect(shopUrl({ protocol: 'http:', hostname: 'localhost' })).toBe('http://localhost:4300/'));
  it('fuera de la Mac no existe', () =>
    expect(shopUrl({ protocol: 'https:', hostname: 'demo.example' })).toBeNull());
});
