import { describe, expect, it } from "vitest";
import { csvToRows, exportToCsv } from "./csv";
import type { Categoria, Cuenta, Movimiento, Settings } from "./types";

// Datos sintéticos: ids a1/a2/c1, montos en centavos.
const base = { created: "", updated: "", usuario: "u1" };
const cuentaGtq = { ...base, id: "a1", nombre: "Cuenta Q", moneda: "GTQ" } as Cuenta;
const cuentaUsd = { ...base, id: "a2", nombre: "Cuenta USD", moneda: "USD" } as Cuenta;
const cat = { ...base, id: "c1", nombre: "Viajes" } as Categoria;
const settings = { ...base, moneda_base: "GTQ", tipo_cambio_usd: 7.9 } as Settings;

const mov = (p: Partial<Movimiento>): Movimiento =>
  ({
    ...base,
    id: "m",
    fecha: "2026-11-26 00:00:00.000Z",
    cuenta: "a1",
    categoria: "c1",
    tipo: "gasto",
    monto: -10000,
    moneda: "GTQ",
    descripcion: "",
    transfer_id: "",
    tipo_cambio: null,
    conciliado: true,
    reconciliado: false,
    ingreso_proximo_mes: false,
    tags: "",
    eliminado: false,
    notas: "",
    ...p,
  }) as Movimiento;

const cuentas = new Map([
  ["a1", cuentaGtq],
  ["a2", cuentaUsd],
]);
const categorias = new Map([["c1", cat]]);

const filas = (csv: string) => csv.split("\n").map((l) => l.split(","));

describe("exportToCsv: moneda y monto en moneda base", () => {
  it("agrega moneda y monto_gtq al final del encabezado", () => {
    const csv = exportToCsv([mov({})], cuentas, categorias, settings);
    const h = filas(csv)[0];
    expect(h.slice(-2)).toEqual(["moneda", "monto_gtq"]);
  });

  it("un gasto en GTQ queda igual en monto y monto_gtq", () => {
    const [h, f] = filas(exportToCsv([mov({ monto: -4550 })], cuentas, categorias, settings));
    expect(f[h.indexOf("monto")]).toBe("-45.50");
    expect(f.slice(-2)).toEqual(["GTQ", "-45.50"]);
  });

  it("un gasto en USD con tc_base se convierte con su tasa, no con la global", () => {
    const m = mov({ cuenta: "a2", moneda: "USD", monto: -10000, tc_base: 7.8 });
    const [h, f] = filas(exportToCsv([m], cuentas, categorias, settings));
    expect(f[h.indexOf("monto")]).toBe("-100.00");
    expect(f.slice(-2)).toEqual(["USD", "-780.00"]);
  });

  it("un movimiento en USD sin tc_base usa la tasa global", () => {
    const m = mov({ cuenta: "a2", moneda: "USD", monto: -10000 });
    const f = filas(exportToCsv([m], cuentas, categorias, settings))[1];
    expect(f.slice(-1)).toEqual(["-790.00"]);
  });

  it("sin settings usa GTQ como base y no falla", () => {
    const f = filas(exportToCsv([mov({ monto: -100 })], cuentas, categorias))[1];
    expect(f.slice(-2)).toEqual(["GTQ", "-1.00"]);
  });

  it("omite los movimientos eliminados", () => {
    const csv = exportToCsv([mov({ eliminado: true })], cuentas, categorias, settings);
    expect(filas(csv)).toHaveLength(1);
  });

  it("la importación ignora las columnas nuevas y lee las del esquema", () => {
    const csv = exportToCsv([mov({ monto: -4550, descripcion: "Taxi" })], cuentas, categorias, settings);
    const [row] = csvToRows(csv);
    expect(row.monto).toBe("-45.50");
    expect(row.descripcion).toBe("Taxi");
    expect(row.cuenta).toBe("Cuenta Q");
  });
});
