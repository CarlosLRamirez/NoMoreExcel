# Changelog

Todas las versiones notables de NoMoreExcel.

El formato sigue [Keep a Changelog](https://keepachangelog.com/es/1.1.0/)
y el proyecto usa [SemVer](https://semver.org/lang/es/).

## [1.18.1] - 2026-11-28

### Corregido
- **MCP:** `registrar_movimientos` marcaba como "posible duplicado" un gasto cuando existía la pata
  de una transferencia con la misma cuenta, fecha y monto, y al confirmar lo omitía. Ahora el
  duplicado solo se busca entre gastos e ingresos.

## [1.18.0] - 2026-11-28

### Añadido
- **El servidor MCP cubre ahora el resto de la app: 20 herramientas** (antes 5).
  - **Consultar:** `resumen_mes` (patrimonio, disponible para asignar, ingresos/gastos del mes),
    `resumen_presupuesto`, `ingreso_vs_gasto`, `totales_por_etiqueta` (p. ej. la ganancia de `#cafe`).
    `buscar_movimientos` suma `estado=sin_confirmar`, `solo_eliminados` y el `id` y estado de cada uno.
  - **Registrar y corregir:** `registrar_transferencia` (también multimoneda), `editar_movimiento`,
    `eliminar_movimientos` (lógico, con la pareja de una transferencia), `restaurar_movimientos` y
    `marcar_movimientos_confirmados`.
  - **Presupuesto:** `asignar_presupuesto` (fijar o sumar), `cubrir_sobregastos`, `copiar_presupuesto`.
  - **Préstamos y catálogos:** `pagar_cuota_prestamo`, `crear_cuenta`, `crear_categoria`.
  - Todo lo que cambia datos pide vista previa y `confirmar=true`. Los movimientos bloqueados
    (conciliados) no se editan ni eliminan; no hay herramientas para conciliar, resetear, exportar ni importar.
- `pb/pb_hooks/mcp_calculos.js`: port de `finance.ts` para que Claude vea los mismos números que la
  app, con `scripts/mcp-paridad.mjs` (miles de casos aleatorios contra `finance.ts`).

### Cambiado
- El código del MCP se divide en módulos (`mcp_util.js`, `mcp_tools*.js`, `mcp_catalogo.js`).
- Las etiquetas de la vista previa de `registrar_movimientos` salen ya normalizadas, como se guardan.
- `scripts/mcp-smoke.mjs` cubre las 20 herramientas y sigue sin escribir nada.

## [1.17.0] - 2026-11-28

### Añadido
- **Servidor MCP (MVP)** en `POST /api/mcp` (hooks `mcp.pb.js` + `mcp_tools.js`): permite que
  Claude (web o app del teléfono) consulte y registre movimientos, incluso desde la foto de una
  factura o un pantallazo del banco. Sin segundo servicio ni costo extra: corre dentro de la
  misma app.
  - Herramientas: `listar_cuentas`, `listar_categorias`, `buscar_movimientos`,
    `gasto_por_categoria` y `registrar_movimientos` (vista previa → `confirmar=true`, todo o
    nada, aviso de posibles duplicados, cuenta/categoría por nombre sin acentos).
  - **Apagado por defecto** (404) hasta definir `MCP_TOKEN` (≥ 32 caracteres) y
    `MCP_USER_EMAIL`; autenticación `Authorization: Bearer`, comparación en tiempo constante.
  - Sin herramientas para borrar, resetear, exportar ni importar. Aislado al usuario del token.
  - `scripts/mcp-smoke.mjs`: verificación sin dependencias que nunca escribe. Guía de
    configuración en el README ("Conectar con Claude").
  - Pendiente: transferencias, presupuesto/disponible, editar y borrar.

## [1.16.0] - 2026-11-21

### Mejorado (móvil)
- **Movimientos en móvil rediseñado para revisar:** en lugar de la tabla de 8 columnas con
  scroll horizontal, una lista de tarjetas agrupadas por día ("Hoy", "Ayer", "jue, 19 nov").
  Cada tarjeta muestra descripción (o categoría), monto, categoría · cuenta y etiquetas.
  - **Círculo a la izquierda** para confirmar/desconfirmar contra el banco con un toque
    (🔒 si ya está conciliado).
  - **Tocar la tarjeta** abre el detalle (fecha, cuenta, categoría, notas, estado, etiquetas)
    con Marcar confirmado, Editar, Eliminar y, en transferencias, "Ver otra pata".
  - Atajo **Todos / Sin confirmar (N)** arriba; **Filtros** y **Más acciones (CSV)** plegables.
  - Se cargan 60 movimientos y "Mostrar más" agrega el resto.
- Escritorio: sin cambios en la tabla.

### Añadido
- Filtro **Estado** (Todos / Sin confirmar / Confirmados) en los filtros de Movimientos, en
  móvil y escritorio.

## [1.15.0] - 2026-11-12

### Añadido
- **Filtro "Grupos en los reportes"** en Reportes: tocar un grupo lo saca de (a) Gasto por
  categoría y (b) Ingreso vs gasto, para ver el gasto personal real sin, p. ej., un negocio
  aparte. No afecta el presupuesto ni el reporte (c) por etiqueta. Se recuerda en el
  dispositivo; "Incluir todos" lo restablece.

## [1.14.0] - 2026-11-10

### Añadido
- **Etiquetas en el registro rápido (+):** campo de etiquetas con atajos de las 6 más usadas
  (últimos 90 días; tocar una la agrega o la quita). Al elegir una categoría con el campo
  vacío, propone las etiquetas del último movimiento de esa categoría (p. ej. "Café – ventas"
  → `cafe`). "Guardar y otro" conserva las etiquetas.
- **Columna "Neto" (ingreso − gasto) en Reportes → Por etiqueta**, para ver la ganancia de
  un proyecto o negocio etiquetado (p. ej. `#cafe`).

## [1.13.0] - 2026-10-31

### Mejorado
- **Resumen rediseñado como vistazo rápido:**
  - **Patrimonio neto** y **Disponible para asignar** arriba (este último enlaza a Presupuesto).
  - **Gráfica "Gasto de este mes"** (SVG propio, sin librerías): gasto acumulado día a día
    vs el mes anterior y vs el **ritmo del presupuesto** (asignado repartido parejo en el mes).
    Texto: cuánto llevas, % de lo asignado, % del mes transcurrido y cuánto vas arriba/abajo
    del ritmo. Cuenta solo gasto real (sin transferencias ni capital de préstamos, sin
    categorías excluidas), igual que Reportes.
  - **Más gasto del mes:** top 5 categorías con barra y disponible/sobregastado; enlazan a sus
    movimientos del mes.
  - Alertas, **últimos 5 movimientos** y, al final, **Saldos por cuenta plegable**: cerrado
    muestra totales por grupo (bancos y efectivo, tarjetas, préstamos); el estado
    abierto/cerrado se recuerda en el dispositivo.

## [1.12.0] - 2026-10-31

### Añadido
- **"Asignar lo disponible…"** en Presupuesto (escritorio y móvil): botón en la tarjeta de
  *Disponible para asignar* (solo si hay saldo positivo). Abre un panel para elegir una o
  varias categorías con buscador; reparte el disponible en partes iguales al centavo
  (los centavos sobrantes van a las primeras), cada monto es editable y un contador indica
  cuánto falta o si te pasas. Suma a lo ya asignado en el mes.

## [1.11.2] - 2026-10-31

### Corregido
- **"Asignar lo gastado" borraba ahorros:** ponía asignado = gastado en *todas* las
  categorías, así que una categoría de Ahorro (asignada y sin gasto) quedaba en 0 y su
  dinero volvía a "Disponible para asignar"; también recortaba lo sobrante de las demás.
  Se reemplaza por **"Cubrir sobregastos"**: solo sube lo asignado en las categorías con
  disponible acumulado negativo, lo justo para dejarlas en 0, y muestra cuánto asignará
  antes de confirmar. Nunca baja una asignación.

## [1.11.1] - 2026-10-30

### Cambiado
- **Nuevo ícono de la app:** un barco naufragando de noche (fuente en `scripts/icon/icon.svg`,
  render con `scripts/icon/render.mjs`). Reemplaza la moneda de `scripts/gen-icons.py`
  (eliminado). Para verlo en el teléfono hay que reinstalar la PWA.

## [1.11.0] - 2026-10-30

### Añadido
- **Registro rápido de gastos:** botón flotante **+** en todas las pantallas. Abre un panel
  con Gasto/Ingreso, monto grande (teclado numérico), atajos con las 6 categorías más
  usadas en los últimos 60 días (más un selector agrupado para las demás), el disponible
  de la categoría antes → después del gasto, cuenta (recuerda la última usada en este
  dispositivo), fecha local de hoy y descripción opcional. "Guardar y otro" deja el panel
  abierto para capturar varios seguidos.
- **Tema oscuro** (por defecto): gris pizarra, no negro, con menos brillo y contraste
  alto en texto y montos. Selector en **Ajustes → Apariencia**: Oscuro / Claro /
  Automático (sigue el sistema). Se guarda por dispositivo y se aplica antes de pintar,
  sin parpadeo. Barra de estado y splash de la PWA en el color del tema.

### Cambiado
- Todos los colores del CSS pasan a variables (`:root`), incluidos los que estaban fijos.

## [1.10.0] - 2026-10-30

### Mejorado (móvil)
- **Presupuesto en móvil rediseñado:** en lugar de la tabla (que ocultaba la columna
  Asignado y no dejaba editar), una lista de categorías con letra grande: nombre, disponible
  acumulado en una etiqueta de color, asignado/gastado del mes y barra de avance.
  - **Tocar una categoría** abre un panel inferior para editar lo asignado: campo grande con
    teclado numérico, vista previa del disponible resultante y atajos (**Cubrir negativo**,
    **Lo gastado**, **Mes anterior**, **0**). También enlaza a los movimientos de la categoría.
  - Navegación de mes con botones grandes; "Asignar lo gastado", "Copiar mes anterior",
    "Exportar CSV" e "Incluir ocultas" quedan en **Más acciones**.
  - En escritorio no cambia nada (misma tabla).

## [1.9.0] - 2026-10-29

### Añadido
- **Préstamos (créditos).** Nuevo tipo de cuenta `prestamo` (migración `1750001000`): su
  saldo es la deuda (negativo) y suma al patrimonio. Campos: monto original, cuota mensual,
  tasa anual (opcional) y **categoría de pago**. Al crear el préstamo se puede crear la
  categoría "Préstamo <nombre>" automáticamente (en el grupo Financiero).
  - **Pagar cuota** (Resumen): `POST /api/prestamos/pagar`, atómico. El abono a capital es
    una transferencia hacia el préstamo (baja la deuda) y el interés un gasto en la
    categoría de pago. El capital no puede exceder la deuda; misma moneda que el préstamo.
  - **Presupuesto:** las transferencias hacia un préstamo cuentan como gastado de su
    categoría de pago, así que asignas la cuota cada mes y la categoría cuadra con cada pago
    (capital + interés). En "Ingreso vs gasto" solo cuenta el interés (el capital no es gasto).
  - Tarjeta del préstamo en Resumen con % pagado, cuotas restantes estimadas (con la tasa,
    si se indica) e indicador **Saldado** cuando la deuda llega a 0.
- **Versión visible en la app:** `v<versión> · <commit>` en la barra lateral (escritorio) y
  al final de Ajustes (también en móvil), con la fecha de build. La versión sale de
  `frontend/package.json` y el commit del build-arg `GIT_SHA` que pasa el workflow.

### Cambiado
- Deploy: `flyctl deploy --local-only` (build en el runner de GitHub) en vez del builder
  remoto, que cortaba la conexión a mitad del build.

## [1.8.0] - 2026-10-20

### Añadido
- **Backup y "empezar de cero"** en Ajustes.
  - **Descargar backup:** `GET /api/backup` devuelve un JSON con todos los datos del
    usuario (cuentas, grupos, categorías, movimientos —incluidos los eliminados—,
    presupuestos y settings). Es por usuario; no reemplaza el backup de PocketBase.
  - **Empezar de cero:** `POST /api/reset` (atómico, solo el usuario autenticado) borra
    físicamente todos los movimientos y presupuestos, conserva cuentas/grupos/categorías/
    ajustes, fija el `saldo_inicial` de cada cuenta al saldo real indicado (vacío = 0;
    editable después en Cuentas), limpia `ultima_conciliacion` y congela `tc_base_inicial`
    de cuentas en moneda extranjera a la tasa actual. La UI descarga el backup
    automáticamente antes de borrar y pide escribir `BORRAR`.

## [1.7.0] - 2026-06-17

### Añadido
- **Etiquetas (tags) por movimiento.** Campo `movimientos.tags` (texto, normalizado por
  el hook: minúsculas, sin `#`, sin duplicados). Se etiquetan gastos e ingresos (ej.
  `#cumplevictor #viajeperu`) desde el modal, con autocompletado de etiquetas existentes.
  - **Búsqueda:** filtro por etiqueta en Movimientos; clic en un chip de etiqueta filtra.
  - **Reporte:** nueva sección "(c) Por etiqueta" en Reportes (gasto/ingreso/#mov por tag
    en el rango), con enlace a los movimientos de cada etiqueta.
  - **CSV:** nueva columna `tags` en export/import/ejemplo.
  - Transparente: no afecta saldos, patrimonio, presupuesto ni ningún otro cálculo.
  - Migración `1750000900`.

## [1.6.1] - 2026-06-17

### Mejorado (móvil)
- **Modales a pantalla completa con campos apilados**: el modal de "Nuevo movimiento"
  (y los demás) ya no se sale del viewport; las filas de dos columnas se apilan.
- **Presupuesto en móvil**: tabla compacta sin scroll horizontal mostrando
  **Categoría · Gastado · Disponible** (se ocultan las columnas Asignado y Avance);
  el nombre de la categoría siempre visible.
- Los botones de acción de Presupuesto y Movimientos se acomodan (flex-wrap) en pantallas chicas.

## [1.6.0] - 2026-06-17

### Cambiado / Seguridad
- **Registro público cerrado** (migración `1750000800`): `users.createRule = null`,
  solo un superusuario crea usuarios. La pantalla de login ya no ofrece "Registrarse".
- `scripts/verify.mjs` crea sus usuarios de prueba con superusuario (`PB_SU_EMAIL`,
  `PB_SU_PASSWORD`).

### Añadido
- **UI responsive (móvil):** la barra lateral pasa a barra superior con navegación
  horizontal; tablas con scroll horizontal; grids a una columna; inputs a 16px (sin
  zoom en iOS); modales a ancho completo. Solo CSS, sin refactor de componentes.

## [1.5.0] - 2026-06-16

### Añadido
- **Despliegue en la nube (Fly.io):** `Dockerfile` multi-etapa (PocketBase sirve la
  API y el frontend compilado en `pb_public`), `fly.toml` (volumen persistente para
  `pb_data`, una sola máquina) y `.dockerignore`. Instrucciones en el README, incluida
  la migración de datos vía backups de PocketBase.
- **PWA:** `vite-plugin-pwa` (manifest + service worker, `display: standalone`,
  íconos generados por `scripts/gen-icons.py`). Instalable desde Android/iOS.
- El cliente PocketBase usa el mismo origen en producción (`window.location.origin`);
  en desarrollo sigue usando `VITE_PB_URL`.

## [1.4.0] - 2026-06-16

### Cambiado
- **Patrimonio a costo histórico (multimoneda).** El patrimonio consolidado ya no
  usa una sola tasa global para valuar los saldos en USD; ahora cada movimiento y
  saldo inicial extranjero guarda su tasa (`movimientos.tc_base`,
  `cuentas.tc_base_inicial`). Las transferencias cross-currency se valúan a su tasa
  real y quedan en **residuo 0** (eliminan la ganancia/pérdida cambiaria artificial);
  las compras/ingresos en USD se congelan a la tasa del momento.
- `POST /api/transfers` y `/api/transfers/update` fijan `tc_base` por pata; el hook de
  movimientos congela el resto. Migración `1750000700` agrega los campos y rellena
  datos existentes (transferencias a su tasa real, demás USD a la tasa global vigente).
- `finance.patrimonio` calcula el consolidado por costo histórico; `scripts/diagnose.mjs`
  reporta el patrimonio histórico y el residuo de transferencias.

## [1.3.0] - 2026-06-16

### Añadido
- Botón **"Asignar lo gastado"** en el panel de Presupuesto (estilo YNAB "budget =
  activity"): pone el Asignado de cada categoría visible igual a su Gastado del mes,
  dejando el aporte del mes en 0. Como el Gastado ya está en centavos enteros de la
  moneda base, los gastos hechos en dólares cuadran exacto en 0 (sin desfase por
  redondeo). Mutación en lote `useAssignSpent`.

## [1.2.0] - 2026-06-16

### Añadido
- **Ajuste de patrimonio / puesta al día**: las categorías marcadas como excluidas
  ahora también quedan fuera del **"Disponible para asignar"** y del reporte de
  **ingreso vs gasto**. Esto permite registrar una entrada de dinero que "te pone al
  día" (resetea tu patrimonio hacia 0) usando una categoría excluida: **sube el saldo
  de la cuenta / patrimonio**, queda registrada y auditable, pero **no afecta
  presupuesto ni reportes**. Los usuarios nuevos nacen con el grupo "Ajustes" y la
  categoría "Ajuste de patrimonio" (excluida).

### Cambiado
- `disponibleParaAsignar` e `ingresoVsGastoPorMes` aceptan un set de categorías
  excluidas y las ignoran.

## [1.1.0] - 2026-06-16

### Añadido
- **Saldo acumulado por categoría (sinking funds), estilo YNAB**: en el panel de
  Presupuesto, la columna "Disponible" de cada categoría ahora es el **saldo rodante**
  = `Σ asignado − Σ gastado` de todos los meses hasta el mes en curso. Lo que no gastas
  se acumula mes a mes (ideal para metas: Vacaciones, Fondo de emergencia, etc.), y el
  saldo negativo (sobregasto acumulado) se muestra en rojo. El total del grupo y del mes
  reflejan el acumulado; la barra de avance compara el gasto del mes contra lo disponible
  al inicio del mes. El export CSV usa el mismo saldo acumulado.
- Helper `balancesCategoria` en `frontend/src/lib/finance.ts`.

## [1.0.0] - 2026-06-16

Primer release. App de finanzas personales multi-usuario, local-first, con
PocketBase como backend (v0.39.4) y frontend React + Vite + TypeScript.

### Núcleo
- **Dinero en enteros (centavos)** en toda la aritmética; el formateo a `Q1,234.56`
  es solo presentación. Moneda base GTQ; soporta GTQ y USD.
- **Saldos calculados, no almacenados** (`saldo_inicial + Σ montos`).
- Esquema reproducible vía **migraciones** e invariantes críticas en **hooks JS**
  de PocketBase. Acceso por dueño en todas las colecciones (multi-usuario).
- Auth con la colección `users` (registro/login). Usuario nuevo nace con `settings`
  y un set de **grupos/categorías por defecto**.

### Cuentas y categorías
- CRUD de cuentas (monetaria, ahorro, tarjeta de crédito, efectivo).
- **Grupos de categorías** con orden configurable (↑/↓), categorías ordenables
  dentro de cada grupo, y categorías marcables como **excluidas del presupuesto/reportes**.
- Validación al borrar: no se elimina una cuenta/categoría con movimientos (se ofrece
  desactivar).

### Movimientos
- CRUD con soft delete; invariantes server-side (monto entero, moneda = la de la
  cuenta, coherencia de signo, categoría requerida en ingreso/gasto).
- **Transferencias atómicas de dos patas**, incluida cross-currency con tipo de cambio;
  edición de transferencias (corrige ambas patas) y navegación entre patas.
- Tabla con orden por columna y anchos de columna ajustables (persistidos).
- Filtros por cuenta, categoría, tipo y fechas.

### Conciliación (estilo YNAB)
- Estado **confirmado/cleared** por movimiento y **reconcile** por cuenta (compara el
  saldo confirmado con el saldo real del banco, crea ajuste por la diferencia y bloquea).
- Los conciliados se ocultan por defecto, con toggle para mostrarlos.

### Presupuesto (estilo YNAB)
- Presupuesto **mensual por categoría**, total por grupo, barra de avance gastado vs
  presupuestado (roja al pasarse), navegación mes a mes.
- **Disponible para asignar** con rollover: el ingreso queda disponible el mes en que
  se recibe y lo no asignado se acumula; flag **"ingreso para el próximo mes"** para
  salarios pagados a fin de mes (sin trucar fechas).
- Copiar presupuesto del mes anterior; exportar el mes a CSV.

### Reportes y alertas
- Reporte de gasto por categoría (agrupado, en orden) e ingreso vs gasto por mes,
  consolidados a moneda base.
- **Alertas** en el Resumen: dinero sin asignar / sobre-asignado, movimientos sin
  categoría, categorías sobregiradas, tipo de cambio USD sin configurar.

### Import / Export
- **Importar CSV** todo-o-nada con reporte de errores por fila (tolera símbolos de
  moneda y separadores de miles); **exportar CSV** y descarga de **CSV de ejemplo**.

### Verificación
- `scripts/verify.mjs` valida los criterios de aceptación (13 checks).
