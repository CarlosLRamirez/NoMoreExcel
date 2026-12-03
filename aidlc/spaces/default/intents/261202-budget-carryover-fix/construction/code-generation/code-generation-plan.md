# Plan de código: ajuste del cálculo de disponible, presupuestado y acumulado

## Summary

- Builds: regla YNAB de sobregasto (se descuenta del mes siguiente), solo ingresos confirmados, categorías excluidas que nunca tocan las cifras, mes en hora de Guatemala, USD con el tipo de cambio de cada movimiento y ajustes de conciliación fuera del presupuesto
- Touches: frontend/src/lib/finance.ts, nuevo frontend/src/lib/fechas.ts, Presupuesto.tsx, PresupuestoMovil.tsx, nuevo componente ExcluidasResumen.tsx, Dashboard.tsx, Alertas.tsx, pb/pb_hooks/mcp_calculos.js, mcp_tools_lectura.js, mcp_tools_presupuesto.js, mcp_util.js, reconcile.pb.js, scripts/mcp-paridad.mjs, frontend/package.json y nuevo frontend/vitest.config.ts
- Tests: unas 20 pruebas unitarias con Vitest (una o más por requisito, con la regresión de diciembre) y la prueba de paridad existente ampliada

## Fuentes

- Requisitos aprobados: `aidlc/spaces/default/intents/261202-budget-carryover-fix/inception/requirements-analysis/requirements.md` (FR1 a FR11, NFR1 a NFR5).
- Código actual: `aidlc/spaces/default/codekb/NoMoreExcel/architecture.md` (sección "Cálculo del presupuesto").
- Contrato de pruebas: test-after, estrategia Minimal, piso de bugfix (regresión dirigida y suite existente en verde).

## Diseño de la regla (referencia para todos los pasos)

Todo en centavos enteros. Para cada categoría c y mes k, en orden de meses:

- `Disponible(c, k) = max(0, Disponible(c, k-1)) + Asignado(c, k) - Gastado(c, k)`
- `Sobregasto(c, k) = max(0, -Disponible(c, k))`
- `Disponible para asignar(m) = ingresos elegibles con mes efectivo <= m - asignado de categorías incluidas hasta m - suma de Sobregasto(c, k) de categorías incluidas con k < m`
- Ingreso elegible: tipo ingreso, no eliminado, `conciliado = true`, categoría no excluida.
- Categoría excluida: `excluir_presupuesto = true`, o nombre exacto "Ajuste de conciliación" (FR10, sin tocar datos).
- Monto en moneda base de un movimiento: si su moneda es la base, el monto; si tiene `tc_base > 0`, `round(monto * tc_base)`; si no, la tasa global (FR9). Es el mismo criterio que ya usa `patrimonio`.

## Pasos

### Paso 1: Verificar el proyecto y preparar el runner de pruebas (FR11)

- [x] Agregar `vitest` como devDependency en `frontend/package.json` con `npm --prefix frontend install -D vitest@^2` (necesita internet).
- [x] Agregar el script `"test": "vitest run"` en `frontend/package.json`.
- [x] Crear `frontend/vitest.config.ts` mínimo (entorno node, solo `src/**/*.test.ts`, sin el plugin PWA).
- [x] Verificar que `cd frontend && npx vitest run src/lib/finance.test.ts src/lib/fechas.test.ts` se ejecuta (con un archivo de prueba vacío inicial si hace falta) y que `npm --prefix frontend run build` sigue pasando antes de cambiar lógica.

### Paso 2: Lógica de negocio en finance.ts (FR1, FR2, FR3, FR6, FR9, FR10)

- [x] Agregar `montoEnBase(m, monedaBase, tcGlobal)` (FR9) y usarlo en lugar de `convertCents` con tasa global en `disponibleParaAsignar`, `balancesCategoria`, `gastoPorGrupo`, `gastoEnMesPorCategoria`, `ingresoVsGastoPorMes`, `totalesPorTag` y `gastoAcumuladoPorDia`. `convertCents` se conserva para saldos de cuenta.
- [x] Agregar `idsExcluidas(categorias)` (FR6, FR10): `excluir_presupuesto` o nombre "Ajuste de conciliación". Las pantallas y el MCP dejan de construir el conjunto por su cuenta.
- [x] Agregar la función interna `historialCategorias(movimientos, presupuestos, mes, settings, cuentas)` que agrupa Asignado y Gastado por categoría y mes hasta `mes` (incluye abonos a préstamo, FR2.2; gastos confirmados o no, FR2.1) y aplica la recursión con reinicio del saldo negativo.
- [x] Cambiar `balancesCategoria` para que `disponible` sea `Disponible(c, mes)` con reinicio (FR2). Misma firma y mismos campos `asignadoMes` y `gastadoMes`.
- [x] Cambiar `disponibleParaAsignar` (FR1): nueva firma `(movimientos, presupuestos, mes, settings, excluidas, cuentas = [])`. Solo ingresos confirmados (FR1.1), solo presupuestos de categorías incluidas (FR1.2), resta del sobregasto de meses anteriores de categorías incluidas (FR1.3, FR1.4, FR1.6). El resultado agrega `sobregastoAnterior` (total descontado de meses anteriores) e `ingresosSinConfirmarMes` (ingresos del mes no confirmados, solo para mostrar). `arrastrado` pasa a incluir el sobregasto descontado, así que se mantiene `disponible = arrastrado + ingresosMes - asignadoMes`.
- [x] Ajustar los comentarios de las funciones para que describan la regla nueva.

### Paso 3: Pruebas de la lógica de negocio (FR11, NFR1)

- [x] Crear `frontend/src/lib/finance.test.ts` con datos sintéticos (NFR5), sin nombres reales de cuentas ni comercios:
  - Regresión de diciembre (FR1): noviembre con ingreso confirmado Q39,818.27, asignado Q39,818.27 y sobregasto Q7,845.76 en categorías sin saldo a favor; diciembre con ingreso Q33,397.42 y asignado Q32,745.12. Diciembre da -Q7,193.46 y noviembre Q0.00.
  - FR1.1: un ingreso sin confirmar no suma y aparece en `ingresosSinConfirmarMes`.
  - FR1.2: el presupuesto de una categoría excluida no resta.
  - FR1.4: el sobregasto de noviembre se descuenta una sola vez en enero.
  - FR1.5: mes sin ingresos ni asignación tras un sobregasto da negativo.
  - FR2: los tres criterios (reinicio a Q0.00, arrastre de Q900.00 y gasto nuevo sin asignación).
  - FR3.2: la identidad se cumple al centavo en 200 escenarios aleatorios con semilla fija.
  - FR4: con los números de la regla, cubrir un sobregasto de Q300 sube el asignado y baja el disponible para asignar en Q300; una categoría con saldo a favor no cambia.
  - FR6: un gasto, presupuesto o ingreso de categoría excluida no cambia `disponibleParaAsignar` ni los totales de incluidas.
  - FR9: un gasto USD 100 con `tc_base` 7.80 vale Q780.00 con tasa global 7.90; sin `tc_base` usa la global.
  - FR10: un ajuste de conciliación positivo y uno negativo no cambian el disponible para asignar.
  - NFR4: 10,000 movimientos se calculan en menos de 200 ms.
- [x] Correr las pruebas y dejarlas en verde.

### Paso 4: Mes en hora de Guatemala (FR8)

- [x] Crear `frontend/src/lib/fechas.ts` con `mesActualGuatemala(ahora = new Date())`, que usa `Intl.DateTimeFormat` con zona `America/Guatemala`.
- [x] Usarlo en `Presupuesto.tsx` (`curMonth`) y en `Alertas.tsx` en lugar de `toISOString().slice(0, 7)`.
- [x] Crear `frontend/src/lib/fechas.test.ts` con los dos criterios de FR8 (30 de noviembre 20:00 da noviembre; 1 de diciembre 00:30 da diciembre) y un caso de cambio de año.

### Paso 5: Servidor MCP (FR6.3, FR7, FR9, FR10, NFR3)

- [x] Portar a `pb/pb_hooks/mcp_calculos.js` los mismos cambios de finance.ts: `montoEnBase`, `esExcluida` e `idsExcluidas`, `historialCategorias`, `balancesCategoria` con reinicio y `disponibleParaAsignar` con la nueva firma y campos. Sin `?.` ni `??`.
- [x] `mcp_tools_lectura.js`: usar `C.idsExcluidas`. En `resumen_mes` y `resumen_presupuesto`, pasar `d.cuentas` a `disponibleParaAsignar`, agregar `sobregasto_de_meses_anteriores`. En `resumen_presupuesto`, `incluir_excluidas` ya no cambia `disponible_para_asignar` ni los totales: las excluidas salen en una lista aparte `categorias_excluidas`. Actualizar la `nota`.
- [x] `mcp_tools_presupuesto.js`: `efecto` y `cubrir_sobregastos` usan `C.idsExcluidas` y pasan `d.cuentas`.
- [x] `mcp_util.js`: `mesActual()` usa la hora de Guatemala (FR8 en el MCP, para que coincida con la app).
- [x] `reconcile.pb.js`: al crear la categoría "Ajuste de conciliación", marcarla con `excluir_presupuesto = true` (solo para categorías nuevas; no se modifican datos existentes, NFR2).
- [x] Ampliar `scripts/mcp-paridad.mjs`: pasar `cuentas` a `disponibleParaAsignar`, incluir una categoría "Ajuste de conciliación" en el generador, comparar también `idsExcluidas`, y correrlo hasta que coincida.

### Paso 6: Pantallas (FR3, FR4, FR5, FR6)

- [x] `Presupuesto.tsx`:
  - `excluidasIds` siempre con `idsExcluidas(categorias)`; `catsGasto` nunca incluye excluidas, con el interruptor en cualquier posición (FR6).
  - Pasar `cuentas` a `disponibleParaAsignar`.
  - Texto de la tarjeta (FR5.1): "Del mes anterior X (incluye −Y de sobregasto de meses anteriores) + ingresos confirmados de Mes Z − asignado en Mes W". Si hay ingresos sin confirmar en el mes, una línea más: "Ingresos sin confirmar este mes: Q (no cuentan hasta confirmarlos)".
  - Aviso en filas en negativo (FR5.2): título y texto "Sobregasto: se descontará de Disponible para asignar del mes siguiente".
  - Con "Incluir ocultas" encendido, mostrar `ExcluidasResumen` debajo de la tabla (FR6.1); apagado, no se muestra (FR6.2).
  - "Cubrir sobregastos" sin cambio de fórmula; ahora solo cubre el sobregasto del mes visto (FR4.1).
- [x] Crear `frontend/src/components/ExcluidasResumen.tsx`: tabla de solo lectura con nombre, Asignado, Gastado y Disponible de las categorías excluidas de tipo gasto, más sus totales, con el título "Categorías excluidas (no cuentan en el presupuesto)". Con `data-testid` en la sección.
- [x] Vista móvil: mismo texto de tarjeta y `ExcluidasResumen` al encender "Incluir ocultas" en "Más acciones". `PresupuestoMovil.tsx` solo cambia si necesita el aviso de sobregasto en la fila.
- [x] `Dashboard.tsx` y `Alertas.tsx`: usar `idsExcluidas` y pasar `cuentas` a `disponibleParaAsignar`, para que coincidan con Presupuesto (FR6.3).

### Paso 7: Pruebas de pantallas

- [x] No se agregan pruebas de componentes React (estrategia Minimal; la lógica que deciden las cifras está en finance.ts y queda probada en el Paso 3). Se verifica que `npm --prefix frontend run build` pasa (TypeScript estricto) y la verificación manual del Paso 8.

### Paso 8: Construcción y verificación final

- [x] `npm --prefix frontend run build` sin errores.
- [x] `cd frontend && npx vitest run src/lib/finance.test.ts src/lib/fechas.test.ts` en verde.
- [x] `node scripts/mcp-paridad.mjs` sin diferencias.
- [x] Lista de verificación manual para la persona usuaria con sus datos reales (en code-summary.md): respaldo antes de desplegar, diciembre muestra Q652.30 menos su sobregasto real de noviembre, el interruptor no cambia las tarjetas, ingresos sin confirmar.

### Paso 9: Documentación y trazabilidad

- [x] Comentarios en el código con la regla nueva.
- [x] `code-summary.md` y `traceability.json` del registro.
- [x] README.md y CHANGELOG.md son archivos tuyos y no se tocan. En code-summary.md queda el texto sugerido para actualizar la sección "Sobregasto que se arrastra" del README, que hoy dice lo contrario.

## Trazabilidad de pasos

| Requisito | Pasos |
|---|---|
| FR1, FR1.1 a FR1.6 | 2, 3, 5 |
| FR2, FR2.1, FR2.2 | 2, 3, 5 |
| FR3, FR3.1, FR3.2 | 2, 3, 6 |
| FR4, FR4.1, FR4.2 | 3, 6 |
| FR5, FR5.1 a FR5.3 | 6 |
| FR6, FR6.1 a FR6.4 | 2, 3, 5, 6 |
| FR7 | 2, 5 |
| FR8 | 4, 5 |
| FR9 | 2, 3, 5 |
| FR10 | 2, 3, 5 |
| FR11 | 1, 3, 4, 8 |
| NFR1 | 3 |
| NFR2 | 5 (sin migraciones ni cambios de datos) |
| NFR3 | 5, 8 |
| NFR4 | 3 |
| NFR5 | 3 |

## Decisiones del plan

- No hay cambios de esquema ni migraciones. FR10 se resuelve en el cálculo (nombre de la categoría) y en el hook de conciliación solo para categorías nuevas.
- Los gastos sin categoría cuentan como una categoría más: si no tienen asignación, su monto se descuenta de "Disponible para asignar" el mes siguiente. Las Alertas ya avisan de movimientos sin categoría.
- El mes se calcula con la zona `America/Guatemala` y no con la hora del navegador, para que el resultado no dependa del equipo.
- Las filas de categorías excluidas son de solo lectura: asignarles dinero no tendría efecto en el presupuesto.

## Testing Contract

```json
{
  "version": 1,
  "methodology": "test-after",
  "source": "org",
  "ordering": "implement each applicable testable layer, then write and run that layer's tests.",
  "scope": "bugfix",
  "test_strategy": "minimal",
  "project_type": "brownfield",
  "applicable_notes": [
    {
      "layer": "org",
      "text": "We treat tests as a first-class deliverable in every Bolt. The specific\nmethodology (TDD, BDD, ATDD, or classic test-after) is affirmed at\npractices-discovery and recorded in `team.md` under this heading with explicit\n`Methodology` and `Ordering` fields; Code Generation resolves those fields\nindependently from coverage, tooling, and scope notes.\n\nWhen no posture has been affirmed, our default per scope is:\n- **Methodology**: test-after\n- **Ordering**: implement each applicable testable layer, then write and run\n  that layer's tests.\n- `mvp`, `enterprise`, `feature`, `infra` add an 80% line-coverage\n  floor and CI execution before merge.\n- `bugfix`, `security-patch` add a targeted regression for the specific\n  bug/vulnerability and require the existing suite to remain green.\n- `express` uses the Minimal strategy: requirement-driven unit tests (one per\n  requirement, with a happy-path floor per component); existing tests remain\n  green.\n- `poc`, `refactor`, `workshop`, `classic` add no extra new-test floor and require the\n  existing suite to remain green.\n\nThe active `Test Strategy` still applies in every scope and determines test\nvolume/types. Scope floors are additive; they never reduce or replace the\nselected strategy.\n\nBuild and Test verifies defined coverage floors and affirmed quality targets;\nthey may not be weakened to make a step pass.\n\nAffirm a stricter posture in `team.md` if the team commits to one."
    }
  ],
  "obligations": {
    "strategy": "minimal",
    "strategy_volume": [
      "One verifiable test per requirement at the narrowest effective level.",
      "At least one happy-path unit test per component.",
      "Unit tests are the default; a bugfix/security scope floor may require an integration or E2E regression when that is the narrowest level that reproduces the defect."
    ],
    "scope_floor": [
      "Include a targeted regression for the bug or vulnerability.",
      "Keep the existing test suite green."
    ],
    "combination_rule": "Apply every selected-strategy obligation and every scope-floor obligation; neither replaces the other, and a targeted scope regression may add the narrowest necessary test type beyond the strategy default."
  },
  "plan_profile": {
    "methodology": "test-after",
    "runner_step": "Verify the existing test runner/configuration and record the exact unit-scoped command.",
    "runner_ready_before_first_test": true,
    "testable_layers": [
      "Data model / database behavior",
      "Repository / data access",
      "Business logic",
      "API / endpoint",
      "Frontend behavior"
    ],
    "steps": [
      "Project structure and production configuration skeleton.",
      "Verify the existing test runner/configuration and record the exact unit-scoped command.",
      "Data model / database behavior - implement.",
      "Data model / database behavior - write and run its tests after implementation.",
      "Repository / data access - implement.",
      "Repository / data access - write and run its tests after implementation.",
      "Business logic - implement.",
      "Business logic - write and run its tests after implementation.",
      "API / endpoint - implement.",
      "API / endpoint - write and run its tests after implementation.",
      "Frontend behavior - implement.",
      "Frontend behavior - write and run its tests after implementation.",
      "Environment/build configuration.",
      "Documentation and traceability."
    ]
  },
  "input_sha256": "sha256:1a2acef8d1bf61e7b2941866d3aff9e24b4426a1a0fca2de857e95e676753b6a",
  "contract_sha256": "sha256:8f12f074fd574e7586cf3515ac7ab8995a5e02dbd3d9a466e5849fab3dd56743"
}
```
