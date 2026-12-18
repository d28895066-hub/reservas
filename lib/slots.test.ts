import { describe, expect, it } from "vitest";
import { computeSlots } from "./slots";

// Lunes 21-dic-2026 en Ciudad de México (UTC-6, sin horario de verano): 10:00 local = 16:00Z
const base = {
  date: "2026-12-21",
  timezone: "America/Mexico_City",
  busy: [] as { start: Date; end: Date }[],
  dayOff: false,
  now: new Date("2026-12-20T00:00:00Z"),
};
const iso = (d: Date[]) => d.map((x) => x.toISOString());

describe("computeSlots", () => {
  it("ofrece huecos cada 15 min dentro del tramo", () => {
    const r = computeSlots({ ...base, durationMin: 30, hours: [{ start: "10:00", end: "11:00" }] });
    expect(iso(r)).toEqual(["2026-12-21T16:00:00.000Z", "2026-12-21T16:15:00.000Z", "2026-12-21T16:30:00.000Z"]);
  });

  it("un tramo que termina a las 24:00 ofrece el último hueco antes de medianoche", () => {
    const r = computeSlots({ ...base, durationMin: 30, hours: [{ start: "23:00", end: "24:00" }] });
    // 23:30 local = 05:30Z del día siguiente
    expect(iso(r).at(-1)).toBe("2026-12-22T05:30:00.000Z");
  });
  it("no ofrece huecos que se salen del tramo", () => {
    const r = computeSlots({ ...base, durationMin: 30, hours: [{ start: "10:00", end: "10:40" }] });
    expect(iso(r)).toEqual(["2026-12-21T16:00:00.000Z"]);
  });

  it("respeta el descanso entre tramos", () => {
    const r = computeSlots({
      ...base,
      durationMin: 60,
      hours: [{ start: "10:00", end: "11:00" }, { start: "12:00", end: "13:00" }],
    });
    expect(iso(r)).toEqual(["2026-12-21T16:00:00.000Z", "2026-12-21T18:00:00.000Z"]);
  });

  it("excluye huecos que se solapan con citas", () => {
    const r = computeSlots({
      ...base,
      durationMin: 30,
      hours: [{ start: "10:00", end: "11:00" }],
      busy: [{ start: new Date("2026-12-21T16:00:00Z"), end: new Date("2026-12-21T16:30:00Z") }],
    });
    expect(iso(r)).toEqual(["2026-12-21T16:30:00.000Z"]);
  });

  it("no ofrece horas pasadas", () => {
    const r = computeSlots({
      ...base,
      durationMin: 30,
      hours: [{ start: "10:00", end: "11:00" }],
      now: new Date("2026-12-21T16:20:00Z"),
    });
    expect(iso(r)).toEqual(["2026-12-21T16:30:00.000Z"]);
  });

  it("día libre devuelve []", () => {
    const r = computeSlots({ ...base, durationMin: 30, hours: [{ start: "10:00", end: "11:00" }], dayOff: true });
    expect(r).toEqual([]);
  });
});
