import { describe, expect, it } from "vitest";
import { formatRanges, parseRanges } from "./hours";

describe("parseRanges", () => {
  it("vacío = no trabaja", () => {
    expect(parseRanges("  ")).toEqual({ ok: true, ranges: [] });
  });
  it("uno o varios tramos, ordenados", () => {
    expect(parseRanges("15:00-19:00, 10:00-14:00")).toEqual({
      ok: true,
      ranges: [{ start: "10:00", end: "14:00" }, { start: "15:00", end: "19:00" }],
    });
  });
  it("acepta horas de un dígito y espacios", () => {
    expect(parseRanges("9:00 - 13:30")).toEqual({ ok: true, ranges: [{ start: "09:00", end: "13:30" }] });
  });
  it("rechaza formato inválido", () => {
    expect(parseRanges("mañana").ok).toBe(false);
    expect(parseRanges("25:00-26:00").ok).toBe(false);
    expect(parseRanges("10:60-11:00").ok).toBe(false);
  });
  it("acepta 24:00 solo como fin del día", () => {
    expect(parseRanges("18:00-24:00")).toEqual({ ok: true, ranges: [{ start: "18:00", end: "24:00" }] });
    expect(parseRanges("24:00-24:00").ok).toBe(false);
    expect(parseRanges("18:00-24:30").ok).toBe(false);
  });
  it("rechaza inicio >= fin", () => {
    expect(parseRanges("14:00-10:00").ok).toBe(false);
    expect(parseRanges("10:00-10:00").ok).toBe(false);
  });
  it("rechaza tramos solapados pero permite contiguos", () => {
    expect(parseRanges("10:00-14:00, 13:00-15:00").ok).toBe(false);
    expect(parseRanges("10:00-14:00, 14:00-18:00").ok).toBe(true);
  });
});

describe("formatRanges", () => {
  it("recorta segundos y une con coma", () => {
    expect(formatRanges([{ start_time: "10:00:00", end_time: "14:00:00" }, { start_time: "15:00:00", end_time: "19:00:00" }])).toBe("10:00-14:00, 15:00-19:00");
  });
});
