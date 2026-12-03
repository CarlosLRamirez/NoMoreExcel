# Code Quality Assessment

## Calificación rápida

| Aspecto | Nota | Evidencia |
|---|---|---|
| Nombres | good | Funciones y campos autoexplicativos en español (`disponibleParaAsignar`, `balancesCategoria`). |
| Tamaño de función | fair | `Presupuesto()` y `Movimientos.tsx` (1013 líneas) concentran mucha lógica de UI; `finance.ts` es claro. |
| Manejo de errores | fair | Hooks validan con `BadRequestError`; el cliente usa `alert`/`confirm` y atrapa poco. |
| Pruebas | poor | Sin pruebas automatizadas; solo scripts manuales. |
| Duplicación | poor | `finance.ts` copiado a `mcp_calculos.js`; `excluidasIds` calculado de forma independiente en cuatro lugares. |
| Código muerto | good | `noUnusedLocals/Parameters` activos. |

## Pruebas, lint y CI

- Sin directorio de pruebas ni framework; sin configuración de cobertura.
- Sin ESLint ni Prettier (hay un `eslint-disable-next-line` en `Presupuesto.tsx` sin ESLint instalado).
- `fly-deploy.yml` despliega en cada push a `main` sin compilar ni probar antes; el build ocurre dentro de `flyctl deploy --local-only`.
- `scripts/mcp-paridad.mjs` compara `finance.ts` y `mcp_calculos.js` con casos aleatorios (semilla fija), pero solo se corre a mano y solo prueba paridad, no corrección.
- Documentación: README y CHANGELOG extensos y actualizados; comentarios útiles en hooks.

## Hallazgos del cálculo de presupuesto (foco del intent)

1. **El sobregasto no reduce "Disponible para asignar" (finance.ts:144-196).** La función solo suma ingresos y presupuestos. Con noviembre sobregastado en Q7,845.76, el disponible por categoría queda en negativo y se arrastra a diciembre en esa categoría (`balancesCategoria`), pero el global de diciembre no cambia. El README lo documenta como diseño ("sobregastar no es lo mismo que sobreasignar"); difiere del YNAB de efectivo, que resta el negativo.
2. **Cubrir manualmente**: `cubrirSobregastos` (Presupuesto.tsx:119) solo sube la asignación del mes visible; si no se pulsa, nada baja el global. En MCP, `cubrir_sobregastos` omite categorías excluidas.
3. **Totales netean positivos y negativos**: "Disponible (acumulado)" (`totalDisp`) y los totales por grupo suman saldos con signo; un grupo con una categoría en -Q7,845.76 y otras positivas oculta el sobregasto.
4. **Toggle "Incluir ocultas" cambia cifras por dos vías distintas** (Presupuesto.tsx:83-93, 142-148): quita o agrega ingresos de categorías excluidas al disponible para asignar, y quita o agrega filas (y sus presupuestos, gastos y saldos) a los totales. Los presupuestos de categorías excluidas **siempre** restan del disponible para asignar. El texto de la tarjeta (`disp.asignadoMes`) y `totalBudget` pueden diferir.
5. **Resumen y Alertas ignoran el toggle**: Dashboard.tsx:91 y Alertas.tsx:30 siempre excluyen; con el toggle activo, Presupuesto muestra otro "Disponible para asignar".
6. **Gasto de categorías excluidas nunca resta del disponible para asignar**, aunque su saldo acumulado (`balancesCategoria`) sí se calcula si la fila está visible. Para "Por cobrar", el gasto reembolsable no reduce el disponible; el reembolso, si se registra como ingreso en categoría no excluida, lo aumenta.
7. **Ajuste de conciliación no excluido** (reconcile.pb.js): una diferencia positiva suma al disponible para asignar; una negativa genera gasto sin grupo.
8. **Conversión USD a tasa global** en presupuesto y reportes (`convertCents`), no `tc_base`; cambiar `settings.tipo_cambio_usd` reescribe meses pasados. Una cuenta USD no tiene tasa por mes.
9. **Mes en UTC** en `Presupuesto.tsx:23` y `Alertas.tsx`: en Guatemala (UTC-6), tras las 18:00 del último día del mes la pantalla ya muestra el mes siguiente; el Dashboard usa fecha local. Puede mostrar el "disponible" de un mes distinto del esperado alrededor del cambio de mes.
10. **`ingreso_proximo_mes`** mueve un ingreso al mes siguiente solo para `disponibleParaAsignar`; no afecta reportes de ingreso por mes (`ingresoVsGastoPorMes` usa la fecha real).
11. **`conciliado` (confirmado) no participa** en presupuesto ni en disponible: gastos sin confirmar cuentan igual.
12. **Edad del dinero**: no existe.

## Deuda técnica adicional

- Todos los datos se descargan completos (`getFullList`) en cada página; sin paginación ni agregados en servidor.
- `budget/set` no valida que la categoría sea de gasto ni esté activa; `useAssignSpent` envía N peticiones en paralelo sin transacción (fallo parcial posible).
- `README.md` afirma que las categorías excluidas "no entran en sumas de presupuesto ... ni en Disponible para asignar"; el código solo cumple eso para ingresos, no para presupuestos asignados.
- La acción de despliegue usa `@master` sin versión fija.
