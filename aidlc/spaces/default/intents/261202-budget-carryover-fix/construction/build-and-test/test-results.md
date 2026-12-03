# Resultados de construcción y pruebas

Comandos tomados de `aidlc/spaces/default/intents/261202-budget-carryover-fix/construction/code-generation/unit-test-instructions.md` y de `build-instructions.md`. Ejecutados el 2026-12-03 en la Mac de desarrollo (Node), desde la raíz del proyecto, una vez cada uno.

## Construcción

| Comando | Código de salida | Resultado |
|---|---|---|
| `npm --prefix frontend run build` | 0 | `tsc -b` sin errores; `vite build` con 108 módulos, `dist/assets/index-BNeUk-qT.js` 360.00 kB (107.91 kB gzip), PWA con 8 entradas precargadas |

## Pruebas

| Comando | Código de salida | Total | Pasaron | Fallaron | Omitidas |
|---|---|---|---|---|---|
| `cd frontend && npx vitest run src/lib/finance.test.ts src/lib/fechas.test.ts` | 0 | 25 | 25 | 0 | 0 |
| `node scripts/mcp-paridad.mjs` | 0 | 400 escenarios, 4400 comparaciones | todas | 0 | 0 |

Detalle de Vitest: `src/lib/finance.test.ts` 22 pruebas, `src/lib/fechas.test.ts` 3 pruebas, duración 523 ms (pruebas 99 ms).

Salida de paridad: "✅ 400 escenarios aleatorios, 4400 comparaciones: mcp_calculos.js coincide con finance.ts".

## Fallos

Ninguno.

## Cobertura

No se midió cobertura de líneas: el alcance bugfix no define un piso de cobertura y el proyecto no tiene configuración de cobertura.

## Otras verificaciones

- Sintaxis de goja: no hay `?.` ni `??` en `mcp_calculos.js`, `mcp_tools_lectura.js`, `mcp_tools_presupuesto.js`, `mcp_util.js` ni `reconcile.pb.js` (la única coincidencia es el comentario de la línea 9 de `mcp_calculos.js`).
- Sin migraciones: `git status` no muestra cambios en `pb/pb_migrations/`.

## Dónde corrió cada verificación

Todas las pruebas corrieron en Node. Ninguna corrió en un navegador real: la pantalla de Presupuesto (interruptor "Incluir ocultas", sección de excluidas, textos de la tarjeta y avisos) solo se compiló y queda para la verificación manual de `code-summary.md`.
