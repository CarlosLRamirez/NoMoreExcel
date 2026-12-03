import type { BalanceCategoria } from "../lib/finance";
import { formatMoney } from "../lib/money";
import type { Categoria, Moneda } from "../lib/types";

/**
 * Categorías excluidas del presupuesto (marca "Excluir del presupuesto y reportes" o ajustes
 * de conciliación), de solo lectura. Sus cifras son informativas: nunca entran en
 * "Disponible para asignar" ni en los totales de la pantalla. Se muestra solo con
 * "Incluir ocultas" encendido.
 */
export function ExcluidasResumen({
  cats,
  bal,
  base,
}: {
  cats: Categoria[];
  bal: (id: string) => BalanceCategoria;
  base: Moneda;
}) {
  let asig = 0;
  let gas = 0;
  let disp = 0;
  for (const c of cats) {
    const b = bal(c.id);
    asig += b.asignadoMes;
    gas += b.gastadoMes;
    disp += b.disponible;
  }
  const clase = (v: number) => "num " + (v < 0 ? "neg" : v > 0 ? "pos" : "muted");

  return (
    <section className="card" data-testid="presupuesto-excluidas">
      <h3 style={{ marginTop: 0 }}>Categorías excluidas (no cuentan en el presupuesto)</h3>
      {cats.length === 0 ? (
        <p className="muted" style={{ margin: 0 }}>
          No hay categorías de gasto excluidas.
        </p>
      ) : (
        <table className="budget-table" data-testid="presupuesto-excluidas-tabla">
          <thead>
            <tr>
              <th>Categoría</th>
              <th className="num">Asignado ({base})</th>
              <th className="num">Gastado</th>
              <th className="num">Disponible (acum.)</th>
            </tr>
          </thead>
          <tbody>
            {cats.map((c) => {
              const b = bal(c.id);
              return (
                <tr key={c.id}>
                  <td style={{ paddingLeft: 24 }}>{c.nombre}</td>
                  <td className="num">{formatMoney(b.asignadoMes, base)}</td>
                  <td className="num">{formatMoney(b.gastadoMes, base)}</td>
                  <td className={clase(b.disponible)}>{formatMoney(b.disponible, base)}</td>
                </tr>
              );
            })}
            <tr className="rep-grupo">
              <td>
                <strong>Total excluidas</strong>
              </td>
              <td className="num">
                <strong>{formatMoney(asig, base)}</strong>
              </td>
              <td className="num">
                <strong>{formatMoney(gas, base)}</strong>
              </td>
              <td className={clase(disp)}>
                <strong>{formatMoney(disp, base)}</strong>
              </td>
            </tr>
          </tbody>
        </table>
      )}
    </section>
  );
}
