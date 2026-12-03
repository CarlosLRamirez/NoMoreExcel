# Component Inventory

Los encabezados `###` son los nombres de componente que usa el bloque Scope of Analysis. Los de profundidad completa están marcados "profundo".

## Cálculo y datos (frontend)

### finance.ts
Profundo. `frontend/src/lib/finance.ts` (470 líneas). Funciones puras en centavos:

- `saldosPorCuenta`: `saldo = saldo_inicial + Σ monto` (no eliminados); `saldoCleared` suma solo `conciliado`; tarjeta: `disponible = limite_credito + saldo`.
- `convertCents(cents, from, base, tc)`: USD a GTQ `Math.round(cents * tc)`; GTQ a USD divide.
- `patrimonio`: costo histórico por `tc_base` / `tc_base_inicial`; cae a tasa global si falta.
- `disponibleParaAsignar`: ver `architecture.md`. Excluye de ingresos las categorías de `excluidas`; no filtra presupuestos; no resta gasto.
- `balancesCategoria`: `{asignadoMes, gastadoMes, disponible}` por categoría; incluye abonos a préstamos; sin filtro de excluidas; tasa global.
- `gastoEnMesPorCategoria`, `gastoAcumuladoPorDia`, `gastoPorGrupo` (parámetro `incluirOcultas`), `ingresoVsGastoPorMes`, `totalesPorTag`, `estadoPrestamo`, `parseTags`, `todasLasTags`.
- Depende de: `lib/types.ts`.

### queries hooks
Profundo. `frontend/src/hooks/queries.ts`: `useCuentas`, `useCategorias`, `useGrupos`, `useMovimientos` (`eliminado = false`), `usePresupuestos(mes)`, `useAllPresupuestos`, `useSetPresupuesto`, `useAssignSpent` (lote de `/api/budget/set` con `Promise.all`), `useCopyPresupuesto`, `useSettings`, `useCreateTransfer`, `useReconcile`, `useImportCsv`, `useReset`, `usePagarPrestamo`. Depende de `lib/pb.ts` y PocketBase SDK.

### Presupuesto page
Profundo. `frontend/src/pages/Presupuesto.tsx` (433 líneas). Interruptor `incluirOcultas` (estado local, por defecto apagado); tarjeta "Disponible para asignar" con desglose `arrastrado + ingresos del mes − asignado`; tarjeta "Presupuestado / Gastado / Disponible (acumulado)"; tabla por grupo con inputs `bud-input`; acciones "Cubrir sobregastos", "Copiar mes anterior", "Exportar CSV". Usa `PresupuestoMovil` en móvil y `AsignarDisponible`. `curMonth` en UTC.

### Dashboard page
Profundo (bloque del mes). `frontend/src/pages/Dashboard.tsx`: patrimonio, saldos por cuenta, conciliación, tarjeta "Disponible para asignar" (excluidas siempre aplicadas), gasto acumulado del mes, top 5 categorías.

### Alertas component
Profundo. `frontend/src/components/Alertas.tsx`: alertas de dinero sin asignar o sobreasignado, movimientos sin categoría, categorías pasadas del presupuesto del mes, tipo de cambio faltante. Mes en UTC.

### Pantallas y componentes restantes
Superficial. Movimientos (1013 líneas: lista, filtros, formularios de movimiento y transferencia, CSV, confirmado), Cuentas, Categorias (flag "Excluir del presupuesto y reportes", grupos), Reportes (propio "Incluir ocultas" y exclusión por grupo), Ajustes (moneda base y tipo de cambio), Login, AsignarDisponible, PresupuestoMovil, RegistroRapido, MovimientosMovil, PagarPrestamo, GastoMesChart, Combobox, Layout, Modal.

## Backend (PocketBase)

### budget.pb.js
Profundo. Rutas `/api/budget/set` y `/api/budget/copy`.

### movimientos.pb.js
Profundo. `normalizeMovimiento` en `onRecordCreate` y `onRecordUpdate`.

### transfers.pb.js
Profundo. `/api/transfers` y `/api/transfers/update`; fija `tc_base` de cada pata.

### reconcile.pb.js
Profundo. `/api/reconcile`; crea "Ajuste de conciliación" sin excluir.

### guards.pb.js
Profundo. Bloqueos a nivel de request.

### prestamos.pb.js
Profundo. Validación de `categoria_pago` y `/api/prestamos/pagar`.

### settings.pb.js
Profundo. Al crear usuario: `settings` (GTQ, tc 0), grupos y categorías por defecto, con el grupo "Ajustes" excluido; al borrar usuario borra sus movimientos. No crea "Cuentas por Cobrar".

### mcp_calculos.js
Profundo. Copia de `finance.ts` para goja; exporta `disponibleParaAsignar`, `balancesCategoria`, `patrimonio`, `saldosPorCuenta`, `ingresoVsGastoPorMes`, `totalesPorTag`, `convertCents`, `addMonth`.

### MCP presupuesto tools
Profundo (lectura de lo relevante). `mcp_tools_presupuesto.js` (`asignar_presupuesto`, `cubrir_sobregastos`, `copiar_presupuesto`, `efecto`) y `mcp_tools_lectura.js` (`resumen_mes`, `resumen_presupuesto`). Resto de herramientas MCP (`mcp_tools.js`, `mcp_tools_catalogos.js`, `mcp_tools_movimientos.js`, `mcp_tools_prestamos.js`, `mcp.pb.js`, `mcp_util.js`, `mcp_catalogo.js`) superficial.

### PocketBase migrations
Profundo. `pb/pb_migrations/1750000000` a `1750001000` (init, conciliación, grupos, presupuestos, excluir_presupuesto, ingreso_proximo_mes, costo_historico, cerrar_registro, tags, préstamos).

### Importación y reset
Superficial. `import.pb.js` (`/api/import`), `reset.pb.js` (`/api/backup`, `/api/reset`).

## Infraestructura y scripts

### Build and deploy
Profundo. `Dockerfile`, `fly.toml`, `.github/workflows/fly-deploy.yml`.

### Scripts de verificación
Superficial salvo cabeceras. `scripts/verify.mjs`, `diagnose.mjs`, `mcp-paridad.mjs`, `mcp-smoke.mjs`.
