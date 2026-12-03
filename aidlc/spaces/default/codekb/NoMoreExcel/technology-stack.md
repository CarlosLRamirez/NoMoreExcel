# Technology Stack

| Capa | Tecnología | Versión | Notas |
|---|---|---|---|
| Lenguaje frontend | TypeScript | ^5.6.3 | `strict`, `noUnusedLocals`, `noUnusedParameters`; target ES2020 |
| UI | React | ^18.3.1 | `react-dom` ^18.3.1, `StrictMode` |
| Enrutamiento | react-router-dom | ^6.27.0 | |
| Datos en cliente | @tanstack/react-query | ^5.59.0 | `refetchOnWindowFocus: false`, `retry: 1` |
| SDK backend | pocketbase (JS) | ^0.26.2 | `autoCancellation(false)` |
| Build | Vite | ^6.0.1 | con `@vitejs/plugin-react` ^4.3.3 |
| PWA | vite-plugin-pwa | ^0.21.1 | `registerType: autoUpdate`; denylist de `/api/` y `/_/` |
| Backend | PocketBase | 0.39.4 | binario Go con SQLite; hooks JS (goja) y migraciones JS |
| Contenedor | Node 20-alpine (build), Alpine 3.20 (runtime) | | `Dockerfile` multietapa |
| Hosting | Fly.io | | app `nomoreexcel`, región `dfw`, 1 CPU, 512 MB, volumen `pb_data`, `auto_stop_machines` |
| CI/CD | GitHub Actions + flyctl | `actions/checkout@v4` | despliegue en push a `main` |
| Scripts | Node >= 18 (fetch global), esbuild (vía `frontend/node_modules`) | | `scripts/*.mjs` |
| Estilos | CSS propio (`index.css`, 1485 líneas), tema claro/oscuro | | sin librería de UI |
| Integración IA | MCP (JSON-RPC 2.0 sobre HTTP) | | variables `MCP_TOKEN`, `MCP_USER_EMAIL`, `MCP_TZ_OFFSET_HOURS` |

Versión de la app: `frontend/package.json` 1.18.0 (CHANGELOG 2026-11-28). Idioma de UI y moneda: español, GTQ (símbolo "Q") y USD ("$"), formato `es-GT`.
