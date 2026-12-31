import { min, SchemaPath, validate } from '@angular/forms/signals';

/**
 * Las reglas de los formularios, con su mensaje. Se usan dentro de `form(modelo, (p) => { notBlank(p.name); … })`; si un
 * campo incumple varias, se enseña la primera que se escribió.
 */
/** Uno nuevo cada vez: Angular anota en él su campo, y compartido entre varios apuntarían todos al último. */
const missing = () => ({ kind: 'required', message: 'Este campo es obligatorio.' });
type TextPath = SchemaPath<string>;
type NumberPath = SchemaPath<number | null>;

/** Un texto de solo espacios está vacío; una lista sin elegir vale ''. */
export function notBlank(path: TextPath): void {
  validate(path, ({ value }) => (value().trim() ? undefined : missing()));
}

export function notEmpty(path: NumberPath): void {
  validate(path, ({ value }) => (value() === null ? missing() : undefined));
}

/** No se usa `maxLength` de Angular: pone el límite en el campo, y al pegar un texto largo se cortaría sin avisar. */
export function maxChars(path: TextPath, max: number): void {
  validate(path, ({ value }) =>
    value().length > max
      ? { kind: 'maxChars', message: `Tiene como máximo ${max} caracteres.` }
      : undefined,
  );
}

/** La de Angular: además de comprobarlo, le dice al campo que sus flechas no bajen de cero. */
export function notNegative(path: NumberPath): void {
  min(path, 0, { message: 'No puede ser negativo.' });
}

/** La regla del servidor (R-codigo-de-pais). Las minúsculas valen aquí porque se envían en mayúsculas. */
export function countryCode(path: TextPath): void {
  validate(path, ({ value }) =>
    !value() || /^[A-Za-z]{2}$/.test(value())
      ? undefined
      : { kind: 'countryCode', message: 'El código son dos letras, por ejemplo MX.' },
  );
}

/** La misma forma que comprueba Musa (R-emails-unicos): una sola @, un punto en el dominio, sin espacios. Admite acentos. */
export function email(path: TextPath): void {
  validate(path, ({ value }) => {
    const text = value().trim();
    const valid = /^[^@\s]+@[^@\s]*\.[^@\s]*$/.test(text) && !text.endsWith('.');
    return !text || valid
      ? undefined
      : { kind: 'email', message: 'El correo no es válido, por ejemplo ana@musa.com.' };
  });
}

/** Hoy en UTC, como lo mide Musa. */
export const todayUtc = (): string => new Date().toISOString().slice(0, 10);

export function notFuture(path: TextPath): void {
  validate(path, ({ value }) =>
    value() > todayUtc()
      ? { kind: 'notFuture', message: 'La fecha no puede ser futura.' }
      : undefined,
  );
}

/** Hasta 8 enteros y 2 decimales, lo que cabe en la base. Musa redondearía un tercer decimal sin avisar. */
export function money(path: NumberPath): void {
  validate(path, ({ value }) => {
    const amount = value();
    if (amount === null) return undefined;
    if (amount > 99_999_999.99) return { kind: 'money', message: 'El precio es demasiado grande.' };
    return /^-?\d+(\.\d{1,2})?$/.test(String(amount))
      ? undefined
      : { kind: 'money', message: 'El precio lleva como máximo dos decimales.' };
  });
}

/** Lo que cabe en un entero de la base. */
export function integer(path: NumberPath): void {
  validate(path, ({ value }) => {
    const amount = value();
    return amount === null || (Number.isInteger(amount) && Math.abs(amount) <= 2_147_483_647)
      ? undefined
      : { kind: 'integer', message: 'Tiene que ser un número entero.' };
  });
}
