const DAY = new Intl.DateTimeFormat('es-MX', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  timeZone: 'UTC',
});

/** Un día sin hora (AAAA-MM-DD). Se trata en UTC para que la zona horaria no lo mueva al día anterior. */
export const formatDay = (day: string): string => DAY.format(new Date(`${day}T00:00:00Z`));

const MONEY = new Intl.NumberFormat('es-MX', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
const INTEGER = new Intl.NumberFormat('es-MX');

/** Sin símbolo: Musa no dice en qué moneda están sus precios. Si se decide, este es el único sitio que cambia. */
export const formatMoney = (amount: number): string => MONEY.format(amount);
export const formatInteger = (value: number): string => INTEGER.format(value);

const MOMENT = new Intl.DateTimeFormat('es-MX', { dateStyle: 'short', timeStyle: 'short' });

/** Un instante en UTC, en la hora de quien mira. */
export const formatMoment = (utc: string): string => MOMENT.format(new Date(utc));
