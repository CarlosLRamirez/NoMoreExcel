# Requisitos: ajuste del cálculo de disponible, presupuestado y acumulado

Fuentes: pedido original de la persona usuaria, sus respuestas en `requirements-analysis-questions.md` (Q1 a Q11) y la base de conocimiento del código: `business-overview.md`, `architecture.md` (sección "Cálculo del presupuesto") y `code-structure.md`.

## Análisis de la intención

La persona usuaria lleva su presupuesto por sobres al estilo YNAB con datos reales (único usuario, PocketBase en Fly.io). Quiere que:

- "Disponible para asignar" refleje el dinero que de verdad puede asignar, sin contar lo que ya gastó de más el mes anterior.
- Un gasto extraordinario que le van a reponer pueda omitirse del presupuesto sin que el interruptor "Incluir ocultas" distorsione las cifras.
- El presupuesto sea una herramienta confiable: lo gastado de más en un mes no se vuelve a usar en el siguiente.

Hoy (`architecture.md`): "Disponible para asignar" suma ingresos y resta lo presupuestado, y nunca resta el sobregasto. En diciembre muestra Q652.30 aunque noviembre cerró con Q7,845.76 de saldo negativo acumulado. El interruptor "Incluir ocultas" cambia por dos vías distintas (ingresos de categorías excluidas y filas de la tabla), y "Disponible para asignar" resta siempre los presupuestos de las categorías excluidas.

## Definiciones

- **Mes visto (m)**: el mes que se muestra en la pantalla de Presupuesto.
- **Categoría incluida**: categoría de tipo gasto sin la marca "Excluir del presupuesto y reportes".
- **Asignado(c, k)**: monto presupuestado a la categoría c en el mes k.
- **Gastado(c, k)**: gasto de la categoría c en el mes k, incluidos los abonos a préstamo con categoría de pago, como hoy.
- **Disponible(c, k)** = máximo(0, Disponible(c, k-1)) + Asignado(c, k) - Gastado(c, k).
- **Sobregasto(c, k)** = máximo(0, -Disponible(c, k)).
- **Ingreso elegible**: movimiento de tipo ingreso, no eliminado, marcado Confirmado, cuya categoría (si tiene) no está excluida. Su mes efectivo es el de su fecha, o el siguiente si tiene "ingreso_proximo_mes", como hoy.

## Requisitos funcionales

### FR1. Disponible para asignar

El sistema calculará "Disponible para asignar" del mes m como: suma de ingresos elegibles con mes efectivo hasta m, menos la suma de Asignado de categorías incluidas hasta m, menos la suma de Sobregasto de todas las categorías incluidas en los meses anteriores a m.

- **FR1.1** Solo cuentan ingresos elegibles (Confirmado, categoría no excluida). Un ingreso sin confirmar no suma (respuesta Q6).
- **FR1.2** Solo cuentan los presupuestos de categorías incluidas. Los de categorías excluidas nunca restan.
- **FR1.3** El sobregasto de un mes se descuenta a partir del mes siguiente. El sobregasto del propio mes visto no reduce "Disponible para asignar" de ese mes (respuestas Q1 = A y Q2 = A).
- **FR1.4** El sobregasto de un mes se descuenta una sola vez y permanece descontado en los meses posteriores, igual que un ingreso o una asignación acumulados.
- **FR1.5** El valor puede ser negativo. Un valor negativo se muestra en rojo con la indicación de que se está asignando más de lo disponible.
- **FR1.6** Todo sobregasto se trata igual, sin importar el tipo de cuenta (efectivo, débito o tarjeta de crédito). La separación de la deuda de tarjeta queda fuera de este ajuste (respuestas Q3 y Q11).

Criterios de aceptación:

- Given noviembre con ingreso confirmado Q39,818.27, asignado Q39,818.27 y categorías sobregastadas por un total de Q7,845.76 sin otras categorías con saldo a favor, y diciembre con ingreso confirmado Q33,397.42 y asignado Q32,745.12, When se ve diciembre, Then "Disponible para asignar" es -Q7,193.46.
- Given el mismo escenario, When se ve noviembre, Then "Disponible para asignar" es Q0.00 (el sobregasto de noviembre no lo reduce).
- Given una categoría con sobregasto en noviembre y enero consultado, When se ve enero, Then el sobregasto de noviembre sigue descontado una sola vez.
- Given un ingreso sin la marca Confirmado en diciembre, When se ve diciembre, Then ese ingreso no suma a "Disponible para asignar".
- Given un mes sin ingresos ni asignaciones y un sobregasto en el mes anterior, When se ve ese mes, Then el valor es negativo por el monto del sobregasto.

### FR2. Disponible por categoría (acumulado con reinicio)

El sistema calculará el disponible de cada categoría incluida con la fórmula Disponible(c, m) definida arriba: el saldo positivo se arrastra al mes siguiente y el saldo negativo se reinicia a Q0.00 (su monto pasa a FR1).

- **FR2.1** El gasto cuenta esté o no confirmado, como hoy.
- **FR2.2** Los abonos a préstamo con categoría de pago cuentan como gasto de esa categoría, como hoy.

Criterios de aceptación:

- Given una categoría con asignado Q1,000 y gastado Q1,300 en noviembre y asignado Q0 en diciembre sin gasto, When se ve diciembre, Then su Disponible es Q0.00.
- Given una categoría con asignado Q1,000 y gastado Q600 en noviembre y asignado Q500 en diciembre sin gasto, When se ve diciembre, Then su Disponible es Q900.00.
- Given una categoría con sobregasto en noviembre y un gasto en diciembre sin asignación, When se ve diciembre, Then su Disponible es negativo solo por el gasto de diciembre.

### FR3. Totales de la pantalla de Presupuesto

"Presupuestado", "Gastado" y "Disponible (acumulado)" del encabezado y de cada grupo sumarán solo categorías incluidas. "Disponible (acumulado)" del encabezado es la suma de Disponible(c, m) de las categorías incluidas.

- **FR3.1** Un sobregasto de una categoría no se compensa visualmente con el saldo a favor de otra dentro de la fila de la categoría (cada fila muestra su propio valor).
- **FR3.2** La identidad siguiente se cumplirá siempre para las categorías incluidas: "Disponible para asignar" + suma de Disponible(c, m) = suma de ingresos elegibles acumulados hasta m - suma de Gastado acumulado hasta m.

Criterios de aceptación:

- Given cualquier conjunto de datos de prueba con sobregastos en meses anteriores y saldos positivos, When se calcula el mes m, Then la identidad de FR3.2 se cumple al centavo.
- Given categorías excluidas con presupuestos, gastos e ingresos, When se calcula el encabezado, Then ninguna de sus cifras aparece en los totales.

### FR4. Cubrir sobregastos

"Cubrir sobregastos" asignará, en el mes visto, el monto necesario para llevar a Q0.00 las categorías incluidas que estén en negativo en ese mes.

- **FR4.1** Como el saldo negativo de meses anteriores se reinicia, solo cubre el sobregasto del mes visto.
- **FR4.2** El monto cubierto reduce "Disponible para asignar" del mes visto, y esa categoría deja de producir sobregasto al cerrar el mes.

Criterios de aceptación:

- Given una categoría con sobregasto de Q300 en el mes visto, When se usa "Cubrir sobregastos", Then su asignado sube Q300, su Disponible queda en Q0.00 y "Disponible para asignar" baja Q300.
- Given una categoría con un saldo positivo, When se usa "Cubrir sobregastos", Then no cambia.

### FR5. Mensajes y avisos del presupuesto

- **FR5.1** El texto bajo "Disponible para asignar" mostrará sus componentes: ingresos acumulados, asignado acumulado y sobregasto descontado de meses anteriores.
- **FR5.2** En el mes visto, las categorías en negativo se marcan en rojo y se avisa que su sobregasto se descontará de "Disponible para asignar" del mes siguiente.
- **FR5.3** Los textos de la pantalla se mantienen en español.

Criterios de aceptación:

- Given diciembre del escenario de FR1, When se ve la tarjeta, Then el texto muestra el sobregasto de noviembre descontado.
- Given una categoría en negativo en el mes actual, When se ve la fila, Then aparece en rojo con el aviso del descuento del mes siguiente.

### FR6. Categorías excluidas y el interruptor "Incluir ocultas"

Una categoría con la marca "Excluir del presupuesto y reportes" nunca afecta "Disponible para asignar", "Presupuestado", "Gastado" ni "Disponible", con el interruptor en cualquier posición (respuestas Q4 y Q10 = A).

- **FR6.1** El interruptor solo muestra u oculta una sección aparte, debajo de la tabla principal, con las filas de categorías excluidas y sus propios totales informativos (Asignado, Gastado, Disponible).
- **FR6.2** Con el interruptor apagado, la sección aparte no se muestra.
- **FR6.3** El comportamiento es el mismo en la vista de escritorio, la vista móvil, el Resumen, las Alertas y el servidor MCP (`resumen_presupuesto`, `resumen_mes` y la vista previa de asignar).
- **FR6.4** Quien marca una categoría como excluida mantiene su capacidad de omitir gastos extraordinarios, como hoy.

Criterios de aceptación:

- Given noviembre con la categoría "Por cobrar" excluida y gastos en ella, When se activa y se desactiva "Incluir ocultas", Then "Disponible para asignar", "Presupuestado", "Gastado" y "Disponible" de las tarjetas principales no cambian.
- Given el interruptor encendido, When se ve la pantalla, Then "Por cobrar" aparece solo en la sección aparte con sus totales.
- Given el mismo mes, When se ve el Resumen y las Alertas, Then "Disponible para asignar" coincide con el de Presupuesto.

### FR7. Una sola regla de cálculo

Los cálculos de FR1 a FR3 y FR6 se implementarán en un único conjunto de funciones de `frontend/src/lib/finance.ts`, usado por Presupuesto (escritorio y móvil), Resumen y Alertas. La copia del servidor MCP (`pb/pb_hooks/mcp_calculos.js`) producirá los mismos resultados.

Criterios de aceptación:

- Given los mismos datos de prueba, When corre `scripts/mcp-paridad.mjs`, Then las dos copias coinciden en "Disponible para asignar" y en el disponible por categoría.

### FR8. Mes actual en hora de Guatemala

El mes "actual" y el mes inicial de las pantallas Presupuesto y Alertas se calcularán con la zona horaria de Guatemala (UTC-6), no con UTC (respuesta Q8 = C).

Criterios de aceptación:

- Given el 30 de noviembre a las 20:00 hora de Guatemala (1 de diciembre 02:00 UTC), When se abre Presupuesto, Then el mes actual es noviembre.
- Given el 1 de diciembre a las 00:30 hora de Guatemala, When se abre Presupuesto, Then el mes actual es diciembre.

### FR9. Conversión de USD con el tipo de cambio del movimiento

Los gastos, ingresos y abonos a préstamo en USD se convertirán a GTQ con el tipo de cambio guardado en el movimiento (`tc_base`) en todo el presupuesto, el disponible por categoría y los reportes que hoy usan la tasa global. Si un movimiento no tiene `tc_base`, se usa la tasa global vigente (respuesta Q8 = C).

Criterios de aceptación:

- Given un gasto de USD 100 registrado con `tc_base` 7.80, When la tasa global cambia a 7.90, Then el gasto sigue valiendo Q780.00 en el presupuesto.
- Given un movimiento en USD sin `tc_base`, When se calcula el presupuesto, Then se usa la tasa global vigente.

### FR10. Ajustes de conciliación

Un "Ajuste de conciliación" no cambiará "Disponible para asignar" ni el disponible de ninguna categoría incluida (respuesta Q8 = C). El mecanismo (excluir la categoría de ajuste o ignorar esos movimientos en el cálculo) se decide al planear el código.

Criterios de aceptación:

- Given un ajuste de conciliación positivo de Q100 en el mes visto, When se calcula "Disponible para asignar", Then no cambia.
- Given un ajuste de conciliación negativo, When se ve la tabla, Then no aparece en "Sin grupo" ni en ninguna categoría incluida.

### FR11. Pruebas automáticas y verificación

Se agregarán pruebas automáticas a `finance.ts` que cubran FR1 a FR4, FR6, FR8, FR9 y FR10, incluidos los escenarios de noviembre y diciembre de la persona usuaria con cifras equivalentes. Se correrá `scripts/mcp-paridad.mjs` (respuesta Q9 = A).

Criterios de aceptación:

- Given el repositorio, When se corre el comando de pruebas del frontend, Then todas pasan y cubren al menos un caso feliz y dos casos de borde por regla.
- Given la regresión de FR1, When se revierte el cambio en `finance.ts`, Then la prueba del escenario de diciembre falla.

## Requisitos no funcionales

- **NFR1. Corrección al centavo.** Todos los montos siguen en enteros de centavos. La identidad de FR3.2 se cumple sin diferencia de redondeo en las pruebas.
- **NFR2. Datos guardados intactos.** Ningún presupuesto, movimiento ni categoría existente se modifica ni se migra por este cambio. Solo cambian las cifras calculadas en pantalla. Volver a la versión anterior restaura las cifras anteriores sin pérdida de datos.
- **NFR3. Paridad.** Los resultados de `finance.ts` y de `mcp_calculos.js` coinciden en los casos de prueba compartidos (`scripts/mcp-paridad.mjs` termina sin diferencias).
- **NFR4. Rendimiento.** Calcular un mes con 10,000 movimientos toma menos de 200 ms en las pruebas (supuesto, ver abajo). El cálculo sigue en una sola pasada por los movimientos.
- **NFR5. Seguridad y datos personales.** Ningún dato financiero real se guarda en el repositorio. Los casos de prueba usan datos sintéticos con las mismas cifras de ejemplo, sin nombres de comercios ni cuentas.

## Restricciones

- Mantener PocketBase, React y TypeScript, y el despliegue en Fly.io. El cálculo sigue en el cliente.
- El JS de PocketBase no usa `?.` ni `??` y sus handlers son autocontenidos (`code-structure.md`).
- Dinero en centavos enteros, moneda base GTQ.
- Se respeta el plan de corrección de errores: sin pantallas nuevas fuera de la sección aparte de excluidas (FR6.1).

## Supuestos

- Q4: la capacidad de omitir gastos extraordinarios se conserva con la marca "Excluir del presupuesto y reportes" ya existente.
- Q5: un reembolso se registra como hoy y no recibe trato especial.
- Q6: los gastos cuentan estén o no confirmados.
- Q8: `tc_base` guarda el tipo de cambio a GTQ por unidad de USD al momento del movimiento (se confirma al leer el código).
- NFR4: 10,000 movimientos y 200 ms son una estimación del volumen de un hogar a varios años, no un dato medido.
- El sobregasto exacto de noviembre es la suma de los saldos negativos por categoría, que puede ser mayor que el saldo neto de Q7,845.76 si alguna categoría de noviembre quedó con saldo a favor. El ejemplo de FR1 supone que no hay categorías con saldo a favor.

## Fuera de alcance

- Edad del dinero (respuesta Q7).
- Funciones de reembolso o conciliación de "Por cobrar" (respuesta Q5).
- Deuda de tarjeta de crédito como categoría o saldo aparte (respuestas Q3 y Q11).
- Cambios de esquema de PocketBase o migración de datos.
- Ingresos esperados todavía no recibidos, como el aguinaldo: se registran cuando lleguen.

## Preguntas abiertas para el plan de código

- Con los datos reales, el sobregasto de noviembre puede ser mayor que Q7,845.76 y "Disponible para asignar" de diciembre quedará en 652.30 menos ese sobregasto. Además, si algún ingreso histórico no está marcado Confirmado, dejará de sumar (FR1.1). Antes de desplegar conviene listar esos ingresos por mes con una consulta de solo lectura.
- FR10: si hay "Ajustes de conciliación" históricos, decidir si se resuelve solo en el cálculo, sin tocar datos.
- Herramienta de pruebas del frontend (por ejemplo Vitest): se elige y se instala en el plan de código.
- Despliegue: el flujo de Fly.io despliega al hacer merge. Conviene respaldar los datos (función de respaldo de la app) antes del primer despliegue.
