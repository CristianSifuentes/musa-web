import { AbstractControl, ValidationErrors } from '@angular/forms';

/** La regla del servidor (R-codigo-de-pais). Las minúsculas valen aquí porque se envían en mayúsculas. */
export function countryCode(control: AbstractControl<string>): ValidationErrors | null {
  return !control.value || /^[A-Za-z]{2}$/.test(control.value)
    ? null
    : { countryCode: 'El código son dos letras, por ejemplo MX.' };
}

/** `required` acepta espacios; Musa no. */
export function notBlank(control: AbstractControl<string>): ValidationErrors | null {
  return control.value.trim() ? null : { required: true };
}

/** La misma forma que comprueba Musa (R-emails-unicos): una sola @, un punto en el dominio, sin espacios. Admite acentos. */
export function email(control: AbstractControl<string>): ValidationErrors | null {
  const value = control.value.trim();
  const valid = /^[^@\s]+@[^@\s]*\.[^@\s]*$/.test(value) && !value.endsWith('.');
  return !value || valid ? null : { email: 'El correo no es válido, por ejemplo ana@musa.com.' };
}

/** Un campo de referencia empieza en 0, «sin elegir». */
export function chosen(control: AbstractControl<number>): ValidationErrors | null {
  return control.value > 0 ? null : { required: true };
}

/** Hoy en UTC, como lo mide Musa. */
export const todayUtc = (): string => new Date().toISOString().slice(0, 10);

export function notFuture(control: AbstractControl<string>): ValidationErrors | null {
  return control.value > todayUtc() ? { notFuture: 'La fecha no puede ser futura.' } : null;
}

type NumberControl = AbstractControl<number | null>;

/** Hasta 8 enteros y 2 decimales, lo que cabe en la base. Musa redondearía un tercer decimal sin avisar. */
export function money({ value }: NumberControl): ValidationErrors | null {
  if (value === null) return null;
  if (value > 99_999_999.99) return { money: 'El precio es demasiado grande.' };
  return /^-?\d+(\.\d{1,2})?$/.test(String(value))
    ? null
    : { money: 'El precio lleva como máximo dos decimales.' };
}

/** Lo que cabe en un entero de la base. */
export function integer({ value }: NumberControl): ValidationErrors | null {
  if (value === null) return null;
  return Number.isInteger(value) && Math.abs(value) <= 2_147_483_647
    ? null
    : { integer: 'Tiene que ser un número entero.' };
}
