# Resumen del código: ajuste del cálculo de disponible, presupuestado y acumulado

Construido desde el plan aprobado `code-generation-plan.md` y los requisitos `aidlc/spaces/default/intents/261202-budget-carryover-fix/inception/requirements-analysis/requirements.md`.

## Archivos creados

- `frontend/vitest.config.ts`: Vitest en entorno node, solo `src/**/*.test.ts`, sin el plugin PWA.
- `frontend/src/lib/fechas.ts`: `mesActualGuatemala(ahora)` con `Intl` y zona `America/Guatemala` (FR8).
- `frontend/src/lib/fechas.test.ts`: 3 pruebas de FR8.
- `frontend/src/lib/finance.test.ts`: 22 pruebas de FR1 a FR4, FR6, FR9, FR10, FR3.2 y NFR4, con datos sintéticos.
- `frontend/src/components/ExcluidasResumen.tsx`: sección de solo lectura de categorías excluidas con sus totales (FR6.1), `data-testid="presupuesto-excluidas"`.

## Archivos modificados

- `frontend/package.json` y `frontend/package-lock.json`: devDependency `vitest` ^2.1.9 y script `test`.
- `frontend/src/lib/finance.ts`:
  - `montoEnBase` con `tc_base` del movimiento (FR9), usado en el presupuesto y los reportes.
  - `esExcluida` e `idsExcluidas`, que incluyen "Ajuste de conciliación" (FR6, FR10).
  - `historialCategorias`: saldo por categoría con reinicio del negativo al cerrar el mes (FR2).
  - `disponibleParaAsignar(movimientos, presupuestos, mes, settings, excluidas, cuentas)`: solo ingresos confirmados, solo presupuestos de incluidas y resta del sobregasto de meses anteriores (FR1). Devuelve `sobregastoAnterior` e `ingresosSinConfirmarMes`.
- `frontend/src/pages/Presupuesto.tsx`:
  - Excluidas siempre fuera de las cifras.
  - Texto de la tarjeta con el sobregasto descontado y los ingresos sin confirmar (FR5.1).
  - Aviso en filas en negativo (FR5.2).
  - `ExcluidasResumen` cuando "Incluir ocultas" está encendido (FR6).
  - Mes en hora de Guatemala (FR8).
- `frontend/src/components/PresupuestoMovil.tsx`: aviso de sobregasto en la fila.
- `frontend/src/pages/Dashboard.tsx` y `frontend/src/components/Alertas.tsx`: `idsExcluidas` y nueva firma (FR6.3). Alertas usa el mes de Guatemala.
- `pb/pb_hooks/mcp_calculos.js`: mismo cálculo que finance.ts (FR7).
- `pb/pb_hooks/mcp_tools_lectura.js`:
  - `idsExcluidas`, `sobregasto_de_meses_anteriores` y nueva firma.
  - Las excluidas van en `categorias_excluidas`, separadas de los totales.
- `pb/pb_hooks/mcp_tools_presupuesto.js`: `idsExcluidas` y nueva firma en `efecto` y `cubrir_sobregastos`.
- `pb/pb_hooks/mcp_util.js`: `mesActual()` en UTC-6 fijo (Guatemala no tiene horario de verano).
- `pb/pb_hooks/reconcile.pb.js`: la categoría "Ajuste de conciliación" nueva se crea con `excluir_presupuesto = true`. Las existentes no se tocan.
- `scripts/mcp-paridad.mjs`: nueva firma, categoría de ajuste en el generador y comparación de `idsExcluidas`.

## Decisiones de implementación

- `montoEnBase` (con signo) y `magnitudEnBase` (valor absoluto) comparten un ayudante. Así los gastos se redondean sobre el valor absoluto, igual que antes, y no cambia ningún centavo con la tasa global.
- Una categoría sin actividad en el mes visto conserva su saldo positivo. Si su saldo anterior era negativo, aparece en Q0.00, porque ese negativo ya se reinició.
- El MCP calcula el mes con UTC-6 fijo en lugar de `Intl`, porque el soporte de zonas horarias en el JavaScript de PocketBase no es confiable. Ya no depende de `MCP_TZ_OFFSET_HOURS` para el mes.
- Sin migraciones ni escrituras de datos (NFR2).

## Pruebas

| Comando | Resultado |
|---|---|
| `cd frontend && npx vitest run src/lib/finance.test.ts src/lib/fechas.test.ts` | 25 pruebas en verde (22 de finance y 3 de fechas) |
| `node scripts/mcp-paridad.mjs` | 400 escenarios, 4400 comparaciones, sin diferencias |
| `npm --prefix frontend run build` | `tsc -b` y `vite build` sin errores |

La regresión dirigida es el escenario de diciembre: espera -Q7,193.46. Con el código anterior el mismo escenario daba Q652.30. No se ejecutó contra el código anterior porque no se revierte el árbol de trabajo.

## Pruebas escritas pero no ejecutadas

Ninguna. No hay pruebas de componentes React (paso 7 del plan). El repositorio no tiene CI de pruebas: el flujo de Fly.io solo despliega.

## Desviaciones del plan

- Ninguna en el alcance. `Dashboard.tsx` sigue tomando el mes de la hora del navegador (`ymdLocal`), como estaba, porque FR8 solo nombra Presupuesto y Alertas.
- Sin cambio: `Reportes.tsx` conserva su propio interruptor de ocultas y no excluye por nombre los ajustes de conciliación. Está fuera del plan.
- npm no ejecutó los scripts de instalación de esbuild y fsevents (`allowScripts`). El build y la paridad funcionan igual.

## Verificación manual con tus datos reales (antes y después de desplegar)

1. Haz un respaldo desde Ajustes antes de desplegar.
2. Revisa qué ingresos no están marcados Confirmado, mes por mes: dejarán de sumar a "Disponible para asignar". La tarjeta muestra los del mes visto como "Ingresos sin confirmar".
3. En diciembre, "Disponible para asignar" debe ser Q652.30 menos el sobregasto real de noviembre. Ese sobregasto es la suma de las categorías de noviembre que cerraron en negativo, y puede ser mayor que Q7,845.76 si alguna cerró con saldo a favor. Si cambias un ingreso a sin confirmar, también baja.
4. Activa y desactiva "Incluir ocultas": las tarjetas no cambian y "Por cobrar" aparece solo en la sección aparte.
5. El Resumen y las Alertas muestran el mismo "Disponible para asignar" que Presupuesto.

## Texto sugerido para el README (archivo tuyo, no se modificó)

Sección "Sobregasto que se arrastra":

> Como en YNAB, si una categoría termina el mes en negativo, ese negativo no pasa a la categoría el mes siguiente: la categoría vuelve a Q0.00 y el monto sobregastado se descuenta de "Disponible para asignar" del mes siguiente. Así no se puede volver a usar dinero que ya se gastó. Para evitarlo, cubre el sobregasto dentro del mismo mes con "Cubrir sobregastos". Solo cuentan los ingresos confirmados. Las categorías excluidas y los ajustes de conciliación no afectan el presupuesto; "Incluir ocultas" solo las muestra en una sección aparte.
