## Developer Code Scan Results

Repo: NoMoreExcel (raíz del proyecto, sin repos registrados). Commit: 7d1ef848906952bbd80f360fd14ab226d619518b. Profundidad: Minimal. Amplitud: FULL (`./`).

### Scan Coverage
- **Analyzed deeply**:
  - `frontend/src/lib/` (finance.ts, types.ts, money.ts, pb.ts, version.ts)
  - `frontend/src/hooks/queries.ts`
  - `frontend/src/pages/Presupuesto.tsx`
  - `frontend/src/pages/Dashboard.tsx` (bloque del mes actual y Disponible para asignar)
  - `frontend/src/components/Alertas.tsx`
  - `pb/pb_hooks/budget.pb.js`, `movimientos.pb.js`, `transfers.pb.js`, `reconcile.pb.js`, `guards.pb.js`, `prestamos.pb.js`, `settings.pb.js`
  - `pb/pb_hooks/mcp_calculos.js`, `mcp_tools_presupuesto.js`, `mcp_tools_lectura.js` (resumen_mes, resumen_presupuesto), `mcp_util.js` (cargarDatos)
  - `pb/pb_migrations/` (las 10 migraciones)
  - `Dockerfile`, `fly.toml`, `.github/workflows/fly-deploy.yml`, `frontend/package.json`, `frontend/tsconfig.json`, `frontend/vite.config.ts`
  - `README.md` (secciones de presupuesto, invariantes y manual), `scripts/mcp-paridad.mjs` (cabecera)
- **Skimmed only**:
  - `frontend/src/pages/` (Movimientos, Cuentas, Categorias, Reportes, Ajustes, Login)
  - `frontend/src/components/` (AsignarDisponible, PresupuestoMovil, RegistroRapido, MovimientosMovil, PagarPrestamo, GastoMesChart, Combobox, Layout, Modal)
  - `frontend/src/lib/csv.ts`, `theme.ts`, `frontend/src/hooks/auth.tsx`, `useMediaQuery.ts`, `frontend/src/index.css`
  - `pb/pb_hooks/import.pb.js`, `reset.pb.js`, `mcp.pb.js`, `mcp_tools.js`, `mcp_tools_catalogos.js`, `mcp_tools_movimientos.js`, `mcp_tools_prestamos.js`, `mcp_catalogo.js`
  - `scripts/` (diagnose.mjs, mcp-smoke.mjs, verify.mjs, download-pocketbase.sh, icon/), `CHANGELOG.md`, `frontend/public/`
- **Left out**: `.kiro/`, `aidlc/` (instalación y workspace de AI-DLC); `frontend/node_modules/` y `frontend/dist/` (ausentes en disco y en `.gitignore`); `pb/pb_data/` y `pb/pocketbase` (ignorados, ausentes).

### Packages Found
- frontend — app web (SPA/PWA) — TypeScript/React — UI, cálculo de presupuesto y reportes en cliente
- pb/pb_hooks — hooks y rutas de PocketBase — JavaScript (goja) — invariantes, endpoints custom y servidor MCP
- pb/pb_migrations — migraciones de esquema — JavaScript — colecciones y campos
- scripts — utilidades Node — JavaScript (mjs) — verificación, diagnóstico y paridad finance.ts vs mcp_calculos.js

### Build System
- **Type**: npm + Vite (frontend); Docker multietapa que empaqueta PocketBase y el frontend compilado
- **Config Files**: `frontend/package.json`, `frontend/vite.config.ts`, `frontend/tsconfig.json`, `frontend/tsconfig.node.json`, `Dockerfile`, `fly.toml`, `.dockerignore`
- **Build Dependencies**: `npm run build` (`tsc -b && vite build`) genera `dist`, que el Dockerfile copia a `/pb/pb_public`; hooks y migraciones se copian tal cual

### APIs Discovered
- PocketBase REST de colecciones (cuentas, categorias, grupos, movimientos, presupuestos, settings) con regla de dueño `@request.auth.id = usuario` — migraciones — 6 colecciones
- Rutas custom con `$apis.requireAuth()` — `pb/pb_hooks/` — 8: `POST /api/budget/set`, `POST /api/budget/copy`, `POST /api/transfers`, `POST /api/transfers/update`, `POST /api/reconcile`, `POST /api/import`, `POST /api/prestamos/pagar`, `POST /api/reset` (más `GET /api/backup`)
- MCP JSON-RPC 2.0 (`POST /api/mcp`, token Bearer, apagado sin variables) — `mcp.pb.js` y `mcp_*.js` — 20 herramientas

### Frameworks & Libraries
- React 18.3 — ^18.3.1 — UI
- react-router-dom — ^6.27.0 — enrutamiento
- @tanstack/react-query — ^5.59.0 — caché de datos
- pocketbase (SDK JS) — ^0.26.2 — cliente de API
- Vite ^6.0.1, vite-plugin-pwa ^0.21.1, TypeScript ^5.6.3
- PocketBase servidor — 0.39.4 (build arg del Dockerfile); Node 20-alpine para el build; Alpine 3.20 en runtime

### Test Coverage
- **Test Directories**: ninguno
- **Test Frameworks**: ninguno; solo scripts manuales en `scripts/` (`verify.mjs` contra PocketBase vivo, `mcp-paridad.mjs` compara finance.ts con mcp_calculos.js con casos aleatorios, `mcp-smoke.mjs` contra MCP)
- **Coverage Config**: absent

### Code Quality Indicators
- **Linting**: absent (sin ESLint/Prettier; hay un `eslint-disable` en Presupuesto.tsx:100 sin ESLint instalado); TypeScript `strict`, `noUnusedLocals`, `noUnusedParameters`
- **CI/CD**: `.github/workflows/fly-deploy.yml` (despliega en push a `main` con `flyctl deploy --local-only`; no corre build, tipos ni pruebas antes)
- **Documentation**: README.md (369 líneas) y CHANGELOG.md detallados en español; comentarios de módulo en hooks y finance.ts

### Technical Debt Signals
- **Lógica de presupuesto duplicada**: `frontend/src/lib/finance.ts` y `pb/pb_hooks/mcp_calculos.js` (goja no comparte módulos); la paridad depende de correr `scripts/mcp-paridad.mjs` a mano.
- **Sin pruebas automatizadas** de la aritmética de presupuesto en CI.
- **Mes actual en UTC**: `Presupuesto.tsx:23` y `Alertas.tsx` usan `new Date().toISOString().slice(0,7)`; en Guatemala (UTC-6) el mes cambia a las 18:00 del último día. `Dashboard.tsx` usa `ymdLocal()`.
- **Conversión USD a tasa global actual** en `balancesCategoria`, `disponibleParaAsignar` y reportes, no la `tc_base` histórica (solo `patrimonio` usa costo histórico).
- **Tratamiento inconsistente de categorías excluidas/ocultas** (detalle abajo).
- **El sobregasto no entra a "Disponible para asignar"** (detalle abajo).

## Handoff Summary
- **Intent-relevant finding**: el cálculo del presupuesto ocurre en el cliente (`frontend/src/lib/finance.ts`, réplica en `pb/pb_hooks/mcp_calculos.js`); PocketBase solo guarda `presupuestos(usuario, categoria, mes, monto)` y movimientos.
  - `disponibleParaAsignar` (finance.ts:144-196): `disponible = (Σ ingresos con mes efectivo < mes − Σ presupuestos con mes < mes) + ingresos del mes − presupuestos del mes`. **Nunca resta gasto**: un sobregasto de noviembre no cambia el "Disponible para asignar" de diciembre. Solo `Cubrir sobregastos` (Presupuesto.tsx:119) lo reduce, al subir manualmente lo asignado en el mes actual (budget.pb.js `/api/budget/set`).
  - `balancesCategoria` (finance.ts:198-240): `disponible = Σ asignado(mes ≤ M) − Σ gastado(mes ≤ M)` por categoría; arrastra negativos. El gasto incluye abonos a préstamos (pata positiva de transferencia hacia cuenta `prestamo` con `categoria_pago`). `gasto` se convierte con la tasa global (`convertCents`), `Math.abs(monto)`.
  - Cifras del encabezado vs tabla: "Disponible para asignar" usa **todos** los presupuestos (`allPresupuestos`, sin filtrar categorías ocultas) pero excluye solo los **ingresos** de categorías excluidas cuando "Incluir ocultas" está apagado (Presupuesto.tsx:83-86). "Presupuestado/Gastado/Disponible (acumulado)" suman solo `catsGasto` (Presupuesto.tsx:92-93, 142-148), que oculta o muestra categorías según el toggle. El "Disponible (acumulado)" total mezcla positivos y negativos (netea sobregastos).
  - Dashboard.tsx:91 y Alertas.tsx:30 pasan siempre las excluidas (sin toggle), así que su "Disponible para asignar" difiere del de Presupuesto cuando "Incluir ocultas" está activo. `asignadoMes` del Dashboard excluye categorías excluidas; el de `disponibleParaAsignar` no.
  - README.md (sección "Sobregasto que se arrastra") declara que sobregastar no es sobreasignar: es decisión de diseño documentada, distinta del comportamiento YNAB de efectivo.
  - No existe "edad del dinero" en el código (sin coincidencias). `conciliado` (confirmado) solo afecta `saldoCleared` de cuentas, no el presupuesto. Los ajustes de conciliación (`reconcile.pb.js`) crean la categoría "Ajuste de conciliación" **sin** `excluir_presupuesto`, por lo que cuentan en "Disponible para asignar" y en gasto.
- **Risks / follow-up**: cualquier arreglo debe cambiar `finance.ts` y `mcp_calculos.js` a la vez y correr `scripts/mcp-paridad.mjs`; `mcp_tools_presupuesto.js` (`efecto`) y `mcp_tools_lectura.js` (`resumen_mes`, `resumen_presupuesto`) consumen las mismas funciones. Los consumidores de `disponibleParaAsignar` son Presupuesto.tsx, Dashboard.tsx, Alertas.tsx y las herramientas MCP. No hay pruebas automáticas, así que el cambio necesita casos nuevos (sobregasto de mes anterior, categoría excluida con presupuesto, ingreso USD). Un ingreso de reembolso en categoría no excluida infla "Disponible para asignar" si el gasto "Por cobrar" excluido nunca lo restó (a confirmar con datos reales).
