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
