import { describe, expect, it } from "vitest";
import {
  balancesCategoria,
  disponibleParaAsignar,
  idsExcluidas,
  montoEnBase,
  NOMBRE_AJUSTE_CONCILIACION,
} from "./finance";
import type { Categoria, Cuenta, Moneda, Movimiento, Presupuesto, Settings } from "./types";

// Datos sintéticos (NFR5): ids como c1/a1, montos en centavos, fechas de 2026.

const base = { created: "", updated: "", usuario: "u1" };

let sec = 0;
const mov = (p: Partial<Movimiento> & Pick<Movimiento, "tipo" | "monto" | "fecha">): Movimiento => ({
  ...base,
  id: "m" + ++sec,
  cuenta: "a1",
  categoria: "",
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
});
const ingreso = (fecha: string, monto: number, p: Partial<Movimiento> = {}) =>
  mov({ tipo: "ingreso", fecha: fecha + " 12:00:00.000Z", monto, categoria: "ci", ...p });
const gasto = (fecha: string, categoria: string, monto: number, p: Partial<Movimiento> = {}) =>
  mov({ tipo: "gasto", fecha: fecha + " 12:00:00.000Z", monto: -monto, categoria, ...p });
const pres = (categoria: string, mes: string, monto: number): Presupuesto => ({
  ...base,
  id: "p" + ++sec,
  categoria,
  mes,
  monto,
});
const cat = (id: string, p: Partial<Categoria> = {}): Categoria => ({
  ...base,
  id,
  nombre: "Categoría " + id,
  tipo: "gasto",
  padre: "",
  grupo: "",
  orden: 0,
  activa: true,
  excluir_presupuesto: false,
  ...p,
});
const cuenta = (id: string, p: Partial<Cuenta> = {}): Cuenta => ({
  ...base,
  id,
  nombre: "Cuenta " + id,
  tipo: "monetaria",
  moneda: "GTQ",
  saldo_inicial: 0,
  limite_credito: null,
  dia_corte: null,
  dia_pago: null,
  activa: true,
  ...p,
});
const settings: Settings = { ...base, id: "s1", moneda_base: "GTQ", tipo_cambio_usd: 7.9 };
const sinExcluidas = new Set<string>();

/**
 * Escenario del reporte: noviembre con ingreso confirmado Q39,818.27, asignado Q39,818.27 y
 * sobregasto total Q7,845.76 (c1 Q5,000.00 y c2 Q2,845.76, ninguna con saldo a favor);
 * diciembre con ingreso Q33,397.42 y asignado Q32,745.12 sin gastos.
 */
function escenarioNoviembreDiciembre() {
  const movimientos = [
    ingreso("2026-11-01", 3981827),
    gasto("2026-11-10", "c1", 2500000),
    gasto("2026-11-15", "c2", 2266403),
    ingreso("2026-12-01", 3339742),
  ];
  const presupuestos = [
    pres("c1", "2026-11", 2000000),
    pres("c2", "2026-11", 1981827),
    pres("c1", "2026-12", 2000000),
    pres("c2", "2026-12", 1274512),
  ];
  return { movimientos, presupuestos };
}

describe("disponibleParaAsignar (FR1)", () => {
  it("regresión de diciembre: descuenta el sobregasto de noviembre y da -Q7,193.46", () => {
    const { movimientos, presupuestos } = escenarioNoviembreDiciembre();
    const d = disponibleParaAsignar(movimientos, presupuestos, "2026-12", settings, sinExcluidas);
    expect(d.disponible).toBe(-719346);
    expect(d.sobregastoAnterior).toBe(784576);
    expect(d.arrastrado).toBe(-784576);
    expect(d.ingresosMes).toBe(3339742);
    expect(d.asignadoMes).toBe(3274512);
    expect(d.disponible).toBe(d.arrastrado + d.ingresosMes - d.asignadoMes);
  });

  it("FR1.3: el sobregasto del propio mes no reduce noviembre (Q0.00)", () => {
    const { movimientos, presupuestos } = escenarioNoviembreDiciembre();
    const d = disponibleParaAsignar(movimientos, presupuestos, "2026-11", settings, sinExcluidas);
    expect(d.disponible).toBe(0);
    expect(d.sobregastoAnterior).toBe(0);
  });

  it("FR1.4: en enero el sobregasto de noviembre sigue descontado una sola vez", () => {
    const { movimientos, presupuestos } = escenarioNoviembreDiciembre();
    const ene = disponibleParaAsignar(movimientos, presupuestos, "2027-01", settings, sinExcluidas);
    expect(ene.sobregastoAnterior).toBe(784576);
    expect(ene.disponible).toBe(-719346);
  });

  it("FR1.1: un ingreso sin confirmar no suma y se informa aparte", () => {
    const { movimientos, presupuestos } = escenarioNoviembreDiciembre();
    movimientos.push(ingreso("2026-12-20", 50000, { conciliado: false }));
    const d = disponibleParaAsignar(movimientos, presupuestos, "2026-12", settings, sinExcluidas);
    expect(d.disponible).toBe(-719346);
    expect(d.ingresosSinConfirmarMes).toBe(50000);
    // en meses posteriores tampoco cuenta mientras no se confirme
    const ene = disponibleParaAsignar(movimientos, presupuestos, "2027-01", settings, sinExcluidas);
    expect(ene.disponible).toBe(-719346);
    expect(ene.ingresosSinConfirmarMes).toBe(0);
  });

  it("FR1.2: el presupuesto de una categoría excluida no resta", () => {
    const { movimientos, presupuestos } = escenarioNoviembreDiciembre();
    presupuestos.push(pres("cx", "2026-12", 100000));
    const d = disponibleParaAsignar(movimientos, presupuestos, "2026-12", settings, new Set(["cx"]));
    expect(d.disponible).toBe(-719346);
    expect(d.asignadoMes).toBe(3274512);
  });

  it("FR1.5: un mes sin ingresos ni asignación tras un sobregasto da negativo", () => {
    const movimientos = [gasto("2026-11-05", "c1", 30000)];
    const d = disponibleParaAsignar(movimientos, [], "2026-12", settings, sinExcluidas);
    expect(d.disponible).toBe(-30000);
  });

  it("los gastos sin categoría cuentan como una categoría incluida", () => {
    const movimientos = [ingreso("2026-11-01", 100000), gasto("2026-11-05", "", 40000)];
    expect(disponibleParaAsignar(movimientos, [], "2026-11", settings, sinExcluidas).disponible).toBe(100000);
    expect(disponibleParaAsignar(movimientos, [], "2026-12", settings, sinExcluidas).disponible).toBe(60000);
  });

  it("ingreso_proximo_mes: el ingreso cuenta desde el mes siguiente", () => {
    const movimientos = [ingreso("2026-11-28", 100000, { ingreso_proximo_mes: true })];
    expect(disponibleParaAsignar(movimientos, [], "2026-11", settings, sinExcluidas).disponible).toBe(0);
    expect(disponibleParaAsignar(movimientos, [], "2026-12", settings, sinExcluidas).ingresosMes).toBe(100000);
  });
});

describe("balancesCategoria (FR2)", () => {
  it("el saldo negativo se reinicia a Q0.00 el mes siguiente", () => {
    const b = balancesCategoria([gasto("2026-11-10", "c1", 130000)], [pres("c1", "2026-11", 100000)], "2026-12", settings);
    expect(b.get("c1")?.disponible).toBe(0);
    const nov = balancesCategoria([gasto("2026-11-10", "c1", 130000)], [pres("c1", "2026-11", 100000)], "2026-11", settings);
    expect(nov.get("c1")?.disponible).toBe(-30000);
  });

  it("el saldo positivo se arrastra: Q1,000 − Q600 + Q500 = Q900.00", () => {
    const b = balancesCategoria(
      [gasto("2026-11-10", "c1", 60000)],
      [pres("c1", "2026-11", 100000), pres("c1", "2026-12", 50000)],
      "2026-12",
      settings
    );
    expect(b.get("c1")).toEqual({ asignadoMes: 50000, gastadoMes: 0, disponible: 90000 });
  });

  it("tras un sobregasto, un gasto nuevo sin asignación es negativo solo por ese gasto", () => {
    const b = balancesCategoria(
      [gasto("2026-11-10", "c1", 130000), gasto("2026-12-03", "c1", 20000)],
      [pres("c1", "2026-11", 100000)],
      "2026-12",
      settings
    );
    expect(b.get("c1")).toEqual({ asignadoMes: 0, gastadoMes: 20000, disponible: -20000 });
  });

  it("FR2.1 y FR2.2: cuentan gastos sin confirmar y abonos a préstamo con categoría de pago", () => {
    const prestamo = cuenta("a9", { tipo: "prestamo", categoria_pago: "c1" });
    const movimientos = [
      gasto("2026-11-10", "c1", 10000, { conciliado: false }),
      mov({ tipo: "transferencia", fecha: "2026-11-12 12:00:00.000Z", monto: 25000, cuenta: "a9" }),
      mov({ tipo: "transferencia", fecha: "2026-11-12 12:00:00.000Z", monto: -25000, cuenta: "a1" }),
    ];
    const b = balancesCategoria(movimientos, [pres("c1", "2026-11", 50000)], "2026-11", settings, [cuenta("a1"), prestamo]);
    expect(b.get("c1")).toEqual({ asignadoMes: 50000, gastadoMes: 35000, disponible: 15000 });
  });
});

describe("cubrir sobregastos (FR4)", () => {
  it("cubrir Q300 sube el asignado, deja la categoría en Q0.00 y baja el disponible para asignar en Q300", () => {
    const movimientos = [ingreso("2026-12-01", 500000), gasto("2026-12-05", "c1", 130000), gasto("2026-12-06", "c2", 10000)];
    const presupuestos = [pres("c1", "2026-12", 100000), pres("c2", "2026-12", 50000)];
    const antes = disponibleParaAsignar(movimientos, presupuestos, "2026-12", settings, sinExcluidas);
    const bal = balancesCategoria(movimientos, presupuestos, "2026-12", settings);

    // misma fórmula que "Cubrir sobregastos": solo categorías en negativo, asignado − disponible
    const cubrir = [...bal].filter(([, b]) => b.disponible < 0).map(([id, b]) => ({ id, monto: b.asignadoMes - b.disponible }));
    expect(cubrir).toEqual([{ id: "c1", monto: 130000 }]);
    const nuevos = presupuestos.map((p) => (p.categoria === "c1" ? { ...p, monto: 130000 } : p));

    const despues = disponibleParaAsignar(movimientos, nuevos, "2026-12", settings, sinExcluidas);
    const balDespues = balancesCategoria(movimientos, nuevos, "2026-12", settings);
    expect(antes.disponible - despues.disponible).toBe(30000);
    expect(balDespues.get("c1")?.disponible).toBe(0);
    expect(balDespues.get("c2")).toEqual(bal.get("c2"));
    // y ya no produce sobregasto para enero
    expect(disponibleParaAsignar(movimientos, nuevos, "2027-01", settings, sinExcluidas).sobregastoAnterior).toBe(0);
  });
});

describe("categorías excluidas (FR6, FR10)", () => {
  const categorias = [
    cat("c1"),
    cat("cx", { excluir_presupuesto: true }),
    cat("aj-g", { nombre: NOMBRE_AJUSTE_CONCILIACION }),
    cat("aj-i", { nombre: NOMBRE_AJUSTE_CONCILIACION, tipo: "ingreso" }),
    cat("c3", { nombre: "Ajuste de conciliacion" }),
  ];

  it("idsExcluidas: marca o nombre exacto de ajuste; nombres parecidos no", () => {
    expect([...idsExcluidas(categorias)].sort()).toEqual(["aj-g", "aj-i", "cx"]);
    expect(idsExcluidas([]).size).toBe(0);
  });

  it("FR6: gasto, presupuesto e ingreso de una categoría excluida no cambian las cifras de incluidas", () => {
    const { movimientos, presupuestos } = escenarioNoviembreDiciembre();
    const excl = idsExcluidas(categorias);
    const antes = disponibleParaAsignar(movimientos, presupuestos, "2026-12", settings, excl);
    const balAntes = balancesCategoria(movimientos, presupuestos, "2026-12", settings);

    const movs2 = [...movimientos, gasto("2026-11-20", "cx", 900000), ingreso("2026-12-02", 70000, { categoria: "cx" })];
    const pres2 = [...presupuestos, pres("cx", "2026-11", 10000), pres("cx", "2026-12", 20000)];
    const despues = disponibleParaAsignar(movs2, pres2, "2026-12", settings, excl);
    const balDespues = balancesCategoria(movs2, pres2, "2026-12", settings);

    expect(despues).toEqual(antes);
    expect(balDespues.get("c1")).toEqual(balAntes.get("c1"));
    expect(balDespues.get("c2")).toEqual(balAntes.get("c2"));
    // la excluida sigue teniendo su propio saldo informativo
    expect(balDespues.get("cx")).toEqual({ asignadoMes: 20000, gastadoMes: 0, disponible: 20000 });
  });

  it("FR10: ajustes de conciliación positivo y negativo no cambian el disponible para asignar", () => {
    const { movimientos, presupuestos } = escenarioNoviembreDiciembre();
    const excl = idsExcluidas(categorias);
    const antes = disponibleParaAsignar(movimientos, presupuestos, "2026-12", settings, excl);
    const movs2 = [
      ...movimientos,
      ingreso("2026-12-10", 10000, { categoria: "aj-i", reconciliado: true }),
      gasto("2026-11-10", "aj-g", 5000, { reconciliado: true }),
    ];
    expect(disponibleParaAsignar(movs2, presupuestos, "2026-12", settings, excl)).toEqual(antes);
    expect(disponibleParaAsignar(movs2, presupuestos, "2027-01", settings, excl).disponible).toBe(antes.disponible);
  });
});

describe("montoEnBase (FR9)", () => {
  const usd = (p: Partial<Movimiento>) => gasto("2026-12-01", "c1", 10000, { moneda: "USD", ...p });

  it("usa el tc_base del movimiento aunque la tasa global sea otra", () => {
    expect(montoEnBase(usd({ tc_base: 7.8 }), "GTQ", 7.9)).toBe(-78000);
    const b = balancesCategoria([usd({ tc_base: 7.8 })], [], "2026-12", settings);
    expect(b.get("c1")?.gastadoMes).toBe(78000);
  });

  it("sin tc_base (o 0) usa la tasa global vigente", () => {
    expect(montoEnBase(usd({ tc_base: undefined }), "GTQ", 7.9)).toBe(-79000);
    expect(montoEnBase(usd({ tc_base: 0 }), "GTQ", 7.9)).toBe(-79000);
  });

  it("en moneda base devuelve el monto sin convertir, aunque tenga tc_base", () => {
    expect(montoEnBase(gasto("2026-12-01", "c1", 12345, { tc_base: 7.8 }), "GTQ", 7.9)).toBe(-12345);
  });

  it("los ingresos en USD también usan su tc_base en el disponible para asignar", () => {
    const movimientos = [ingreso("2026-12-01", 10000, { moneda: "USD", tc_base: 7.75 })];
    expect(disponibleParaAsignar(movimientos, [], "2026-12", settings, sinExcluidas).ingresosMes).toBe(77500);
  });
});

// --------------------------- Identidad y rendimiento ---------------------------

// PRNG con semilla fija (reproducible)
function prng(semilla: number) {
  return () => {
    semilla = (semilla + 0x6d2b79f5) | 0;
    let t = Math.imul(semilla ^ (semilla >>> 15), 1 | semilla);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const MESES = ["2026-01", "2026-02", "2026-03", "2026-04", "2026-05", "2026-06"];
const mesSiguiente = (ym: string) => {
  const [y, m] = ym.split("-").map(Number);
  return m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, "0")}`;
};

function escenarioAleatorio(rnd: () => number, n: number) {
  const ent = (a: number, b: number) => a + Math.floor(rnd() * (b - a + 1));
  const elige = <T>(arr: readonly T[]) => arr[ent(0, arr.length - 1)];
  const cats = ["", "c1", "c2", "c3", "c4", "cx"];
  const cuentas = [
    cuenta("a1"),
    cuenta("a2", { moneda: "USD" as Moneda }),
    cuenta("a3", { tipo: "prestamo", categoria_pago: "c4" }),
  ];
  const movimientos: Movimiento[] = [];
  for (let i = 0; i < n; i++) {
    const c = elige(cuentas.slice(0, 2));
    const tipo = elige(["gasto", "gasto", "ingreso", "transferencia"] as const);
    const mag = ent(1, 500000);
    const fecha = elige(MESES) + "-" + String(ent(1, 28)).padStart(2, "0") + " 12:00:00.000Z";
    const comun = {
      fecha,
      moneda: c.moneda,
      cuenta: c.id,
      tc_base: rnd() < 0.5 ? 0 : 7 + rnd(),
      conciliado: rnd() < 0.7,
      eliminado: rnd() < 0.05,
    };
    if (tipo === "transferencia") {
      movimientos.push(mov({ ...comun, tipo, monto: mag, cuenta: "a3", moneda: "GTQ" }));
    } else {
      movimientos.push(
        mov({
          ...comun,
          tipo,
          monto: tipo === "ingreso" ? mag : -mag,
          categoria: tipo === "ingreso" ? elige(["ci", "cx"]) : elige(cats),
          ingreso_proximo_mes: tipo === "ingreso" && rnd() < 0.2,
        })
      );
    }
  }
  const presupuestos: Presupuesto[] = [];
  for (const mes of MESES) for (const c of cats.slice(1)) if (rnd() < 0.6) presupuestos.push(pres(c, mes, ent(0, 600000)));
  return { movimientos, presupuestos, cuentas };
}

describe("identidad del presupuesto (FR3.2, NFR1)", () => {
  it("Disponible para asignar + Σ Disponible(c) = ingresos elegibles − gastado, al centavo, en 200 escenarios", () => {
    const rnd = prng(20261202);
    const excl = new Set(["cx"]);
    const st: Settings = { ...settings, tipo_cambio_usd: 7.83 };
    for (let it = 0; it < 200; it++) {
      const { movimientos, presupuestos, cuentas } = escenarioAleatorio(rnd, 120);
      for (const mes of [...MESES, "2026-07"]) {
        const d = disponibleParaAsignar(movimientos, presupuestos, mes, st, excl, cuentas);
        let sumaDisp = 0;
        for (const [id, b] of balancesCategoria(movimientos, presupuestos, mes, st, cuentas)) if (!excl.has(id)) sumaDisp += b.disponible;

        let ingresos = 0;
        let gastado = 0;
        for (const m of movimientos) {
          if (m.eliminado || excl.has(m.categoria)) continue;
          const k = m.fecha.slice(0, 7);
          if (m.tipo === "ingreso" && m.conciliado) {
            if ((m.ingreso_proximo_mes ? mesSiguiente(k) : k) <= mes) ingresos += montoEnBase(m, "GTQ", st.tipo_cambio_usd);
          } else if ((m.tipo === "gasto" || (m.tipo === "transferencia" && m.cuenta === "a3")) && k <= mes) {
            gastado += Math.abs(montoEnBase({ ...m, monto: Math.abs(m.monto) }, "GTQ", st.tipo_cambio_usd));
          }
        }
        expect(Number.isInteger(d.disponible)).toBe(true);
        expect(d.disponible + sumaDisp, `iteración ${it}, ${mes}`).toBe(ingresos - gastado);
      }
    }
  });
});

describe("rendimiento (NFR4)", () => {
  it("10,000 movimientos se calculan en menos de 200 ms", () => {
    const { movimientos, presupuestos, cuentas } = escenarioAleatorio(prng(42), 10000);
    const excl = new Set(["cx"]);
    const t0 = performance.now();
    disponibleParaAsignar(movimientos, presupuestos, "2026-06", settings, excl, cuentas);
    balancesCategoria(movimientos, presupuestos, "2026-06", settings, cuentas);
    const ms = performance.now() - t0;
    expect(ms).toBeLessThan(200);
  });
});
