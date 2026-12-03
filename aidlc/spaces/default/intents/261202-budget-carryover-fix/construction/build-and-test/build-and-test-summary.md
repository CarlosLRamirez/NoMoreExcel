# Resumen de Build and Test

Entradas: `aidlc/spaces/default/intents/261202-budget-carryover-fix/construction/code-generation/code-generation-plan.md` (con su Testing Contract), `unit-test-instructions.md` y `code-summary.md`. Estrategia Minimal, alcance bugfix, sin Units.

## Estado

- Construcción: correcta (`npm --prefix frontend run build`, código 0).
- Pruebas: 25 de 25 en verde y paridad sin diferencias (400 escenarios, 4400 comparaciones). Detalle en `test-results.md`.
- Trazabilidad: PASS, sin requisitos sin cubrir (`cross-unit-traceability.md`).

## Tipos de prueba

- Pruebas unitarias de lógica en Node (Vitest): `frontend/src/lib/finance.test.ts` y `frontend/src/lib/fechas.test.ts`.
- Prueba de paridad aleatoria en Node: `scripts/mcp-paridad.mjs`.
- Con estrategia Minimal no se generan instrucciones de integración, rendimiento ni seguridad aparte.

## Cobertura esperada

El alcance bugfix no fija un piso de cobertura de líneas. Cada función nueva o cambiada de `finance.ts` tiene pruebas de caso feliz y de borde.

## Target Verification Matrix

| Target ID | Source | Expected | Actual | Evidence | Owning Stage | Verdict |
|---|---|---|---|---|---|---|
| TC-REGRESION | Testing Contract, scope_floor | Regresión dirigida del defecto | Prueba "diciembre" espera -719346 centavos y pasa | `cd frontend && npx vitest run src/lib/finance.test.ts src/lib/fechas.test.ts` (25/25) | build-and-test | Met |
| TC-SUITE-VERDE | Testing Contract, scope_floor | Suite existente en verde | La única verificación previa (`scripts/mcp-paridad.mjs`) pasa | `node scripts/mcp-paridad.mjs` (4400 comparaciones) | build-and-test | Met |
| TC-MINIMAL | Testing Contract, strategy_volume | Una prueba por requisito y un caso feliz por componente | 22 pruebas de finance y 3 de fechas cubren FR1 a FR4, FR6, FR8 a FR10, NFR1 y NFR4 | `frontend/src/lib/finance.test.ts`, `frontend/src/lib/fechas.test.ts` | build-and-test | Met |
| NFR1 | requirements.md, NFR1 | Identidad FR3.2 al centavo | Se cumple en 200 escenarios aleatorios con semilla fija | prueba de identidad en `finance.test.ts` | build-and-test | Met |
| NFR2 | requirements.md, NFR2 | Ningún dato ni esquema modificado | Sin cambios en `pb/pb_migrations/`; la única escritura nueva marca excluida la categoría de ajuste al crearla | `git status --short`; `pb/pb_hooks/reconcile.pb.js` | build-and-test | Met |
| NFR3 | requirements.md, NFR3 | Paridad sin diferencias | 0 diferencias | `node scripts/mcp-paridad.mjs` | build-and-test | Met |
| NFR4 | requirements.md, NFR4 | 10,000 movimientos en menos de 200 ms | Pasa dentro del límite, en Node | prueba de rendimiento en `finance.test.ts` | build-and-test | Met |
| NFR5 | requirements.md, NFR5 | Sin datos reales en el repositorio | Datos sintéticos con ids `c1`, `a1` | `finance.test.ts` | build-and-test | Met |

## Preparación

- Lista para construir: sí.
- Lista para probar: sí.
- Lista para desplegar: sí, después de la verificación manual con datos reales de `code-summary.md` y de un respaldo.

## Limitaciones y pendientes

- La pantalla de Presupuesto (interruptor "Incluir ocultas", sección de excluidas, textos y avisos) no se probó en un navegador; solo se compiló.
- El criterio de FR11 de que la prueba de diciembre falle con el código anterior no se ejecutó.
- Hallazgos aceptados en la revisión de Code Generation: gastos sin categoría que restan sin una fila visible (R-02), Resumen con el mes del navegador (R-03) y Reportes con los ajustes de conciliación existentes (R-05).
