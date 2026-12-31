import { photoOf, thumbOf } from './photos';

describe('photoOf', () => {
  it('encuentra la foto por el código', () =>
    expect(photoOf('PINT-101')).toBe('/pieces/PINT-101.webp'));
  it('no inventa la de un producto sin foto', () => expect(photoOf('PINT-003')).toBeNull());
  it('sin foto, enseña el principio del código', () =>
    expect(thumbOf('PINT-003')).toEqual({ src: null, initials: 'PI' }));
  it('las iniciales no llevan guiones', () => expect(thumbOf('I-17').initials).toBe('I1'));
});
