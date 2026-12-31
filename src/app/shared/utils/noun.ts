/** Cómo se nombra un maestro en los textos, con su género. */
export interface Noun {
  one: string;
  many: string;
  feminine?: boolean;
}

/** «Nuevo» → «Nueva», «retirados» → «retiradas». */
export const agree = (noun: Noun, masculine: string): string =>
  noun.feminine ? masculine.replace(/o(s?)$/, 'a$1') : masculine;

export const statusText = (noun: Noun, active: boolean): string =>
  agree(noun, active ? 'Activo' : 'Retirado');

export const capitalize = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);
