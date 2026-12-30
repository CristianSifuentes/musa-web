const DAY = new Intl.DateTimeFormat('es-MX', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  timeZone: 'UTC',
});

/** Un día sin hora (AAAA-MM-DD). Se trata en UTC para que la zona horaria no lo mueva al día anterior. */
export const formatDay = (day: string): string => DAY.format(new Date(`${day}T00:00:00Z`));
