# Trazabilidad final

Generada con `aidlc engine sensor-traceability --stage build-and-test` sobre `aidlc/spaces/default/intents/261202-budget-carryover-fix/construction/code-generation/traceability.json`. Trabajo sin Units: todo lo construye la etapa Code Generation.

**Veredicto: PASS.** No hay requisitos sin cubrir ni requisitos traspasados a otra Unit.

| ID | Cubierto | Archivo |
|---|---|---|
| FR1.1 | Sí | frontend/src/lib/finance.ts |
| FR1.2 | Sí | frontend/src/lib/finance.ts |
| FR1.3 | Sí | frontend/src/lib/finance.ts |
| FR1.4 | Sí | frontend/src/lib/finance.test.ts |
| FR1.5 | Sí | frontend/src/pages/Presupuesto.tsx |
| FR1.6 | Sí | frontend/src/lib/finance.ts |
| FR2.1 | Sí | frontend/src/lib/finance.ts |
| FR2.2 | Sí | frontend/src/lib/finance.ts |
| FR3.1 | Sí | frontend/src/pages/Presupuesto.tsx |
| FR3.2 | Sí | frontend/src/lib/finance.test.ts |
| FR4.1 | Sí | frontend/src/pages/Presupuesto.tsx |
| FR4.2 | Sí | frontend/src/lib/finance.test.ts |
| FR5.1 | Sí | frontend/src/pages/Presupuesto.tsx |
| FR5.2 | Sí | frontend/src/components/PresupuestoMovil.tsx |
| FR5.3 | Sí | frontend/src/pages/Presupuesto.tsx |
| FR6.1 | Sí | frontend/src/components/ExcluidasResumen.tsx |
| FR6.2 | Sí | frontend/src/pages/Presupuesto.tsx |
| FR6.3 | Sí | pb/pb_hooks/mcp_tools_lectura.js |
| FR6.4 | Sí | frontend/src/lib/finance.ts |
| FR7 | Sí | pb/pb_hooks/mcp_calculos.js |
| FR8 | Sí | frontend/src/lib/fechas.ts |
| FR9 | Sí | frontend/src/lib/finance.ts |
| FR10 | Sí | pb/pb_hooks/reconcile.pb.js |
| FR11 | Sí | frontend/src/lib/finance.test.ts |
| NFR1 | Sí | frontend/src/lib/finance.test.ts |
| NFR2 | N/A | Sin migraciones ni escrituras de datos: no hay archivo que lo implemente |
| NFR3 | Sí | scripts/mcp-paridad.mjs |
| NFR4 | Sí | frontend/src/lib/finance.test.ts |
| NFR5 | Sí | frontend/src/lib/finance.test.ts |

## Elementos sin cubrir

Ninguno.

## Observaciones

- FR5, FR6.1, FR6.2 y FR3.1 están implementados en pantallas que no tienen pruebas automáticas; su evidencia es la compilación y la verificación manual.
- El criterio de FR11 de que la prueba de diciembre falle al revertir el cambio no se ejecutó contra el código anterior. El valor anterior (Q652.30) es el que la persona usuaria vio en producción, distinto del -Q7,193.46 que exige la prueba.
