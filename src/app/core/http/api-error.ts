import { HttpErrorResponse } from '@angular/common/http';
import { FormGroup } from '@angular/forms';

export interface ApiError {
  status: number;
  message: string;
  /** Errores por campo, con la clave en camelCase como en los formularios. */
  fields: Record<string, string>;
}

/** Musa responde ProblemDetails: `title` para el mensaje y, en un 400 de validación, `errors` con claves en PascalCase. */
export function toApiError(error: unknown): ApiError {
  if (!(error instanceof HttpErrorResponse))
    return { status: 0, message: 'Algo falló en la aplicación.', fields: {} };

  const body = isRecord(error.error) ? error.error : {};
  const fields: Record<string, string> = {};
  if (isRecord(body['errors']))
    for (const [key, messages] of Object.entries(body['errors']))
      fields[camelPath(key)] = Array.isArray(messages) ? messages.join(' ') : String(messages);

  // El title de una validación es genérico y viene en inglés: los mensajes útiles están en los campos.
  const message = Object.keys(fields).length
    ? 'Revisa los campos marcados.'
    : typeof body['title'] === 'string'
      ? body['title']
      : [0, 502, 503, 504].includes(error.status)
        ? 'Musa no responde. Comprueba que esté levantada y vuelve a intentarlo.'
        : `Musa no pudo atender la petición (HTTP ${error.status}).`;
  return { status: error.status, message, fields };
}

/** Pone cada error del servidor en su control. Devuelve los que no tienen control, para mostrarlos aparte. */
export function applyFieldErrors(form: FormGroup, fields: Record<string, string>): string[] {
  const orphans: string[] = [];
  for (const [path, message] of Object.entries(fields)) {
    const control = form.get(path);
    if (!control) {
      orphans.push(message);
      continue;
    }
    control.setErrors({ ...control.errors, server: message });
    control.markAsTouched();
  }
  return orphans;
}

const camelPath = (key: string) =>
  key
    .split('.')
    .map((part) => part.charAt(0).toLowerCase() + part.slice(1))
    .join('.');

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
