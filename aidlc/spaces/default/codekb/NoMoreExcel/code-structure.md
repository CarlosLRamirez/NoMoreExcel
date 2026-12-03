# Code Structure

## Organización

```
./
├── Dockerfile, fly.toml, .dockerignore, .gitignore
├── .github/workflows/fly-deploy.yml     CI/CD (deploy a Fly.io)
├── README.md, CHANGELOG.md              documentación en español
├── frontend/                            SPA/PWA React + Vite + TypeScript
│   ├── index.html, package.json, tsconfig*.json, vite.config.ts, .env.example
│   ├── public/                          iconos PWA
│   └── src/
│       ├── main.tsx, App.tsx            arranque, rutas
│       ├── lib/                         finance.ts, money.ts, types.ts, csv.ts, pb.ts, theme.ts, version.ts
│       ├── hooks/                       queries.ts, auth.tsx, useMediaQuery.ts
│       ├── pages/                       Dashboard, Presupuesto, Movimientos, Cuentas, Categorias, Reportes, Ajustes, Login
│       └── components/                  Alertas, AsignarDisponible, PresupuestoMovil, RegistroRapido, MovimientosMovil, PagarPrestamo, GastoMesChart, Combobox, Layout, Modal
├── pb/
│   ├── pb_migrations/                   10 migraciones (esquema)
│   └── pb_hooks/                        hooks de modelo, rutas custom y servidor MCP
└── scripts/                             verify.mjs, diagnose.mjs, mcp-paridad.mjs, mcp-smoke.mjs, download-pocketbase.sh, icon/
```

## Clasificación de archivos

| Categoría | Archivos |
|---|---|
| Servicio/lógica de negocio | `frontend/src/lib/finance.ts`, `pb/pb_hooks/mcp_calculos.js`, `mcp_tools*.js` |
| Utilidad | `lib/money.ts`, `lib/csv.ts`, `lib/theme.ts`, `mcp_util.js` |
| Modelo/tipos | `lib/types.ts`, migraciones |
| Controlador/ruta | `budget.pb.js`, `transfers.pb.js`, `reconcile.pb.js`, `import.pb.js`, `prestamos.pb.js`, `reset.pb.js`, `mcp.pb.js` |
| Middleware/invariantes | `movimientos.pb.js`, `guards.pb.js`, `settings.pb.js` |
| Repositorio/acceso a datos | `hooks/queries.ts`, `lib/pb.ts` |
| UI | `pages/*`, `components/*`, `index.css` |
| Configuración | `vite.config.ts`, `tsconfig*.json`, `Dockerfile`, `fly.toml` |
| Migración | `pb/pb_migrations/*.js` |
| Prueba/verificación | `scripts/*.mjs` (manuales) |

## Patrones

- Dinero en centavos enteros; `parseAmountToCents`, `formatMoney` en `money.ts`.
- Funciones puras de cálculo en `finance.ts`, reutilizadas por Presupuesto, Dashboard, Alertas, RegistroRapido y copiadas a `mcp_calculos.js`.
- Un hook de React Query por colección y una mutación por acción, con invalidación de `queryKey`.
- Hooks de PocketBase: handlers autocontenidos (el runtime goja no ve el scope del módulo); sin `?.` ni `??` en el JS del servidor.
- Soft delete en movimientos (`eliminado`).
- Páginas con versión móvil separada (`PresupuestoMovil`, `MovimientosMovil`) elegida con `useIsMobile`.
