import { TZDate } from "@date-fns/tz";

export type Range = { start: Date; end: Date };

/** Convierte "YYYY-MM-DD" + "HH:MM" en la zona del negocio a un instante UTC. */
export function localToInstant(date: string, time: string, timezone: string): Date {
  const [y, m, d] = date.split("-").map(Number);
  const [h, min] = time.split(":").map(Number);
  return new Date(new TZDate(y, m - 1, d, h, min, timezone).getTime());
}

/** Huecos libres de un día: horario del empleado − citas ocupadas − pasado, en pasos de stepMin. */
export function computeSlots(p: {
  date: string;
  timezone: string;
  durationMin: number;
  hours: { start: string; end: string }[];
  busy: Range[];
  dayOff: boolean;
  now: Date;
  stepMin?: number;
}): Date[] {
  if (p.dayOff) return [];
  const step = (p.stepMin ?? 15) * 60_000;
  const dur = p.durationMin * 60_000;
  const slots: Date[] = [];
  for (const h of p.hours) {
    const end = localToInstant(p.date, h.end, p.timezone).getTime();
    for (let t = localToInstant(p.date, h.start, p.timezone).getTime(); t + dur <= end; t += step) {
      const overlaps = p.busy.some((b) => t < b.end.getTime() && t + dur > b.start.getTime());
      if (t > p.now.getTime() && !overlaps) slots.push(new Date(t));
    }
  }
  return slots.sort((a, b) => a.getTime() - b.getTime());
}
