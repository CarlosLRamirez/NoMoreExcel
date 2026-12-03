# Architecture

## Architecture Analysis

### System Overview

Monolito desplegable: un único proceso PocketBase (Go, SQLite) sirve la API REST de colecciones, las rutas custom en `pb/pb_hooks/*.pb.js`, el servidor MCP y el frontend compilado (`pb_public`, SPA/PWA React). El cliente descarga todos los movimientos, presupuestos, categorías, cuentas y settings del usuario y **calcula en el navegador** saldos, patrimonio, presupuesto y reportes (`frontend/src/lib/finance.ts`). Todo el dinero son enteros en centavos.

### Architectural Style

Monolito de una instancia con lógica de lectura en el cliente y reglas de escritura (invariantes) en hooks del servidor. Evidencia: `Dockerfile` (un contenedor), `fly.toml` (una máquina con volumen `pb_data`), comentario en `finance.ts` ("No se guardan saldos: se computan").

### Component Relationships

```mermaid
flowchart LR
  UI[React pages and components] --> Q[hooks/queries.ts TanStack Query]
  Q --> SDK[PocketBase JS SDK]
  UI --> F[lib/finance.ts calculos]
  SDK -->|REST colecciones| PB[PocketBase]
  SDK -->|POST /api/budget/set, transfers, reconcile, import| H[pb_hooks rutas custom]
  H --> DB[(SQLite pb_data)]
  PB --> DB
  PB --> HK[hooks de modelo movimientos.pb.js guards.pb.js]
  MCP[Claude via POST /api/mcp] --> MT[mcp_tools*.js]
  MT --> MC[mcp_calculos.js copia de finance.ts]
  MT --> DB
```

Texto alternativo: la UI usa hooks de consulta que llaman al SDK de PocketBase; las lecturas traen colecciones completas y `finance.ts` calcula en el cliente; las escrituras de presupuesto, transferencias, conciliación e importación pasan por rutas custom; el MCP repite los cálculos en `mcp_calculos.js` sobre la misma base.

### Cálculo del presupuesto (foco del intent)

Todo ocurre en el cliente (y en la copia MCP); el servidor solo guarda `presupuestos(usuario, categoria, mes, monto)` vía `POST /api/budget/set`.

```mermaid
flowchart TD
  I[Ingresos tipo ingreso no eliminados] -->|excluye categorias excluidas si toggle apagado| IM[ingresos con mes efectivo anterior, igual al mes]
  P[Todos los presupuestos del usuario] --> PA[asignado anterior y asignado del mes]
  IM --> R[Disponible para asignar = ingresos anteriores - asignado anterior + ingresos del mes - asignado del mes]
  PA --> R
  G[Gastos no eliminados y abonos a prestamo] --> B[Disponible por categoria = suma asignado hasta mes - suma gastado hasta mes]
  P --> B
  B --> T[Totales Presupuestado, Gastado, Disponible acumulado por grupo y total]
  G -. no participa .-> R
```

Texto alternativo: "Disponible para asignar" usa solo ingresos y presupuestos; el gasto solo entra al saldo por categoría. Por eso un sobregasto deja la categoría en negativo y arrastrado, pero no cambia el disponible para asignar.

Fórmulas (finance.ts):

- `disponibleParaAsignar(movimientos, presupuestos, mes, settings, excluidas)` (líneas 144-196): `arrastrado = arrastradoIngresos - arrastradoAsignado`; `disponible = arrastrado + ingresosMes - asignadoMes`. El mes efectivo de un ingreso es `ingreso_proximo_mes ? addMonth(mes de fecha, 1) : mes de fecha`. Los ingresos USD se convierten con `convertCents(m.monto, m.moneda, monedaBase, tc)` a la tasa global. Se ignoran ingresos cuya `categoria` esté en `excluidas`; **los presupuestos no se filtran**.
- `balancesCategoria(...)` (198-240): `disponible = (cumAsignado.get(id) ?? 0) - (cumGastado.get(id) ?? 0)` con `p.mes <= mes` y `fecha.slice(0,7) <= mes`. `gastado` suma `|monto|` de `tipo === "gasto"` y de abonos a préstamo (`abonoPrestamo`: pata `monto > 0` de una transferencia hacia una cuenta `prestamo` con `categoria_pago`), convertidos a tasa global. No filtra categorías excluidas.
- `Presupuesto.tsx` (líneas 83-147): `excluidasIds = incluirOcultas ? [] : excluidas`; `catsGasto` = categorías `tipo === "gasto"` y (`incluirOcultas` o no excluidas); totales `totalBudget`, `totalSpent`, `totalDisp` son sumas sobre `catsGasto` de `asignadoMes`, `gastadoMes`, `disponible`; totales por grupo en `totalesGrupo`.
- `cubrirSobregastos` (Presupuesto.tsx:119): para cada categoría visible con `disponible < 0` fija `monto = asignadoMes - disponible`, lo que sube la asignación del **mes visible** y baja "Disponible para asignar" de ese mes. Es manual.

Arrastre mes a mes:

- Por categoría: el saldo (positivo o negativo) se arrastra porque es acumulado. El sobregasto de noviembre aparece como negativo en diciembre en esa categoría.
- Global: lo no asignado se arrastra (positivo o negativo). El sobregasto no se traslada al global; solo la sobreasignación (asignado > ingresos) lo hace negativo.
- Identidad (todas las categorías incluidas): `Disponible para asignar + Σ disponible por categoría = Σ ingresos − Σ gastos`. Con "Incluir ocultas" apagado esa identidad no se cumple en pantalla (ver Inconsistencias).

### Data Flow

1. Login con PocketBase auth (`hooks/auth.tsx`). Registro público cerrado.
2. Las páginas leen con `useMovimientos` (`eliminado = false`), `useAllPresupuestos`, `useCategorias`, `useCuentas`, `useSettings`; React Query cachea e invalida tras mutaciones.
3. Escritura: movimientos por la API de colección (hook `movimientos.pb.js` normaliza y congela `tc_base`); transferencias por `/api/transfers`; presupuesto por `/api/budget/set`.
4. Los cálculos se recomputan en cada render.

### Inconsistencias en el tratamiento de categorías excluidas y cifras

- "Disponible para asignar" resta **todos** los presupuestos (incluidos los de categorías excluidas) y excluye solo ingresos de categorías excluidas, y solo con el toggle apagado. Al activar "Incluir ocultas" cambia por esos ingresos.
- "Presupuestado/Gastado/Disponible" del encabezado y de la tabla filtran por `catsGasto`, así que cambian con el toggle por una razón distinta (filas de categorías excluidas). `disp.asignadoMes` (texto de la tarjeta) y `totalBudget` pueden no coincidir.
- Dashboard.tsx:91 y Alertas.tsx:30 aplican siempre las excluidas; Presupuesto con toggle activo muestra otro "Disponible para asignar" que el Resumen.
- `balancesCategoria` y `gastoEnMesPorCategoria` no filtran excluidas; `gastoPorGrupo`, `ingresoVsGastoPorMes` y `gastoAcumuladoPorDia` sí (Reportes tiene su propio "Incluir ocultas").
- MCP `resumen_presupuesto` con `incluir_excluidas` vacía el set de excluidas igual que el toggle; `resumen_mes` y `efecto` (vista previa de asignar) usan siempre excluidas.
- Los gastos en categorías excluidas nunca restan de "Disponible para asignar"; un reembolso en categoría de ingreso no excluida sí suma (riesgo de inflar el disponible; verificar con los datos reales de "Cuentas por Cobrar").
- Ajustes de conciliación (`reconcile.pb.js`) crean "Ajuste de conciliación" con `excluir_presupuesto` falso, sin grupo: un ajuste positivo sube el disponible para asignar y uno negativo cae en "Sin grupo".
- USD se convierte a la tasa global vigente (`settings.tipo_cambio_usd`), así que cambiar la tasa reescribe meses pasados en presupuesto; solo `patrimonio` usa `tc_base`.

### Key Design Decisions

- Cálculo en cliente, sin saldos persistidos (simple, pero cada vista carga todo el historial).
- Presupuesto en centavos de moneda base; ver `README.md` "Sobregasto que se arrastra": decisión explícita de que sobregastar no es sobreasignar.
- Reglas de integridad en hooks de servidor (`movimientos.pb.js`, `guards.pb.js`), no solo en la UI.
- Copia de la lógica en `mcp_calculos.js` porque el runtime goja de PocketBase no comparte módulos con el frontend; paridad verificada con `scripts/mcp-paridad.mjs`.

### Improvement Opportunities

- Decidir y centralizar la regla de sobregasto (restar de "Disponible para asignar" el negativo de las categorías, estilo YNAB) en una sola función, no tres.
- Usar un único conjunto de categorías excluidas para el encabezado y la tabla.
- Ejecutar paridad y pruebas de `finance.ts` en CI.

## Interaction Diagrams

### Asignar presupuesto y ver el disponible

```mermaid
sequenceDiagram
  participant U as Persona usuaria
  participant P as Presupuesto.tsx
  participant Q as queries.ts
  participant S as POST /api/budget/set
  participant D as SQLite
  U->>P: escribe monto en la fila y sale del campo
  P->>Q: useSetPresupuesto.mutate(categoria, mes, monto)
  Q->>S: pb.send POST
  S->>D: upsert presupuestos o delete si monto 0
  S-->>Q: ok
  Q->>Q: invalida presupuestos
  Q->>P: nuevos allPresupuestos
  P->>P: disponibleParaAsignar y balancesCategoria
```

Texto alternativo: el monto se envía al endpoint, que lo guarda; la invalidación recarga los presupuestos y la página recalcula todas las cifras en el cliente.

### Registrar un gasto

```mermaid
sequenceDiagram
  participant U as Persona usuaria
  participant R as RegistroRapido o Movimientos
  participant PB as PocketBase colección movimientos
  participant H as movimientos.pb.js
  U->>R: monto, cuenta, categoria
  R->>PB: create movimiento tipo gasto, monto negativo
  PB->>H: onRecordCreate normalizeMovimiento
  H->>H: valida entero, signo, pertenencia, fija moneda y tc_base
  H-->>PB: guarda
  PB-->>R: registro
  R->>R: invalida movimientos; el gasto baja el disponible de la categoria
```

Texto alternativo: el hook valida y congela `tc_base`; solo el saldo de la categoría y de la cuenta cambia, no "Disponible para asignar".
