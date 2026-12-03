# Dependencies

## Externas (runtime del frontend)

| Paquete | Rango | Uso |
|---|---|---|
| react, react-dom | ^18.3.1 | UI |
| react-router-dom | ^6.27.0 | rutas |
| @tanstack/react-query | ^5.59.0 | caché y mutaciones |
| pocketbase | ^0.26.2 | cliente de API |

## Externas (desarrollo)

`typescript` ^5.6.3, `vite` ^6.0.1, `@vitejs/plugin-react` ^4.3.3, `vite-plugin-pwa` ^0.21.1, `@types/react` ^18.3.12, `@types/react-dom` ^18.3.1, `@types/node` ^20.19.43. Bloqueo en `frontend/package-lock.json`. `scripts/mcp-paridad.mjs` requiere `esbuild` presente en `frontend/node_modules` (dependencia transitiva de Vite, no declarada).

## Externas (infraestructura)

- Binario PocketBase 0.39.4 descargado de GitHub Releases en el `Dockerfile` (`linux_amd64`) y por `scripts/download-pocketbase.sh` en local.
- Imágenes `node:20-alpine` y `alpine:3.20`; acción `superfly/flyctl-actions/setup-flyctl@master` (sin versión fija).
- Secretos: `FLY_API_TOKEN` (GitHub), `MCP_TOKEN` y `MCP_USER_EMAIL` (Fly).

## Internas

- `pages/*` y `components/*` dependen de `hooks/queries.ts`, `lib/finance.ts`, `lib/money.ts`, `lib/types.ts`.
- `lib/finance.ts` solo importa tipos de `lib/types.ts`.
- `pb/pb_hooks/mcp_tools*.js` dependen de `mcp_util.js` y `mcp_calculos.js` (vía `require` con `__hooks`); `mcp_catalogo.js` reúne los módulos de herramientas.
- Acoplamiento por copia: `mcp_calculos.js` replica `finance.ts` (`disponibleParaAsignar`, `balancesCategoria`, `patrimonio`, `saldosPorCuenta`, `ingresoVsGastoPorMes`, `totalesPorTag`); no hay dependencia de código entre ambos.
- Las migraciones fijan IDs de colección (`cuentas_0000001`, `categorias_0001`, `movimientos_001`, `presupuestos001`, `grupos_00000001`, `settings_000001`) que otras migraciones referencian.
- Referencias circulares: ninguna detectada en el frontend.
