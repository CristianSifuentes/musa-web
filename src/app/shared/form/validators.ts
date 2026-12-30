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
