## Review

**Verdict:** READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-12-03T01:12:27Z
**Iteration:** 1
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Major | aidlc/spaces/default/intents/261202-budget-carryover-fix/construction/code-generation/code-summary.md > Verificación manual con tus datos reales, punto 3 | La lista de verificación dice que diciembre debe dar Q652.30 menos el sobregasto real de noviembre. El código (frontend/src/lib/finance.ts, `historialCategorias` y `disponibleParaAsignar`, líneas 236-246 y 318-321) descuenta el sobregasto de todos los meses anteriores de todo el historial, no solo noviembre, y además deja de sumar todos los ingresos históricos sin confirmar. También, si la persona usuaria cubrió en el pasado un negativo asignando más en el mes siguiente (como hacía el modelo anterior, que arrastraba el negativo), ahora ese negativo se descuenta de Disponible para asignar y la asignación de cobertura queda como saldo a favor de la categoría: el dinero se cuenta dos veces contra Disponible para asignar. Con datos reales la cifra de diciembre puede ser mucho más baja que lo que la lista anuncia. | Antes de desplegar, correr una consulta de solo lectura que liste por mes el sobregasto por categoría de todo el historial, los ingresos sin confirmar y las categorías que pasaron de negativo a positivo por asignaciones de cobertura; corregir el punto 3 de la lista para decir que se descuenta el sobregasto de todos los meses anteriores. | New |
| R-02 | Major | frontend/src/pages/Presupuesto.tsx > líneas 94 y 148-156 (`catsGasto` y totales) | Los gastos sin categoría (clave vacía) y los gastos con una categoría que no es de tipo gasto o que ya no existe entran en `historialCategorias` como categorías incluidas, así que su sobregasto se descuenta de Disponible para asignar el mes siguiente (prueba "los gastos sin categoría cuentan como una categoría incluida" en finance.test.ts). Pero la tabla y los totales del encabezado solo recorren `catsGasto`, así que ese saldo no aparece en ninguna fila ni en "Disponible (acumulado)". La identidad FR3.2 solo se cumple en la prueba porque esta suma todas las claves de `balancesCategoria`, incluida la vacía; en pantalla la persona ve bajar Disponible para asignar sin una fila que lo explique (FR5.1, FR3.2). | Mostrar una fila "Sin categoría" (o equivalente) con el disponible de esa clave y de las categorías no listadas, o desglosar ese monto en el texto de la tarjeta; y revisar con los datos reales cuántos gastos históricos no tienen categoría antes de desplegar. | New |
| R-03 | Minor | frontend/src/pages/Dashboard.tsx > líneas 86-87 (`ymdLocal`) | El Resumen sigue tomando el mes de la hora del navegador, mientras Presupuesto y Alertas usan la hora de Guatemala. En un navegador fuera de UTC-6, cerca del cambio de mes, el Resumen muestra otro mes y otro Disponible para asignar, contra el criterio de FR6.3 de que coincidan. code-summary.md lo declara como desviación. | Usar `mesActualGuatemala()` también en Dashboard.tsx, o aceptar el riesgo de forma explícita. | New |
| R-04 | Minor | frontend/src/lib/finance.test.ts > describe "categorías excluidas (FR6, FR10)" | Las pruebas de FR6 y FR10 validan las funciones de cálculo, pero ninguna prueba ejercita el interruptor "Incluir ocultas" ni los totales del encabezado de Presupuesto.tsx (estrategia Minimal, paso 7). El criterio de FR11 de que la prueba de diciembre falle al revertir el cambio no se ejecutó contra el código anterior (code-summary.md, sección Pruebas). | Hacer la verificación manual del punto 4 de la lista antes de desplegar, o aceptar que el criterio de reversión queda sin evidencia ejecutada. | New |
| R-05 | Minor | code-summary.md > Desviaciones del plan, Reportes.tsx | Reportes.tsx no excluye por nombre la categoría "Ajuste de conciliación" ya existente y conserva su propio interruptor de ocultas, así que los ajustes históricos siguen apareciendo como ingreso o gasto en los reportes, a diferencia del presupuesto y el MCP. | Decidir si Reportes debe usar `idsExcluidas` en un cambio aparte. | New |

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| `cd frontend && npx vitest run src/lib/finance.test.ts src/lib/fechas.test.ts` | PASS: 2 archivos, 25 pruebas en verde (22 de finance, 3 de fechas), 505 ms | Cubren la regresión de diciembre (-Q7,193.46 y Q0.00 en noviembre), FR1.1 a FR1.5, FR2, FR4, FR6, FR9, FR10, la identidad FR3.2 en 200 escenarios aleatorios y NFR4. Las aserciones comprueban valores exactos en centavos, no son triviales. |
| `node scripts/mcp-paridad.mjs` | PASS: 400 escenarios aleatorios, 4400 comparaciones, mcp_calculos.js coincide con finance.ts | Paridad FR7 y NFR3 confirmada. Una búsqueda de `?.` y `??` en pb/pb_hooks no encontró usos de código (solo el comentario de mcp_calculos.js línea 9). |

### Summary

La regla YNAB está bien implementada y probada: reinicio por categoría, sobregasto descontado una sola vez desde el mes siguiente, solo ingresos confirmados, excluidas fuera de las cifras, tc_base por movimiento y paridad con el MCP; no hay escrituras de datos salvo la marca en categorías nuevas de conciliación. Los riesgos a sopesar antes de aprobar y desplegar son de datos reales: el descuento abarca todo el historial (incluidas coberturas pasadas y gastos sin categoría que no se ven en la tabla), y la lista de verificación subestima el cambio en diciembre.
