import type { Cuenta, Movimiento, Settings, Moneda, Grupo, Categoria, Presupuesto } from "./types";

// =============================================================================
// Lógica de negocio en el cliente. TODA la aritmética de dinero en enteros (centavos).
// No se guardan saldos: se computan a partir de saldo_inicial + SUMA(montos).
// =============================================================================

export interface SaldoCuenta {
  cuenta: Cuenta;
  saldo: number; // saldo de trabajo (todos los movimientos no eliminados)
  saldoCleared: number; // saldo confirmado: solo movimientos con conciliado=true
  disponible: number | null; // solo tarjeta_credito: limite_credito + saldo
}

// --------------------------- Préstamos ---------------------------

/**
 * Abonos a préstamos que cuentan como gasto de su categoría de pago en el presupuesto:
 * la pata POSITIVA (entrada) de una transferencia hacia una cuenta `prestamo` con
 * `categoria_pago`. Devuelve [categoriaId, monto positivo] o null.
 */
function abonoPrestamo(m: Movimiento, prestamos: Map<string, Cuenta>): [string, number] | null {
  if (m.tipo !== "transferencia" || m.monto <= 0) return null;
  const p = prestamos.get(m.cuenta);
  return p?.categoria_pago ? [p.categoria_pago, m.monto] : null;
}

const mapaPrestamos = (cuentas: Cuenta[]) =>
  new Map(cuentas.filter((c) => c.tipo === "prestamo").map((c) => [c.id, c]));

export interface EstadoPrestamo {
  deuda: number; // centavos pendientes (positivo)
  pagado: number; // capital pagado respecto al monto original
  avance: number; // 0..1
  cuotasRestantes: number | null; // estimado; null si no hay cuota o no alcanza a cubrir el interés
  interesEstimado: number; // interés de la próxima cuota (deuda × tasa/12)
  saldado: boolean;
}

/** Estado de un préstamo a partir de su saldo actual (negativo = deuda). */
export function estadoPrestamo(c: Cuenta, saldo: number): EstadoPrestamo {
  const deuda = Math.max(0, -saldo);
  const original = c.monto_original ?? 0;
  const pagado = original > 0 ? Math.max(0, original - deuda) : 0;
  const avance = original > 0 ? Math.min(1, pagado / original) : deuda === 0 ? 1 : 0;
  const r = (c.tasa_anual ?? 0) / 100 / 12;
  const interesEstimado = Math.round(deuda * r);
  const cuota = c.cuota ?? 0;
  let cuotasRestantes: number | null = null;
  if (deuda === 0) cuotasRestantes = 0;
  else if (cuota > 0 && r === 0) cuotasRestantes = Math.ceil(deuda / cuota);
  else if (cuota > 0 && cuota > deuda * r)
    cuotasRestantes = Math.ceil(-Math.log(1 - (r * deuda) / cuota) / Math.log(1 + r));
  return { deuda, pagado, avance, cuotasRestantes, interesEstimado, saldado: deuda === 0 };
}

/** saldo = saldo_inicial + SUMA(monto de movimientos no eliminados de esa cuenta). */
export function saldosPorCuenta(cuentas: Cuenta[], movimientos: Movimiento[]): SaldoCuenta[] {
  const sum = new Map<string, number>();
  const sumCleared = new Map<string, number>();
  for (const m of movimientos) {
    if (m.eliminado) continue;
    sum.set(m.cuenta, (sum.get(m.cuenta) ?? 0) + m.monto);
    if (m.conciliado) sumCleared.set(m.cuenta, (sumCleared.get(m.cuenta) ?? 0) + m.monto);
  }
  return cuentas.map((c) => {
    const base = c.saldo_inicial ?? 0;
    const saldo = base + (sum.get(c.id) ?? 0);
    const saldoCleared = base + (sumCleared.get(c.id) ?? 0);
    const disponible = c.tipo === "tarjeta_credito" ? (c.limite_credito ?? 0) + saldo : null;
    return { cuenta: c, saldo, saldoCleared, disponible };
  });
}

/** Convierte un monto en centavos de `from` a `base` usando tipo_cambio (USD->GTQ). Redondea a centavos. */
export function convertCents(cents: number, from: Moneda, base: Moneda, tipoCambioUsd: number): number {
  if (from === base) return cents;
  if (from === "USD" && base === "GTQ") return Math.round(cents * tipoCambioUsd);
  if (from === "GTQ" && base === "USD") return tipoCambioUsd > 0 ? Math.round(cents / tipoCambioUsd) : 0;
  return cents;
}

/**
 * Monto en moneda_base con el tipo de cambio del propio movimiento (costo histórico, FR9):
 * si la moneda es la base, el monto; si hay `tcBase > 0`, monto × tcBase; si no, la tasa global.
 * Mismo criterio que `baseEquiv` de `patrimonio`.
 */
function enBase(monto: number, moneda: Moneda, tcBase: number | undefined, monedaBase: Moneda, tcGlobal: number): number {
  if (moneda === monedaBase) return monto;
  if (tcBase && tcBase > 0) return Math.round(monto * tcBase);
  return convertCents(monto, moneda, monedaBase, tcGlobal);
}

/** Monto (con signo) de un movimiento en moneda_base, con su `tc_base` o la tasa global si no tiene. */
export function montoEnBase(
  m: Pick<Movimiento, "monto" | "moneda" | "tc_base">,
  monedaBase: Moneda,
  tcGlobal: number
): number {
  return enBase(m.monto, m.moneda, m.tc_base, monedaBase, tcGlobal);
}

/** Magnitud (positiva) de un movimiento en moneda_base, con el mismo criterio que `montoEnBase`. */
const magnitudEnBase = (m: Movimiento, monedaBase: Moneda, tcGlobal: number) =>
  enBase(Math.abs(m.monto), m.moneda, m.tc_base, monedaBase, tcGlobal);

// --------------------------- Categorías excluidas ---------------------------

/** Nombre de la categoría que crea la conciliación para sus ajustes. */
export const NOMBRE_AJUSTE_CONCILIACION = "Ajuste de conciliación";

/**
 * Una categoría queda fuera del presupuesto (FR6, FR10) si tiene la marca
 * `excluir_presupuesto` o si es la de "Ajuste de conciliación" (sin tocar datos).
 */
export function esExcluida(c: Pick<Categoria, "nombre" | "excluir_presupuesto">): boolean {
  return !!c.excluir_presupuesto || c.nombre === NOMBRE_AJUSTE_CONCILIACION;
}

/** Ids de las categorías excluidas. Única fuente para pantallas y servidor MCP. */
export function idsExcluidas(categorias: Pick<Categoria, "id" | "nombre" | "excluir_presupuesto">[]): Set<string> {
  return new Set(categorias.filter(esExcluida).map((c) => c.id));
}

export interface Patrimonio {
  porMoneda: Record<string, number>; // moneda -> centavos
  consolidado: number; // centavos, en moneda_base
  monedaBase: Moneda;
  tipoCambioUsd: number;
}

/**
 * Patrimonio neto: subtotal por moneda + consolidado en moneda_base.
 * El consolidado usa COSTO HISTÓRICO: cada movimiento/saldo en moneda extranjera se valúa
 * con su propia tasa `tc_base` (la del momento), no con una sola tasa global. Las
 * transferencias cross-currency quedan en residuo 0. Si un movimiento no tiene `tc_base`
 * (datos viejos), cae a la tasa global.
 */
export function patrimonio(
  saldos: SaldoCuenta[],
  settings: Settings | null,
  movimientos: Movimiento[]
): Patrimonio {
  const monedaBase: Moneda = settings?.moneda_base ?? "GTQ";
  const tipoCambioUsd = settings?.tipo_cambio_usd ?? 0;

  const porMoneda: Record<string, number> = {};
  for (const s of saldos) {
    const m = s.cuenta.moneda;
    porMoneda[m] = (porMoneda[m] ?? 0) + s.saldo;
  }

  const baseEquiv = (amount: number, mon: Moneda, r?: number) => {
    if (mon === monedaBase) return amount;
    if (r && r > 0) return Math.round(amount * r);
    return convertCents(amount, mon, monedaBase, tipoCambioUsd);
  };

  let consolidado = 0;
  for (const s of saldos) {
    consolidado += baseEquiv(s.cuenta.saldo_inicial ?? 0, s.cuenta.moneda, s.cuenta.tc_base_inicial);
  }
  for (const m of movimientos) {
    if (m.eliminado) continue;
    consolidado += baseEquiv(m.monto, m.moneda, m.tc_base);
  }

  return { porMoneda, consolidado, monedaBase, tipoCambioUsd };
}

// --------------------------- Dinero disponible para asignar ---------------------------

// Regla (modelo YNAB), todo en centavos, para cada categoría c y mes k en orden:
//   Disponible(c, k) = max(0, Disponible(c, k-1)) + Asignado(c, k) − Gastado(c, k)
//   Sobregasto(c, k) = max(0, −Disponible(c, k))
// El saldo positivo se arrastra; el negativo se reinicia a 0 al cerrar el mes y su monto
// se descuenta de "Disponible para asignar" a partir del mes siguiente, una sola vez.
// Identidad (categorías incluidas): Disponible para asignar + Σ Disponible(c, m)
//   = Σ ingresos elegibles hasta m − Σ gastado hasta m.

interface HistorialCategoria {
  asignadoMes: number; // asignado en `mes`
  gastadoMes: number; // gastado en `mes` (moneda_base)
  disponible: number; // Disponible(c, mes), con reinicio de negativos de meses anteriores
  sobregastoAnterior: number; // Σ Sobregasto(c, k) con k < mes
}

/**
 * Historial por categoría hasta `mes`: agrupa Asignado y Gastado por mes y aplica la
 * recursión con reinicio del saldo negativo. Gastado incluye gastos confirmados o no y los
 * abonos a préstamo con categoría de pago; los gastos sin categoría van a la clave "".
 */
function historialCategorias(
  movimientos: Movimiento[],
  presupuestos: Presupuesto[],
  mes: string,
  settings: Settings | null,
  cuentas: Cuenta[]
): Map<string, HistorialCategoria> {
  const monedaBase: Moneda = settings?.moneda_base ?? "GTQ";
  const tc = settings?.tipo_cambio_usd ?? 0;

  // flujo neto (asignado − gastado) por categoría y mes, solo meses ≤ mes
  const flujos = new Map<string, Map<string, number>>();
  const sumar = (cat: string, k: string, v: number) => {
    let f = flujos.get(cat);
    if (!f) {
      f = new Map<string, number>();
      flujos.set(cat, f);
    }
    f.set(k, (f.get(k) ?? 0) + v);
  };
  const asignadoMes = new Map<string, number>();
  const gastadoMes = new Map<string, number>();

  for (const p of presupuestos) {
    if (p.mes > mes) continue;
    sumar(p.categoria, p.mes, p.monto);
    if (p.mes === mes) asignadoMes.set(p.categoria, (asignadoMes.get(p.categoria) ?? 0) + p.monto);
  }

  const prestamos = mapaPrestamos(cuentas);
  for (const m of movimientos) {
    if (m.eliminado) continue;
    // gasto normal, o abono a capital de un préstamo (cuenta como gasto de su categoría)
    const abono = abonoPrestamo(m, prestamos);
    if (m.tipo !== "gasto" && !abono) continue;
    const k = (m.fecha || "").slice(0, 7);
    if (!k || k > mes) continue;
    const cat = abono ? abono[0] : m.categoria;
    const conv = magnitudEnBase(m, monedaBase, tc);
    sumar(cat, k, -conv);
    if (k === mes) gastadoMes.set(cat, (gastadoMes.get(cat) ?? 0) + conv);
  }

  const out = new Map<string, HistorialCategoria>();
  for (const [cat, f] of flujos) {
    let saldo = 0;
    let sobregastoAnterior = 0;
    let ultimo = "";
    for (const k of [...f.keys()].sort()) {
      saldo = Math.max(0, saldo) + (f.get(k) ?? 0);
      if (k < mes && saldo < 0) sobregastoAnterior -= saldo;
      ultimo = k;
    }
    // sin movimiento en `mes`: el negativo del último mes ya se reinició
    const disponible = ultimo < mes ? Math.max(0, saldo) : saldo;
    out.set(cat, {
      asignadoMes: asignadoMes.get(cat) ?? 0,
      gastadoMes: gastadoMes.get(cat) ?? 0,
      disponible,
      sobregastoAnterior,
    });
  }
  return out;
}

export interface Disponible {
  arrastrado: number; // de meses anteriores: ingresos − asignado − sobregasto ya descontado
  ingresosMes: number; // ingresos CONFIRMADOS de este mes (en moneda_base)
  asignadoMes: number; // presupuestado en este mes (solo categorías incluidas)
  sobregastoAnterior: number; // sobregasto de meses anteriores descontado (incluido en arrastrado)
  ingresosSinConfirmarMes: number; // ingresos del mes sin confirmar: no cuentan, solo se muestran
  disponible: number; // arrastrado + ingresosMes - asignadoMes
}

/**
 * Dinero disponible para asignar en `mes` ("YYYY-MM"), modelo YNAB:
 *   Σ ingresos elegibles con mes efectivo ≤ mes − Σ asignado de categorías incluidas ≤ mes
 *   − Σ Sobregasto(c, k) de categorías incluidas con k < mes.
 * Ingreso elegible: tipo ingreso, no eliminado, confirmado y de categoría no excluida; su mes
 * efectivo es el de su fecha o el siguiente si tiene `ingreso_proximo_mes`. El sobregasto del
 * propio `mes` no lo reduce: se descuenta desde el mes siguiente. Puede ser negativo.
 * `excluidas` sale de `idsExcluidas(categorias)`.
 */
export function disponibleParaAsignar(
  movimientos: Movimiento[],
  presupuestos: Presupuesto[],
  mes: string,
  settings: Settings | null,
  excluidas: Set<string>,
  cuentas: Cuenta[] = []
): Disponible {
  const monedaBase: Moneda = settings?.moneda_base ?? "GTQ";
  const tc = settings?.tipo_cambio_usd ?? 0;

  const addMonth = (ym: string, n: number) => {
    const [y, mm] = ym.split("-").map(Number);
    const d = new Date(y, mm - 1 + n, 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  };

  let ingresosAnteriores = 0;
  let ingresosMes = 0;
  let ingresosSinConfirmarMes = 0;
  for (const m of movimientos) {
    if (m.eliminado || m.tipo !== "ingreso") continue;
    if (excluidas.has(m.categoria)) continue; // ingresos de categorías excluidas (ajustes)
    const f = (m.fecha || "").slice(0, 10);
    if (!f) continue;
    // mes en que el ingreso queda disponible (su mes, o el siguiente si está marcado)
    const recon = m.ingreso_proximo_mes ? addMonth(f.slice(0, 7), 1) : f.slice(0, 7);
    const conv = montoEnBase(m, monedaBase, tc);
    if (!m.conciliado) {
      if (recon === mes) ingresosSinConfirmarMes += conv;
      continue;
    }
    if (recon < mes) ingresosAnteriores += conv;
    else if (recon === mes) ingresosMes += conv;
  }

  let asignadoAnterior = 0;
  let asignadoMes = 0;
  for (const p of presupuestos) {
    if (excluidas.has(p.categoria)) continue;
    if (p.mes < mes) asignadoAnterior += p.monto;
    else if (p.mes === mes) asignadoMes += p.monto;
  }

  let sobregastoAnterior = 0;
  for (const [cat, h] of historialCategorias(movimientos, presupuestos, mes, settings, cuentas)) {
    if (!excluidas.has(cat)) sobregastoAnterior += h.sobregastoAnterior;
  }

  const arrastrado = ingresosAnteriores - asignadoAnterior - sobregastoAnterior;
  return {
    arrastrado,
    ingresosMes,
    asignadoMes,
    sobregastoAnterior,
    ingresosSinConfirmarMes,
    disponible: arrastrado + ingresosMes - asignadoMes,
  };
}

// --------------------------- Balance acumulado por categoría (sinking funds) ---------------------------

export interface BalanceCategoria {
  asignadoMes: number; // presupuesto asignado en el mes
  gastadoMes: number; // gasto del mes (moneda_base)
  disponible: number; // Disponible(c, mes): saldo positivo arrastrado + asignado − gastado
}

/**
 * Disponible por categoría en `mes` (estilo YNAB): el saldo positivo se arrastra al mes
 * siguiente y el negativo se reinicia a 0 (su monto pasa a "Disponible para asignar").
 * Devuelve un mapa categoriaId -> {asignadoMes, gastadoMes, disponible}, para todas las
 * categorías (también las excluidas; quien muestra decide).
 */
export function balancesCategoria(
  movimientos: Movimiento[],
  presupuestos: Presupuesto[],
  mes: string,
  settings: Settings | null,
  cuentas: Cuenta[] = []
): Map<string, BalanceCategoria> {
  const out = new Map<string, BalanceCategoria>();
  for (const [cat, h] of historialCategorias(movimientos, presupuestos, mes, settings, cuentas)) {
    out.set(cat, { asignadoMes: h.asignadoMes, gastadoMes: h.gastadoMes, disponible: h.disponible });
  }
  return out;
}

// --------------------------- Reportes ---------------------------

export interface ReporteCategoria {
  categoriaId: string;
  nombre: string;
  total: number; // centavos en moneda_base
}
export interface ReporteGrupo {
  grupoId: string;
  grupoNombre: string;
  total: number;
  categorias: ReporteCategoria[];
}

/**
 * (a) Gasto por categoría en un rango de fechas, consolidado en moneda_base y
 * AGRUPADO respetando el orden de grupos y de categorías dentro de cada grupo.
 */
export function gastoPorGrupo(
  movimientos: Movimiento[],
  desde: string,
  hasta: string,
  settings: Settings | null,
  grupos: Grupo[],
  categorias: Categoria[],
  incluirOcultas = false
): ReporteGrupo[] {
  const monedaBase: Moneda = settings?.moneda_base ?? "GTQ";
  const tc = settings?.tipo_cambio_usd ?? 0;

  // total de gasto por categoría (en moneda_base) dentro del rango
  const acc = new Map<string, number>();
  for (const m of movimientos) {
    if (m.eliminado || m.tipo !== "gasto") continue;
    const f = (m.fecha || "").slice(0, 10);
    if (f < desde || f > hasta) continue;
    const base = magnitudEnBase(m, monedaBase, tc);
    acc.set(m.categoria, (acc.get(m.categoria) ?? 0) + base);
  }

  const oculta = (c: Categoria) => c.excluir_presupuesto && !incluirOcultas;
  const hiddenIds = new Set(categorias.filter(oculta).map((c) => c.id));

  const ordenGrupos = [...grupos].sort((a, b) => (a.orden ?? 0) - (b.orden ?? 0));
  const catsDe = (gid: string) =>
    categorias
      .filter((c) => (c.grupo || "") === gid && !oculta(c))
      .sort((a, b) => (a.orden ?? 0) - (b.orden ?? 0));

  const used = new Set<string>();
  const out: ReporteGrupo[] = [];

  const buildItems = (cs: Categoria[]) => {
    const items: ReporteCategoria[] = [];
    for (const c of cs) {
      used.add(c.id);
      const total = acc.get(c.id) ?? 0;
      if (total > 0) items.push({ categoriaId: c.id, nombre: c.nombre, total });
    }
    return items;
  };

  for (const g of ordenGrupos) {
    const items = buildItems(catsDe(g.id));
    if (items.length)
      out.push({
        grupoId: g.id,
        grupoNombre: g.nombre,
        total: items.reduce((a, b) => a + b.total, 0),
        categorias: items,
      });
  }

  // Sin grupo + categorías/montos sueltos (p. ej. categorías borradas)
  const sinItems = buildItems(catsDe(""));
  for (const [id, total] of acc) {
    if (!used.has(id) && total > 0 && !hiddenIds.has(id))
      sinItems.push({ categoriaId: id, nombre: "(sin categoría)", total });
  }
  if (sinItems.length)
    out.push({
      grupoId: "",
      grupoNombre: "Sin grupo",
      total: sinItems.reduce((a, b) => a + b.total, 0),
      categorias: sinItems,
    });

  return out;
}

/** Gasto por categoría en un mes ("YYYY-MM"), consolidado en moneda_base. */
export function gastoEnMesPorCategoria(
  movimientos: Movimiento[],
  mes: string,
  settings: Settings | null,
  cuentas: Cuenta[] = []
): Map<string, number> {
  const monedaBase: Moneda = settings?.moneda_base ?? "GTQ";
  const tc = settings?.tipo_cambio_usd ?? 0;
  const prestamos = mapaPrestamos(cuentas);
  const acc = new Map<string, number>();
  for (const m of movimientos) {
    if (m.eliminado) continue;
    const abono = abonoPrestamo(m, prestamos);
    if (m.tipo !== "gasto" && !abono) continue;
    if (!(m.fecha || "").startsWith(mes)) continue;
    const cat = abono ? abono[0] : m.categoria;
    const base = magnitudEnBase(m, monedaBase, tc);
    acc.set(cat, (acc.get(cat) ?? 0) + base);
  }
  return acc;
}

export interface MesIngresoGasto {
  mes: string; // YYYY-MM
  ingreso: number; // centavos en moneda_base
  gasto: number; // centavos en moneda_base (positivo)
}

/** (b) Ingreso vs gasto por mes, consolidado en moneda_base. */
export function ingresoVsGastoPorMes(
  movimientos: Movimiento[],
  settings: Settings | null,
  excluidas: Set<string> = new Set()
): MesIngresoGasto[] {
  const monedaBase: Moneda = settings?.moneda_base ?? "GTQ";
  const tc = settings?.tipo_cambio_usd ?? 0;
  const acc = new Map<string, { ingreso: number; gasto: number }>();
  for (const m of movimientos) {
    if (m.eliminado || m.tipo === "transferencia") continue;
    if (excluidas.has(m.categoria)) continue; // categorías excluidas (ajustes)
    const mes = (m.fecha || "").slice(0, 7);
    if (!mes) continue;
    const base = magnitudEnBase(m, monedaBase, tc);
    const cur = acc.get(mes) ?? { ingreso: 0, gasto: 0 };
    if (m.tipo === "ingreso") cur.ingreso += base;
    else cur.gasto += base;
    acc.set(mes, cur);
  }
  return [...acc.entries()]
    .map(([mes, v]) => ({ mes, ...v }))
    .sort((a, b) => a.mes.localeCompare(b.mes));
}

// --------------------------- Etiquetas (tags) ---------------------------

/** Parsea el campo `tags` (string normalizado, separado por espacio) a un arreglo. */
export function parseTags(tags: string | undefined): string[] {
  if (!tags) return [];
  return tags.trim().split(/\s+/).filter(Boolean);
}

export interface TagTotal {
  tag: string;
  ingreso: number; // centavos en moneda_base
  gasto: number; // centavos en moneda_base (positivo)
  conteo: number;
}

/**
 * Reporte por etiqueta en un rango de fechas (consolidado en moneda_base).
 * Un movimiento con varias etiquetas suma a cada una. Las transferencias se ignoran.
 */
export function totalesPorTag(
  movimientos: Movimiento[],
  desde: string,
  hasta: string,
  settings: Settings | null
): TagTotal[] {
  const monedaBase: Moneda = settings?.moneda_base ?? "GTQ";
  const tc = settings?.tipo_cambio_usd ?? 0;
  const acc = new Map<string, TagTotal>();
  for (const m of movimientos) {
    if (m.eliminado || m.tipo === "transferencia") continue;
    const f = (m.fecha || "").slice(0, 10);
    if ((desde && f < desde) || (hasta && f > hasta)) continue;
    const tags = parseTags(m.tags);
    if (tags.length === 0) continue;
    const base = magnitudEnBase(m, monedaBase, tc);
    for (const tag of tags) {
      const cur = acc.get(tag) ?? { tag, ingreso: 0, gasto: 0, conteo: 0 };
      if (m.tipo === "ingreso") cur.ingreso += base;
      else cur.gasto += base;
      cur.conteo += 1;
      acc.set(tag, cur);
    }
  }
  return [...acc.values()].sort((a, b) => b.gasto - a.gasto || b.ingreso - a.ingreso);
}

/** Lista de todas las etiquetas existentes (para autocompletar/sugerir). */
export function todasLasTags(movimientos: Movimiento[]): string[] {
  const set = new Set<string>();
  for (const m of movimientos) {
    if (m.eliminado) continue;
    for (const t of parseTags(m.tags)) set.add(t);
  }
  return [...set].sort();
}

// --------------------------- Resumen: gasto del mes ---------------------------

/**
 * Gasto REAL acumulado por día de `mes` ("YYYY-MM") en moneda_base: índice d-1 = total
 * gastado del día 1 al d. Solo movimientos `gasto` (sin transferencias, así que el capital
 * de préstamos no cuenta) y sin categorías excluidas (ajustes). Igual criterio que Reportes.
 */
export function gastoAcumuladoPorDia(
  movimientos: Movimiento[],
  mes: string,
  settings: Settings | null,
  excluidas: Set<string> = new Set()
): number[] {
  const monedaBase: Moneda = settings?.moneda_base ?? "GTQ";
  const tc = settings?.tipo_cambio_usd ?? 0;
  const [y, m] = mes.split("-").map(Number);
  const dias = new Date(y, m, 0).getDate();
  const porDia = new Array<number>(dias).fill(0);
  for (const mv of movimientos) {
    if (mv.eliminado || mv.tipo !== "gasto" || excluidas.has(mv.categoria)) continue;
    const f = (mv.fecha || "").slice(0, 10);
    if (!f.startsWith(mes)) continue;
    const d = Number(f.slice(8, 10));
    porDia[d - 1] += magnitudEnBase(mv, monedaBase, tc);
  }
  for (let i = 1; i < dias; i++) porDia[i] += porDia[i - 1];
  return porDia;
}
