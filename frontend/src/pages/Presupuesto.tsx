import { Fragment, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  useCategorias,
  useCuentas,
  useGrupos,
  useMovimientos,
  usePresupuestos,
  useAllPresupuestos,
  useSetPresupuesto,
  useCopyPresupuesto,
  useAssignSpent,
  useSettings,
} from "../hooks/queries";
import { balancesCategoria, disponibleParaAsignar, idsExcluidas } from "../lib/finance";
import { mesActualGuatemala } from "../lib/fechas";
import { formatMoney, parseAmountToCents, centsToInput } from "../lib/money";
import { presupuestoToCsv, type PresupuestoCsvRow } from "../lib/csv";
import type { Categoria } from "../lib/types";
import { useIsMobile } from "../hooks/useMediaQuery";
import { PresupuestoMovil } from "../components/PresupuestoMovil";
import { AsignarDisponible } from "../components/AsignarDisponible";
import { ExcluidasResumen } from "../components/ExcluidasResumen";

const curMonth = () => mesActualGuatemala();
const AVISO_SOBREGASTO = "Sobregasto: se descontará de Disponible para asignar del mes siguiente";
const shiftMonth = (mes: string, delta: number) => {
  const [y, m] = mes.split("-").map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
};
const monthLabel = (mes: string) => {
  const [y, m] = mes.split("-").map(Number);
  const s = new Date(y, m - 1, 1).toLocaleDateString("es-GT", { month: "long", year: "numeric" });
  return s.charAt(0).toUpperCase() + s.slice(1);
};

function Barra({ spent, budget }: { spent: number; budget: number }) {
  const over = spent > budget && (budget > 0 || spent > 0);
  const pct = budget > 0 ? Math.min(100, (spent / budget) * 100) : spent > 0 ? 100 : 0;
  return (
    <div className="budget-track" title={`${pct.toFixed(0)}%`}>
      <div className={"budget-fill" + (over ? " over" : "")} style={{ width: `${pct}%` }} />
    </div>
  );
}

export function Presupuesto() {
  const { data: grupos = [] } = useGrupos();
  const { data: categorias = [] } = useCategorias();
  const { data: cuentas = [] } = useCuentas();
  const { data: movimientos = [] } = useMovimientos();
  const { data: settings } = useSettings();
  const [mes, setMes] = useState(curMonth());
  const [incluirOcultas, setIncluirOcultas] = useState(false);
  const { data: presupuestos = [] } = usePresupuestos(mes);
  const { data: allPresupuestos = [] } = useAllPresupuestos();
  const setPres = useSetPresupuesto();
  const copyPres = useCopyPresupuesto();
  const assignSpent = useAssignSpent();
  const navigate = useNavigate();
  const isMobile = useIsMobile();
  const [asignandoDisp, setAsignandoDisp] = useState(false);

  const copiarMesAnterior = async () => {
    const prev = shiftMonth(mes, -1);
    if (
      !confirm(
        `¿Copiar los presupuestos de ${monthLabel(prev)} a ${monthLabel(mes)}?\n\n` +
          `Sobrescribirá los montos de este mes para las categorías que tenían presupuesto el mes anterior.`
      )
    )
      return;
    const res = await copyPres.mutateAsync({ mes });
    if (res.copiados === 0) alert(`No hay presupuestos en ${monthLabel(prev)} para copiar.`);
  };

  // Ir a Movimientos filtrando por esta categoría y este mes (estilo YNAB).
  const verMovimientos = (catId: string) => {
    const [y, m] = mes.split("-").map(Number);
    const last = String(new Date(y, m, 0).getDate()).padStart(2, "0");
    navigate(`/movimientos?categoria=${catId}&desde=${mes}-01&hasta=${mes}-${last}`);
  };

  const base = settings?.moneda_base ?? "GTQ";
  // Las categorías excluidas nunca entran en las cifras, con el interruptor en cualquier
  // posición: "Incluir ocultas" solo muestra su sección aparte (ExcluidasResumen).
  const excluidasIds = idsExcluidas(categorias);
  const disp = disponibleParaAsignar(movimientos, allPresupuestos, mes, settings ?? null, excluidasIds, cuentas);
  const balMap = balancesCategoria(movimientos, allPresupuestos, mes, settings ?? null, cuentas);
  const bal = (id: string) =>
    balMap.get(id) ?? { asignadoMes: 0, gastadoMes: 0, disponible: 0 };
  const budgetMap = new Map(presupuestos.map((p) => [p.categoria, p.monto]));

  const catsGasto = categorias.filter((c) => c.tipo === "gasto" && !excluidasIds.has(c.id));
  const catsExcluidas = categorias
    .filter((c) => c.tipo === "gasto" && excluidasIds.has(c.id))
    .sort((a, b) => (a.orden ?? 0) - (b.orden ?? 0));
  const excluidasResumen = incluirOcultas ? (
    <ExcluidasResumen cats={catsExcluidas} bal={bal} base={base} />
  ) : null;
  const catsDe = (gid: string) =>
    catsGasto.filter((c) => (c.grupo || "") === gid).sort((a, b) => (a.orden ?? 0) - (b.orden ?? 0));

  // edición local de los inputs de presupuesto
  const [montos, setMontos] = useState<Record<string, string>>({});
  useEffect(() => {
    const m: Record<string, string> = {};
    for (const c of catsGasto) {
      const b = budgetMap.get(c.id);
      m[c.id] = b ? centsToInput(b) : "";
    }
    setMontos(m);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mes, presupuestos, categorias]);

  const guardar = (catId: string) => {
    const cents = parseAmountToCents(montos[catId] || "0");
    setPres.mutate({ categoria: catId, mes, monto: Number.isNaN(cents) ? 0 : cents });
  };

  // Cubre los sobregastos (YNAB "cover overspending"): a cada categoría visible con disponible
  // acumulado NEGATIVO le sube lo asignado este mes justo para dejarla en 0. Nunca baja una
  // asignación, así que no toca ahorros ni fondos acumulados (antes ponía asignado = gastado
  // en todas y borraba, p. ej., lo asignado a "Ahorro" en un mes sin gasto). Como el negativo
  // de meses anteriores se reinicia a 0, solo cubre el sobregasto del mes visto.
  const cubrirSobregastos = async () => {
    const items = catsGasto
      .map((c) => ({ c, b: bal(c.id) }))
      .filter(({ b }) => b.disponible < 0)
      .map(({ c, b }) => ({ categoria: c.id, mes, monto: b.asignadoMes - b.disponible }));
    if (items.length === 0) {
      alert("No hay categorías en negativo este mes.");
      return;
    }
    const total = items.reduce((a, it) => a + (it.monto - bal(it.categoria).asignadoMes), 0);
    if (
      !confirm(
        `¿Cubrir ${items.length} categoría(s) en negativo? Se asignarán ${formatMoney(total, base)} más ` +
          `este mes para dejarlas en 0. Las demás categorías no cambian.`
      )
    )
      return;
    await assignSpent.mutateAsync(items);
  };

  // totales: asignado y gastado del mes; disponible = saldo acumulado
  let totalBudget = 0;
  let totalSpent = 0;
  let totalDisp = 0;
  for (const c of catsGasto) {
    const b = bal(c.id);
    totalBudget += b.asignadoMes;
    totalSpent += b.gastadoMes;
    totalDisp += b.disponible;
  }

  const gruposConGasto = grupos.filter((g) => catsDe(g.id).length > 0);
  const sinGrupo = catsDe("");

  const filaCategoria = (c: Categoria) => {
    const { gastadoMes, disponible } = bal(c.id);
    const availStart = disponible + gastadoMes; // disponible al inicio del mes
    return (
      <tr key={c.id}>
        <td style={{ paddingLeft: 24 }}>
          <button className="link" onClick={() => verMovimientos(c.id)} title="Ver movimientos del mes">
            {c.nombre}
          </button>
          {disponible < 0 && (
            <div className="neg" style={{ fontSize: 12 }} title={AVISO_SOBREGASTO} data-testid="presupuesto-aviso-sobregasto">
              ⚠ {AVISO_SOBREGASTO}
            </div>
          )}
        </td>
        <td className="num">
          <input
            className="bud-input"
            value={montos[c.id] ?? ""}
            placeholder="0.00"
            onChange={(e) => setMontos({ ...montos, [c.id]: e.target.value })}
            onBlur={() => guardar(c.id)}
            onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
          />
        </td>
        <td className="num">{formatMoney(gastadoMes, base)}</td>
        <td
          className={"num " + (disponible < 0 ? "neg" : disponible > 0 ? "pos" : "muted")}
          title={disponible < 0 ? AVISO_SOBREGASTO : undefined}
        >
          {formatMoney(disponible, base)}
        </td>
        <td>
          <Barra spent={gastadoMes} budget={availStart} />
        </td>
      </tr>
    );
  };

  const totalesGrupo = (cats: Categoria[]) => {
    let asig = 0;
    let gas = 0;
    let disp2 = 0;
    for (const c of cats) {
      const b = bal(c.id);
      asig += b.asignadoMes;
      gas += b.gastadoMes;
      disp2 += b.disponible;
    }
    return { asig, gas, disp: disp2 };
  };

  const exportarCsv = () => {
    const filas: PresupuestoCsvRow[] = [
      { nivel: "TOTAL", grupo: "", categoria: "", presupuesto: totalBudget, gastado: totalSpent, disponible: totalDisp },
    ];
    const addGrupo = (nombre: string, cats: Categoria[]) => {
      const { asig, gas, disp: gdisp } = totalesGrupo(cats);
      filas.push({ nivel: "GRUPO", grupo: nombre, categoria: "", presupuesto: asig, gastado: gas, disponible: gdisp });
      for (const c of cats) {
        const b = bal(c.id);
        filas.push({ nivel: "CATEGORIA", grupo: nombre, categoria: c.nombre, presupuesto: b.asignadoMes, gastado: b.gastadoMes, disponible: b.disponible });
      }
    };
    for (const g of gruposConGasto) addGrupo(g.nombre, catsDe(g.id));
    if (sinGrupo.length) addGrupo("Sin grupo", sinGrupo);

    const csv = presupuestoToCsv(mes, base, filas);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `presupuesto_${mes}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const navMes = (
    <div className="month-nav">
      <button onClick={() => setMes(shiftMonth(mes, -1))} title="Mes anterior">
        ◀
      </button>
      {!isMobile && (
        <input type="month" value={mes} onChange={(e) => e.target.value && setMes(e.target.value)} />
      )}
      <strong>{monthLabel(mes)}</strong>
      <button onClick={() => setMes(shiftMonth(mes, 1))} title="Mes siguiente">
        ▶
      </button>
    </div>
  );

  const acciones = (
    <>
      <label className="muted" style={{ display: "flex", alignItems: "center", gap: 6 }}>
        <input
          type="checkbox"
          style={{ width: "auto" }}
          checked={incluirOcultas}
          onChange={(e) => setIncluirOcultas(e.target.checked)}
        />
        Incluir ocultas
      </label>
      <button
        onClick={cubrirSobregastos}
        disabled={assignSpent.isPending}
        title="Sube lo asignado solo en las categorías en negativo para dejarlas en 0; no toca las demás"
      >
        Cubrir sobregastos
      </button>
      <button onClick={copiarMesAnterior} disabled={copyPres.isPending}>
        Copiar mes anterior
      </button>
      <button onClick={exportarCsv}>Exportar CSV</button>
    </>
  );

  const gruposVisibles = [
    ...gruposConGasto.map((g) => ({ id: g.id, nombre: g.nombre, cats: catsDe(g.id) })),
    ...(sinGrupo.length ? [{ id: "", nombre: "Sin grupo", cats: sinGrupo }] : []),
  ];

  // Componentes de "Disponible para asignar" (FR5.1). El sobregasto de meses anteriores ya
  // viene descontado en lo que llega del mes anterior.
  const detalleDisp = (
    <>
      <p className="muted" style={{ margin: "4px 0 0" }} data-testid="presupuesto-disponible-detalle">
        Del mes anterior {formatMoney(disp.arrastrado, base)}
        {disp.sobregastoAnterior > 0 &&
          ` (incluye −${formatMoney(disp.sobregastoAnterior, base)} de sobregasto de meses anteriores)`}{" "}
        + ingresos confirmados de {monthLabel(mes)} {formatMoney(disp.ingresosMes, base)} − asignado en{" "}
        {monthLabel(mes)} {formatMoney(disp.asignadoMes, base)}. Lo que no asignes se acumula al mes siguiente.
      </p>
      {disp.ingresosSinConfirmarMes > 0 && (
        <p className="muted" style={{ margin: "4px 0 0" }} data-testid="presupuesto-ingresos-sin-confirmar">
          Ingresos sin confirmar este mes: {formatMoney(disp.ingresosSinConfirmarMes, base)} (no cuentan hasta
          confirmarlos)
        </p>
      )}
    </>
  );

  // Botón + panel para repartir lo que queda en "Disponible para asignar".
  const asignarDisp = (
    <>
      {disp.disponible > 0 && (
        <button className="primary btn-asignar-disp" onClick={() => setAsignandoDisp(true)}>
          Asignar lo disponible…
        </button>
      )}
      {asignandoDisp && (
        <AsignarDisponible
          disponible={disp.disponible}
          base={base}
          mesLabel={monthLabel(mes)}
          grupos={gruposVisibles}
          bal={bal}
          guardando={assignSpent.isPending}
          onAsignar={(items) => assignSpent.mutateAsync(items.map((it) => ({ ...it, mes })))}
          onCerrar={() => setAsignandoDisp(false)}
        />
      )}
    </>
  );

  if (isMobile) {
    const prev = shiftMonth(mes, -1);
    const anterior = new Map(allPresupuestos.filter((p) => p.mes === prev).map((p) => [p.categoria, p.monto]));
    const gruposMovil = gruposVisibles;
    return (
      <div className="bm-page">
        <div className="bm-mes">{navMes}</div>
        <div className={"card disponible-card" + (disp.disponible < 0 ? " neg" : "")}>
          <div className="muted">Disponible para asignar</div>
          <div className={"stat " + (disp.disponible < 0 ? "neg" : "pos")}>
            {formatMoney(disp.disponible, base)}
          </div>
          {disp.disponible < 0 && (
            <div className="error" style={{ marginBottom: 0 }}>
              ⚠ Estás asignando más de lo que tienes disponible.
            </div>
          )}
          {detalleDisp}
          <div className="bm-totales">
            <span>Asignado {formatMoney(totalBudget, base)}</span>
            <span>Gastado {formatMoney(totalSpent, base)}</span>
          </div>
          {asignarDisp}
        </div>
        <PresupuestoMovil
          grupos={gruposMovil}
          bal={bal}
          base={base}
          asignadoMesAnterior={anterior}
          guardando={setPres.isPending}
          onGuardar={(categoria, monto) => setPres.mutateAsync({ categoria, mes, monto })}
          onVerMovimientos={verMovimientos}
        />
        {excluidasResumen}
        <details className="bm-acciones">
          <summary>Más acciones</summary>
          <div>{acciones}</div>
        </details>
      </div>
    );
  }

  return (
    <div>
      <div className="page-head">
        <h2>Presupuesto</h2>
        <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
          {acciones}
          {navMes}
        </div>
      </div>

      <div className={"card disponible-card" + (disp.disponible < 0 ? " neg" : "")}>
        <div className="muted">Disponible para asignar ({base})</div>
        <div className={"stat " + (disp.disponible < 0 ? "neg" : "pos")}>
          {formatMoney(disp.disponible, base)}
        </div>
        {detalleDisp}
        {asignarDisp}
        {disp.disponible < 0 && (
          <div className="error" style={{ marginBottom: 0 }}>
            ⚠ Estás asignando más de lo que tienes disponible.
          </div>
        )}
      </div>

      <div className="card">
        <div className="row">
          <div>
            <div className="muted">Presupuestado ({base})</div>
            <div className="stat" style={{ fontSize: 18 }}>
              {formatMoney(totalBudget, base)}
            </div>
          </div>
          <div>
            <div className="muted">Gastado</div>
            <div className="stat" style={{ fontSize: 18 }}>
              {formatMoney(totalSpent, base)}
            </div>
          </div>
          <div>
            <div className="muted">Disponible (acumulado)</div>
            <div className={"stat " + (totalDisp < 0 ? "neg" : "pos")} style={{ fontSize: 18 }}>
              {formatMoney(totalDisp, base)}
            </div>
          </div>
        </div>
      </div>

      <div className="card">
        <table className="budget-table">
          <thead>
            <tr>
              <th>Categoría</th>
              <th className="num">Asignado ({base})</th>
              <th className="num">Gastado</th>
              <th className="num">Disponible (acum.)</th>
              <th>Avance</th>
            </tr>
          </thead>
          <tbody>
            {gruposConGasto.map((g) => {
              const cats = catsDe(g.id);
              const { asig, gas, disp: gdisp } = totalesGrupo(cats);
              return (
                <Fragment key={g.id}>
                  <tr className="rep-grupo">
                    <td>
                      <strong>{g.nombre}</strong>
                    </td>
                    <td className="num">
                      <strong>{formatMoney(asig, base)}</strong>
                    </td>
                    <td className="num">
                      <strong>{formatMoney(gas, base)}</strong>
                    </td>
                    <td className={"num " + (gdisp < 0 ? "neg" : gdisp > 0 ? "pos" : "")}>
                      <strong>{formatMoney(gdisp, base)}</strong>
                    </td>
                    <td>
                      <Barra spent={gas} budget={gdisp + gas} />
                    </td>
                  </tr>
                  {cats.map(filaCategoria)}
                </Fragment>
              );
            })}
            {sinGrupo.length > 0 && (
              <Fragment>
                <tr className="rep-grupo">
                  <td colSpan={5}>
                    <strong>Sin grupo</strong>
                  </td>
                </tr>
                {sinGrupo.map(filaCategoria)}
              </Fragment>
            )}
          </tbody>
        </table>
      </div>

      {excluidasResumen}
    </div>
  );
}
