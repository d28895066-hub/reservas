import { describe, expect, it } from "vitest";
import { isDate } from "./dates";
import { getSlots } from "./availability";

describe("isDate", () => {
  it("acepta una fecha real", () => expect(isDate("2026-12-21")).toBe(true));
  it("rechaza un mes imposible", () => expect(isDate("2026-13-01")).toBe(false));
  it("rechaza un día que no existe", () => expect(isDate("2026-02-31")).toBe(false));
});

describe("getSlots", () => {
  it("con una fecha imposible devuelve [] en vez de lanzar", async () => {
    const id = "00000000-0000-4000-8000-000000000000";
    await expect(getSlots("barberia-demo", id, id, "2026-13-01")).resolves.toEqual([]);
  });
});
