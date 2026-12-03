/// <reference path="../pb_data/types.d.ts" />

// Cálculos de negocio para el servidor MCP: port JS de frontend/src/lib/finance.ts.
// Son funciones PURAS (no usan $app ni ningún global de PocketBase) sobre objetos con los
// mismos nombres de campo que la API (monto, moneda, tc_base, ingreso_proximo_mes...), para que
// scripts/mcp-paridad.mjs pueda comprobar en Node que dan los mismos resultados que la app.
//
// SI CAMBIAS finance.ts, cambia esto también y corre scripts/mcp-paridad.mjs.
// No usa ?. ni ?? (el JS de PocketBase es goja).

const convertCents = (cents, from, base, tipoCambioUsd) => {
  if (from === base) return cents;
  if (from === "USD" && base === "GTQ") return Math.round(cents * tipoCambioUsd);
  if (from === "GTQ" && base === "USD") return tipoCambioUsd > 0 ? Math.round(cents / tipoCambioUsd) : 0;
  return cents;
};

// Monto en moneda_base con el tipo de cambio del propio movimiento (costo histórico):
// moneda base = el monto; tcBase > 0 = monto × tcBase; si no, la tasa global.
const enBase = (monto, moneda, tcBase, monedaBase, tcGlobal) => {
  if (moneda === monedaBase) return monto;
  if (tcBase && tcBase > 0) return Math.round(monto * tcBase);
  return convertCents(monto, moneda, monedaBase, tcGlobal);
};
const montoEnBase = (m, monedaBase, tcGlobal) => enBase(m.monto, m.moneda, m.tc_base, monedaBase, tcGlobal);
const magnitudEnBase = (m, monedaBase, tcGlobal) => enBase(Math.abs(m.monto), m.moneda, m.tc_base, monedaBase, tcGlobal);

// --------------------------- Categorías excluidas

const NOMBRE_AJUSTE_CONCILIACION = "Ajuste de conciliación";

// Fuera del presupuesto: marca excluir_presupuesto o la categoría de ajustes de conciliación.
const esExcluida = (c) => !!c.excluir_presupuesto || c.nombre === NOMBRE_AJUSTE_CONCILIACION;
const idsExcluidas = (categorias) => new Set(categorias.filter(esExcluida).map((c) => c.id));

const baseDe = (settings) => (settings && settings.moneda_base) || "GTQ";
const tcDe = (settings) => (settings && settings.tipo_cambio_usd) || 0;

const addMonth = (ym, n) => {
  const d = new Date(Date.UTC(parseInt(ym.slice(0, 4), 10), parseInt(ym.slice(5, 7), 10) - 1 + n, 1));
  return d.getUTCFullYear() + "-" + String(d.getUTCMonth() + 1).padStart(2, "0");
};

const parseTags = (tags) => {
  if (!tags) return [];
  return String(tags).trim().split(/\s+/).filter(Boolean);
};

// --------------------------- Préstamos

const mapaPrestamos = (cuentas) => {
  const m = {};
  cuentas.forEach((c) => {
    if (c.tipo === "prestamo") m[c.id] = c;
  });
  return m;
};

// Pata POSITIVA de una transferencia hacia un préstamo con categoria_pago: cuenta como gasto de esa categoría.
const abonoPrestamo = (m, prestamos) => {
  if (m.tipo !== "transferencia" || m.monto <= 0) return null;
  const p = prestamos[m.cuenta];
  return p && p.categoria_pago ? [p.categoria_pago, m.monto] : null;
};

// --------------------------- Saldos y patrimonio

const saldosPorCuenta = (cuentas, movimientos) => {
  const sum = {};
  const sumCleared = {};
  movimientos.forEach((m) => {
    if (m.eliminado) return;
    sum[m.cuenta] = (sum[m.cuenta] || 0) + m.monto;
    if (m.conciliado) sumCleared[m.cuenta] = (sumCleared[m.cuenta] || 0) + m.monto;
  });
  return cuentas.map((c) => {
    const base = c.saldo_inicial || 0;
    const saldo = base + (sum[c.id] || 0);
    const saldoCleared = base + (sumCleared[c.id] || 0);
    const disponible = c.tipo === "tarjeta_credito" ? (c.limite_credito || 0) + saldo : null;
    return { cuenta: c, saldo, saldoCleared, disponible };
  });
};

// Patrimonio a costo histórico: cada movimiento/saldo en moneda extranjera usa su propia tasa tc_base.
const patrimonio = (saldos, settings, movimientos) => {
  const monedaBase = baseDe(settings);
  const tipoCambioUsd = tcDe(settings);

  const porMoneda = {};
  saldos.forEach((s) => {
    const m = s.cuenta.moneda;
    porMoneda[m] = (porMoneda[m] || 0) + s.saldo;
  });

  const baseEquiv = (amount, mon, r) => {
    if (mon === monedaBase) return amount;
    if (r && r > 0) return Math.round(amount * r);
    return convertCents(amount, mon, monedaBase, tipoCambioUsd);
  };

  let consolidado = 0;
  saldos.forEach((s) => {
    consolidado += baseEquiv(s.cuenta.saldo_inicial || 0, s.cuenta.moneda, s.cuenta.tc_base_inicial);
  });
  movimientos.forEach((m) => {
    if (m.eliminado) return;
    consolidado += baseEquiv(m.monto, m.moneda, m.tc_base);
  });

  return { porMoneda, consolidado, monedaBase, tipoCambioUsd };
};

// --------------------------- Historial por categoría (regla YNAB con reinicio)
//   Disponible(c, k) = max(0, Disponible(c, k-1)) + Asignado(c, k) − Gastado(c, k)
//   Sobregasto(c, k) = max(0, −Disponible(c, k)), se descuenta de "Disponible para asignar"
//   desde el mes siguiente, una sola vez.

// Devuelve un Map categoriaId -> { asignadoMes, gastadoMes, disponible, sobregastoAnterior }.
const historialCategorias = (movimientos, presupuestos, mes, settings, cuentas) => {
  const monedaBase = baseDe(settings);
  const tc = tcDe(settings);

  // flujo neto (asignado − gastado) por categoría y mes, solo meses ≤ mes
  const flujos = new Map();
  const sumar = (cat, k, v) => {
    let f = flujos.get(cat);
    if (!f) {
      f = {};
      flujos.set(cat, f);
    }
    f[k] = (f[k] || 0) + v;
  };
  const asignadoMes = {};
  const gastadoMes = {};

  presupuestos.forEach((p) => {
    if (p.mes > mes) return;
    sumar(p.categoria, p.mes, p.monto);
    if (p.mes === mes) asignadoMes[p.categoria] = (asignadoMes[p.categoria] || 0) + p.monto;
  });

  const prestamos = mapaPrestamos(cuentas || []);
  movimientos.forEach((m) => {
    if (m.eliminado) return;
    // gasto normal, o abono a capital de un préstamo (cuenta como gasto de su categoría)
    const abono = abonoPrestamo(m, prestamos);
    if (m.tipo !== "gasto" && !abono) return;
    const k = (m.fecha || "").slice(0, 7);
    if (!k || k > mes) return;
    const cat = abono ? abono[0] : m.categoria;
    const conv = magnitudEnBase(m, monedaBase, tc);
    sumar(cat, k, -conv);
    if (k === mes) gastadoMes[cat] = (gastadoMes[cat] || 0) + conv;
  });

  const out = new Map();
  flujos.forEach((f, cat) => {
    let saldo = 0;
    let sobregastoAnterior = 0;
    let ultimo = "";
    Object.keys(f)
      .sort()
      .forEach((k) => {
        saldo = Math.max(0, saldo) + f[k];
        if (k < mes && saldo < 0) sobregastoAnterior -= saldo;
        ultimo = k;
      });
    // sin movimiento en `mes`: el negativo del último mes ya se reinició
    const disponible = ultimo < mes ? Math.max(0, saldo) : saldo;
    out.set(cat, {
      asignadoMes: asignadoMes[cat] || 0,
      gastadoMes: gastadoMes[cat] || 0,
      disponible: disponible,
      sobregastoAnterior: sobregastoAnterior,
    });
  });
  return out;
};

// --------------------------- Disponible para asignar (modelo YNAB)

// Ingresos confirmados de categorías no excluidas con mes efectivo ≤ mes − asignado de
// categorías incluidas ≤ mes − sobregasto de categorías incluidas de meses anteriores.
// `excluidas` sale de idsExcluidas(categorias).
const disponibleParaAsignar = (movimientos, presupuestos, mes, settings, excluidas, cuentas) => {
  const monedaBase = baseDe(settings);
  const tc = tcDe(settings);
  const excl = excluidas || new Set();

  let ingresosAnteriores = 0;
  let ingresosMes = 0;
  let ingresosSinConfirmarMes = 0;
  movimientos.forEach((m) => {
    if (m.eliminado || m.tipo !== "ingreso") return;
    if (excl.has(m.categoria)) return; // ingresos de categorías excluidas (ajustes)
    const f = (m.fecha || "").slice(0, 10);
    if (!f) return;
    // mes en que el ingreso queda disponible (su mes, o el siguiente si está marcado)
    const recon = m.ingreso_proximo_mes ? addMonth(f.slice(0, 7), 1) : f.slice(0, 7);
    const conv = montoEnBase(m, monedaBase, tc);
    if (!m.conciliado) {
      if (recon === mes) ingresosSinConfirmarMes += conv;
      return;
    }
    if (recon < mes) ingresosAnteriores += conv;
    else if (recon === mes) ingresosMes += conv;
  });

  let asignadoAnterior = 0;
  let asignadoMes = 0;
  presupuestos.forEach((p) => {
    if (excl.has(p.categoria)) return;
    if (p.mes < mes) asignadoAnterior += p.monto;
    else if (p.mes === mes) asignadoMes += p.monto;
  });

  let sobregastoAnterior = 0;
  historialCategorias(movimientos, presupuestos, mes, settings, cuentas).forEach((h, cat) => {
    if (!excl.has(cat)) sobregastoAnterior += h.sobregastoAnterior;
  });

  const arrastrado = ingresosAnteriores - asignadoAnterior - sobregastoAnterior;
  return {
    arrastrado,
    ingresosMes,
    asignadoMes,
    sobregastoAnterior,
    ingresosSinConfirmarMes,
    disponible: arrastrado + ingresosMes - asignadoMes,
  };
};

// --------------------------- Disponible por categoría (sinking funds)

// Devuelve un objeto categoriaId -> { asignadoMes, gastadoMes, disponible }, con el saldo
// positivo arrastrado y el negativo reiniciado a 0 al cerrar cada mes.
const balancesCategoria = (movimientos, presupuestos, mes, settings, cuentas) => {
  const out = {};
  historialCategorias(movimientos, presupuestos, mes, settings, cuentas).forEach((h, cat) => {
    out[cat] = { asignadoMes: h.asignadoMes, gastadoMes: h.gastadoMes, disponible: h.disponible };
  });
  return out;
};

// --------------------------- Reportes

// Ingreso vs gasto por mes (sin transferencias ni categorías excluidas).
const ingresoVsGastoPorMes = (movimientos, settings, excluidas) => {
  const monedaBase = baseDe(settings);
  const tc = tcDe(settings);
  const excl = excluidas || new Set();
  const acc = {};
  movimientos.forEach((m) => {
    if (m.eliminado || m.tipo === "transferencia") return;
    if (excl.has(m.categoria)) return; // categorías excluidas (ajustes)
    const mes = (m.fecha || "").slice(0, 7);
    if (!mes) return;
    const base = magnitudEnBase(m, monedaBase, tc);
    const cur = acc[mes] || { ingreso: 0, gasto: 0 };
    if (m.tipo === "ingreso") cur.ingreso += base;
    else cur.gasto += base;
    acc[mes] = cur;
  });
  return Object.keys(acc)
    .map((mes) => ({ mes: mes, ingreso: acc[mes].ingreso, gasto: acc[mes].gasto }))
    .sort((a, b) => (a.mes < b.mes ? -1 : a.mes > b.mes ? 1 : 0));
};

// Reporte por etiqueta en un rango [desde, hasta] (YYYY-MM-DD); un movimiento suma a cada una de sus etiquetas.
const totalesPorTag = (movimientos, desde, hasta, settings) => {
  const monedaBase = baseDe(settings);
  const tc = tcDe(settings);
  const acc = new Map(); // Map y no objeto: una etiqueta como "2026" reordenaría las claves y los empates
  movimientos.forEach((m) => {
    if (m.eliminado || m.tipo === "transferencia") return;
    const f = (m.fecha || "").slice(0, 10);
    if ((desde && f < desde) || (hasta && f > hasta)) return;
    const tags = parseTags(m.tags);
    if (tags.length === 0) return;
    const base = magnitudEnBase(m, monedaBase, tc);
    tags.forEach((tag) => {
      const cur = acc.get(tag) || { tag: tag, ingreso: 0, gasto: 0, conteo: 0 };
      if (m.tipo === "ingreso") cur.ingreso += base;
      else cur.gasto += base;
      cur.conteo += 1;
      acc.set(tag, cur);
    });
  });
  return Array.from(acc.values()).sort((a, b) => b.gasto - a.gasto || b.ingreso - a.ingreso);
};

module.exports = {
  convertCents,
  montoEnBase,
  NOMBRE_AJUSTE_CONCILIACION,
  esExcluida,
  idsExcluidas,
  addMonth,
  parseTags,
  mapaPrestamos,
  abonoPrestamo,
  saldosPorCuenta,
  patrimonio,
  disponibleParaAsignar,
  balancesCategoria,
  ingresoVsGastoPorMes,
  totalesPorTag,
};
