import { HttpErrorResponse } from '@angular/common/http';
import { FormControl, FormGroup } from '@angular/forms';
import { applyFieldErrors, toApiError } from './api-error';

const http = (status: number, error: unknown) => new HttpErrorResponse({ status, error });

describe('toApiError', () => {
  it('lleva cada error de validación a su campo, de PascalCase a camelCase', () => {
    const error = toApiError(
      http(400, {
        title: 'One or more validation errors occurred.',
        errors: { CountryCode: ['Dos letras.'], 'Lines.Quantity': ['Mayor que 0.'] },
      }),
    );
    expect(error.fields).toEqual({ countryCode: 'Dos letras.', 'lines.quantity': 'Mayor que 0.' });
    expect(error.message).toBe('Revisa los campos marcados.');
  });

  it('muestra el title de los demás errores', () => {
    expect(toApiError(http(409, { title: 'Ya existe: el código de país es único.' })).message).toBe(
      'Ya existe: el código de país es único.',
    );
  });

  it.each([0, 502, 503, 504])('sin cuerpo útil, un %i dice que Musa no responde', (status) => {
    expect(toApiError(http(status, null)).message).toContain('Musa no responde');
  });

  it('un 401 dice cómo volver a entrar', () =>
    expect(toApiError(http(401, null)).message).toContain('Recarga'));

  it('no enseña cuerpos que no entiende', () => {
    expect(toApiError(http(500, '<html>traza</html>')).message).toBe(
      'Musa no pudo atender la petición (HTTP 500).',
    );
  });
});

describe('applyFieldErrors', () => {
  it('marca los controles que existen y devuelve los mensajes de los que no', () => {
    const form = new FormGroup({ name: new FormControl('x') });
    expect(applyFieldErrors(form, { name: 'Muy largo.', other: 'Sin control.' })).toEqual([
      'Sin control.',
    ]);
    expect(form.controls.name.errors).toEqual({ server: 'Muy largo.' });
    form.controls.name.setValue('y'); // al corregirlo, el error del servidor desaparece
    expect(form.controls.name.errors).toBeNull();
  });
});
