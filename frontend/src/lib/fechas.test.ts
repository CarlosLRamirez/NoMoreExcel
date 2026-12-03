import { describe, expect, it } from "vitest";
import { mesActualGuatemala } from "./fechas";

describe("mesActualGuatemala (FR8)", () => {
  it("30 de noviembre 20:00 en Guatemala (1 de diciembre 02:00 UTC) es noviembre", () => {
    expect(mesActualGuatemala(new Date("2026-12-01T02:00:00Z"))).toBe("2026-11");
  });

  it("1 de diciembre 00:30 en Guatemala (06:30 UTC) es diciembre", () => {
    expect(mesActualGuatemala(new Date("2026-12-01T06:30:00Z"))).toBe("2026-12");
  });

  it("31 de diciembre 23:00 en Guatemala (1 de enero 05:00 UTC) sigue en el año anterior", () => {
    expect(mesActualGuatemala(new Date("2027-01-01T05:00:00Z"))).toBe("2026-12");
    expect(mesActualGuatemala(new Date("2027-01-01T06:00:00Z"))).toBe("2027-01");
  });
});
