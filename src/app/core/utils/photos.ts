import { PHOTO_CODES } from './photo-codes';

const CODES = new Set(PHOTO_CODES);

/** La foto de una pieza, por su código (D44), o null si no tiene. */
export const photoOf = (code: string): string | null =>
  CODES.has(code) ? `/pieces/${code}.webp` : null;

/** Lo que se enseña en pequeño: la foto o, si no hay, el principio de su código. */
export const thumbOf = (code: string): { src: string | null; initials: string } => ({
  src: photoOf(code),
  initials: code
    .replace(/[^\p{L}\p{N}]/gu, '')
    .slice(0, 2)
    .toUpperCase(),
});
