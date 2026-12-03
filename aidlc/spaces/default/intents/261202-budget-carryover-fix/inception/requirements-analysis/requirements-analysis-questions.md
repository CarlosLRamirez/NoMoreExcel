# Preguntas de Requisitos: ajuste del cálculo de disponible, presupuestado y acumulado

Contexto: hoy "Disponible para asignar" suma ingresos y resta lo presupuestado de todos los meses, pero nunca resta el gasto de más (ver `architecture.md`, sección "Cálculo del presupuesto"). Con tus números reales: ingreso de diciembre Q33,397.42, presupuestado Q32,745.12 y sobregasto arrastrado de noviembre Q7,845.76. Hoy muestra Q652.30. Con la regla estilo YNAB mostraría Q33,397.42 - Q32,745.12 - Q7,845.76 = -Q7,193.46 (estás asignando más de lo que realmente tienes).

Responde con la letra de tu opción en cada `[Answer]:`.

## Q1. [Producto] ¿Cómo debe afectar un sobregasto al mes siguiente?

Hoy el sobregasto de noviembre solo deja la categoría en rojo en diciembre. Tu intención es que lo gastado de más un mes no lo puedas usar el siguiente.

A. Estilo YNAB: al cerrar el mes, la categoría sobregastada vuelve a Q0.00 y el monto sobregastado se descuenta de "Disponible para asignar" del mes siguiente (por eso diciembre mostraría -Q7,193.46).
B. La categoría conserva su saldo negativo en los meses siguientes y además se descuenta de "Disponible para asignar" mientras siga en rojo. Al cubrirla con "Cubrir sobregastos" deja de descontarse.
C. Dejarlo como está (solo la categoría arrastra el negativo) y agregar un aviso visible de que hay sobregasto sin cubrir.
X. Other (please specify)

[Answer]: A

## Q2. [Producto] ¿Cuándo se descuenta el sobregasto del mes actual?

A. Solo cuando el mes termina (en el mes actual la categoría se ve en rojo con una advertencia, y el descuento aparece en "Disponible para asignar" del mes siguiente). Es lo que hace YNAB.
B. De inmediato: en cuanto una categoría del mes actual queda en rojo, "Disponible para asignar" del mismo mes baja.
X. Other (please specify)

[Answer]: A

## Q3. [Producto] ¿Usas tarjeta de crédito para gastos presupuestados?

La app tiene cuentas de tipo `tarjeta_credito`. En YNAB, un sobregasto pagado con tarjeta se vuelve deuda y no se descuenta de "Disponible para asignar" como uno pagado con efectivo.

A. No, casi todo sale de cuentas de banco o efectivo; tratar todo sobregasto igual.
B. Sí, y quiero que un sobregasto pagado con tarjeta se trate distinto (como deuda), no se descuente igual.
C. Sí, pero por ahora tratar todo sobregasto igual; la deuda de tarjeta se vería en otro intent.
X. Other (please specify)

[Answer]: B

## Q4. [Producto] ¿Qué debe hacer el interruptor "Incluir ocultas"?

Hoy el interruptor hace dos cosas a la vez: agrega las filas de categorías excluidas y también cambia los ingresos que cuentan en "Disponible para asignar". Por eso los números cambian de formas que no se entienden (en tus capturas, Q0.00 pasa a Q31,617.50 en noviembre).

A. Que las tarjetas principales (Disponible para asignar, Presupuestado, Gastado, Disponible) nunca cambien con el interruptor. Las categorías excluidas se muestran en una sección aparte, solo informativa, con sus propios totales (por ejemplo "Por cobrar").
B. Quitar el interruptor y mostrar siempre la sección aparte de excluidas.
C. Dejar el interruptor pero que solo muestre u oculte filas, sin cambiar ninguna cifra de las tarjetas principales.
X. Other (please specify)

[Answer]:Realmente lo que quiero es tener la capacidad de "omitir" o "ocultar" gastos realmente extraordinarios que nada mas me meten ruido en mi presupuesto, como este caso que preste mi tarjeta para pagar una estancia vacacioneal pero que me van a reponer el dinero luego (de lo cual tengo bastante certeza), y no es algo que al final vaya salir de mi bolsa 

## Q5. [Producto] ¿Cómo se registra el reembolso cuando te paguen lo de "Por cobrar"?

Hoy el gasto en una categoría excluida no resta de "Disponible para asignar". Pero si el reembolso se registra como ingreso en una categoría normal, sí suma y lo infla.

A. El reembolso debe cancelar el gasto de "Por cobrar" (queda en Q0.00 en esa categoría) y no contar como ingreso nuevo del presupuesto.
B. El reembolso sí debe contar como ingreso del mes en que llega (es dinero nuevo para asignar).
C. Todavía no he recibido ningún reembolso; no sé cuál prefiero.
X. Other (please specify)

[Answer]: No inclluir funcionalidades de rembolso por el momento

## Q6. [Producto] ¿Qué ingresos cuentan para "Disponible para asignar"?

Mencionaste el aguinaldo: "es dinero que no tengo en la mano". Hoy cuenta todo ingreso registrado, con o sin la marca "Confirmado (ya apareció en el banco)".

A. Solo cuentan los ingresos que ya registré; el aguinaldo lo registro cuando me lo paguen. No cambiar nada.
B. Solo cuentan los ingresos marcados como Confirmado. Un ingreso sin confirmar no suma a "Disponible para asignar".
X. Other (please specify)

[Answer]:B

## Q7. [Producto] ¿La "edad del dinero" entra en este ajuste?

La app no la calcula hoy. Medirla requiere definir un método (por ejemplo, el dinero más viejo se gasta primero) y una pantalla nueva.

A. No. Solo arreglar los cálculos de disponible, presupuestado y acumulado; la edad del dinero queda para otro trabajo.
B. Sí, incluirla en este ajuste (el plan de corrección de errores habría que cambiarlo a uno más amplio).
X. Other (please specify)

[Answer]:A

## Q8. [Producto] ¿Qué hacemos con los otros problemas que se encontraron al revisar el código?

- El mes se calcula en UTC en Presupuesto y Alertas, y en Guatemala el mes cambia a las 18:00.
- Los gastos en USD usan el tipo de cambio actual, así que cambiar la tasa reescribe meses pasados.
- Un "Ajuste de conciliación" positivo sube "Disponible para asignar".

A. Solo arreglar lo que reportaste. Los otros tres quedan anotados para después.
B. Arreglar lo que reportaste y además el cambio de mes por UTC.
C. Arreglar lo que reportaste y los tres problemas adicionales.
X. Other (please specify)

[Answer]:C

## Q9. [Calidad] ¿Cómo verificamos que los cálculos quedan correctos?

El proyecto no tiene pruebas automáticas hoy. Los cálculos viven en dos copias que deben coincidir: `frontend/src/lib/finance.ts` y `pb/pb_hooks/mcp_calculos.js`.

A. Agregar pruebas automáticas a `finance.ts` con tus números reales de noviembre y diciembre como casos (requiere agregar una herramienta de pruebas al frontend), y correr el script de paridad existente (`scripts/mcp-paridad.mjs`).
B. Sin herramienta nueva: solo el script de paridad y una verificación manual con tus datos reales.
X. Other (please specify)

[Answer]:A

## Q10. [Producto] Seguimiento de Q4: gastos extraordinarios que quieres omitir

Entendí que quieres poder marcar un gasto extraordinario (como la estancia de Airbnb que te van a reponer) para que no haga ruido en el presupuesto. Eso lo hace hoy la marca "Excluir del presupuesto y reportes". Lo que falla es que el interruptor "Incluir ocultas" cambia cifras que no deberían cambiar. Entonces la regla sería: una categoría excluida nunca afecta "Disponible para asignar", "Presupuestado", "Gastado" ni "Disponible", con el interruptor en cualquier posición. ¿Qué debe hacer el interruptor?

A. Solo mostrar u ocultar las filas de las categorías excluidas, en una sección aparte debajo de la tabla, con sus propios totales informativos. Las tarjetas principales no cambian nunca.
B. Quitar el interruptor. Las categorías excluidas no se muestran en Presupuesto (se siguen viendo en Movimientos y en Categorías).
X. Other (please specify)

[Answer]: AA

## Q11. [Producto] Seguimiento de Q3: sobregasto pagado con tarjeta de crédito

Elegiste tratar distinto el sobregasto pagado con tarjeta. Un detalle que cambia el diseño: la app no tiene una categoría de "pago de tarjeta". Cuando pagas la tarjeta desde el banco es una transferencia, no un gasto, así que no mueve el presupuesto. Si el sobregasto de tarjeta no se descuenta nunca de "Disponible para asignar", esa deuda quedaría fuera del presupuesto para siempre. Ejemplo: gastas Q1,300 con tarjeta en una categoría con Q1,000. ¿Cuándo se descuentan los Q300 de "Disponible para asignar"?

A. Al pagar la tarjeta: mientras no la pagues, los Q300 se muestran como "deuda de tarjeta por sobregasto" y no reducen "Disponible para asignar". Cuando hagas el pago (transferencia a la tarjeta), esa parte se descuenta del mes en que pagas.
B. Nunca se descuentan: solo se muestran como una deuda informativa. Tú decides cuándo asignarles dinero.
C. Mejor tratarlo igual que el efectivo por ahora (se descuenta al cerrar el mes, como en Q1). La separación de la deuda de tarjeta se hace en otro trabajo.
X. Other (please specify)

[Answer]: CC

## Supuestos que tomé de tus respuestas (corrígelos si alguno está mal)

- Q4: la capacidad de omitir gastos extraordinarios se conserva con la marca "Excluir del presupuesto y reportes" que ya existe.
- Q5: no se agrega ninguna función de reembolso. Un reembolso se sigue registrando como hoy y esta solución no lo trata de forma especial.
- Q6: solo los ingresos marcados Confirmado suman a "Disponible para asignar". Los gastos siguen contando estén confirmados o no.
- Q8 C: en gastos en USD, el presupuesto usará el tipo de cambio guardado al momento del movimiento (`tc_base`), no la tasa actual. Los "Ajustes de conciliación" no aumentarán "Disponible para asignar".
