// Fechas "YYYY-MM-DD" como días de calendario (sin zona): se calculan a mediodía UTC para evitar saltos de DST.
export const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
export const isDate = (s: string | undefined): s is string => !!s && DATE_RE.test(s) && !isNaN(Date.parse(s + "T12:00:00Z"));
export const addDays = (d: string, n: number) => new Date(Date.parse(d + "T12:00:00Z") + n * 86_400_000).toISOString().slice(0, 10);
export const weekdayOf = (d: string) => new Date(d + "T12:00:00Z").getUTCDay(); // 0 = domingo
export const mondayOf = (d: string) => addDays(d, -((weekdayOf(d) + 6) % 7));
export const todayIn = (tz: string) => new Intl.DateTimeFormat("en-CA", { timeZone: tz }).format(new Date());
