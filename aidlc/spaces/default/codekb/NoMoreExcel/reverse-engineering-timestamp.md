# Reverse Engineering Timestamp

## Run Record

- Date: 2026-12-02
- Commit: 7d1ef848906952bbd80f360fd14ab226d619518b

## Scope of Analysis

```yaml
scope_version: 1
kind: full
intent: budget-carryover-fix
fingerprint: fb41ec2707a04e7f7ef627660583afbf6edbd42e
analyzed:
  paths:
    - ./
  components:
    - finance.ts
    - queries hooks
    - Presupuesto page
    - Dashboard page
    - Alertas component
    - budget.pb.js
    - movimientos.pb.js
    - transfers.pb.js
    - reconcile.pb.js
    - guards.pb.js
    - prestamos.pb.js
    - settings.pb.js
    - mcp_calculos.js
    - MCP presupuesto tools
    - PocketBase migrations
    - Build and deploy
shallow:
  paths:
    - frontend/src/pages/Movimientos.tsx
    - frontend/src/pages/Cuentas.tsx
    - frontend/src/pages/Categorias.tsx
    - frontend/src/pages/Reportes.tsx
    - frontend/src/pages/Ajustes.tsx
    - frontend/src/components/
    - pb/pb_hooks/import.pb.js
    - pb/pb_hooks/reset.pb.js
    - pb/pb_hooks/mcp.pb.js
    - pb/pb_hooks/mcp_tools.js
    - pb/pb_hooks/mcp_tools_catalogos.js
    - pb/pb_hooks/mcp_tools_movimientos.js
    - pb/pb_hooks/mcp_tools_prestamos.js
    - scripts/
```
