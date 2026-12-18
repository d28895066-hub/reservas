export type HourRange = { start: string; end: string };
export type ParsedRanges = { ok: true; ranges: HourRange[] } | { ok: false; error: string };

const RANGE = /^(\d{1,2}):(\d{2})\s*-\s*(\d{1,2}):(\d{2})$/;
const pad = (h: string, m: string) => `${h.padStart(2, "0")}:${m}`;
const valid = (h: string, m: string) => Number(h) <= 23 && Number(m) <= 59;

/** "10:00-14:00, 15:00-19:00" → tramos ordenados. Vacío = no trabaja. */
export function parseRanges(input: string): ParsedRanges {
  const parts = input.split(",").map((p) => p.trim()).filter(Boolean);
  const ranges: HourRange[] = [];
  for (const p of parts) {
    const m = RANGE.exec(p);
    const endOfDay = Number(m?.[3]) === 24 && m?.[4] === "00"; // 24:00 vale solo como fin
    if (!m || !valid(m[1], m[2]) || !(endOfDay || valid(m[3], m[4]))) return { ok: false, error: `Formato inválido: "${p}". Usa HH:MM-HH:MM` };
    const r = { start: pad(m[1], m[2]), end: pad(m[3], m[4]) };
    if (r.start >= r.end) return { ok: false, error: `En "${p}" el inicio debe ser antes del fin` };
    ranges.push(r);
  }
  ranges.sort((a, b) => a.start.localeCompare(b.start));
  for (let i = 1; i < ranges.length; i++) {
    if (ranges[i].start < ranges[i - 1].end) return { ok: false, error: "Los tramos no pueden solaparse" };
  }
  return { ok: true, ranges };
}

/** Filas de working_hours (time "HH:MM:SS") → texto editable. */
export const formatRanges = (rows: { start_time: string; end_time: string }[]) =>
  rows.map((r) => `${r.start_time.slice(0, 5)}-${r.end_time.slice(0, 5)}`).join(", ");
