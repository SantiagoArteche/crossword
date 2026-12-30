/** The date (`YYYY-MM-DD`) on a wall calendar in that timezone. */
export function localDate(timezone: string, now = new Date()): string {
  // Swedish dates are written in ISO 8601 order.
  return new Intl.DateTimeFormat('sv-SE', { timeZone: timezone }).format(now);
}

export function addDays(day: string, amount: number): string {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + amount);
  return date.toISOString().slice(0, 10);
}
