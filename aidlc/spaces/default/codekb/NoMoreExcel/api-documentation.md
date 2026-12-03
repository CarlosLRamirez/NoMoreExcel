# API Documentation

## Resumen

Todas las rutas custom exigen autenticación (`$apis.requireAuth()`) y operan sobre el usuario autenticado. Los montos son enteros en centavos. Las colecciones usan la regla de dueño `@request.auth.id = usuario`.

## Rutas custom

| Método y ruta | Archivo | Cuerpo | Efecto |
|---|---|---|---|
| `POST /api/budget/set` | `budget.pb.js` | `{categoria, mes "YYYY-MM", monto >= 0}` | Upsert en `presupuestos` (único por usuario, categoría, mes); `monto = 0` borra. Rechaza negativos. No valida que la categoría sea de gasto ni activa. |
| `POST /api/budget/copy` | `budget.pb.js` | `{mes}` | Copia los montos del mes anterior al destino en una transacción; sobrescribe categorías coincidentes. |
| `POST /api/transfers` | `transfers.pb.js` | `{fecha, cuenta_origen, cuenta_destino, monto>0, tipo_cambio?, descripcion?, notas?}` | Crea las dos patas (`tipo=transferencia`, mismo `transfer_id`) con `tc_base` real; entre monedas distintas exige `tipo_cambio`. |
| `POST /api/transfers/update` | `transfers.pb.js` | igual + `transfer_id` | Corrige ambas patas; las deja sin confirmar. |
| `POST /api/reconcile` | `reconcile.pb.js` | `{cuenta, saldo_real, fecha?}` | Compara saldo confirmado con el banco; si hay diferencia crea un ajuste en la categoría "Ajuste de conciliación" (no excluida) y bloquea (`reconciliado`) los confirmados. |
| `POST /api/import` | `import.pb.js` | `{rows}` | Importación CSV todo-o-nada. |
| `POST /api/prestamos/pagar` | `prestamos.pb.js` | `{prestamo, cuenta_origen, fecha, monto, interes?, descripcion?}` | Capital como transferencia hacia el préstamo; interés como gasto en `categoria_pago`. |
| `GET /api/backup`, `POST /api/reset` | `reset.pb.js` | reset: `{confirmacion:"BORRAR", saldos}` | Respaldo JSON; borra movimientos y presupuestos. |
| `POST /api/mcp`, `GET /api/mcp` | `mcp.pb.js` | JSON-RPC 2.0 | Servidor MCP con Bearer `MCP_TOKEN`; 404 si faltan `MCP_TOKEN` y `MCP_USER_EMAIL`; GET responde 405. |

## Herramientas MCP (20)

- Lectura: `listar_cuentas`, `listar_categorias`, `buscar_movimientos`, `gasto_por_categoria`, `resumen_mes`, `resumen_presupuesto`, `ingreso_vs_gasto`, `totales_por_etiqueta`.
- Escritura con vista previa y `confirmar=true`: `registrar_movimientos`, `registrar_transferencia`, `editar_movimiento`, `eliminar_movimientos`, `restaurar_movimientos`, `marcar_movimientos_confirmados`, `asignar_presupuesto`, `cubrir_sobregastos`, `copiar_presupuesto`, `pagar_cuota_prestamo`, `crear_cuenta`, `crear_categoria`.
- Presupuesto: `asignar_presupuesto` (modo `fijar` o `sumar`, máximo 30), `cubrir_sobregastos` (excluye categorías excluidas, a diferencia de la UI que cubre las visibles), `copiar_presupuesto`. Las vistas previas informan `disponible_para_asignar_antes/despues` con `disponibleParaAsignar` (siempre con excluidas).
- `resumen_mes` devuelve `disponible_para_asignar` con `arrastrado_de_meses_anteriores`, `ingresos_del_mes`, `asignado_en_el_mes`; `resumen_presupuesto` acepta `incluir_excluidas` e `incluir_vacias`.

## API de colecciones (SDK PocketBase)

| Colección | Campos relevantes |
|---|---|
| `movimientos` | `usuario, fecha, cuenta, categoria, tipo (ingreso/gasto/transferencia), monto (con signo), moneda (= cuenta.moneda), descripcion, transfer_id, tipo_cambio, conciliado, reconciliado, ingreso_proximo_mes, tc_base, tags, eliminado, notas` |
| `presupuestos` | `usuario, categoria, mes (texto YYYY-MM), monto` (índice único usuario+categoria+mes) |
| `categorias` | `usuario, nombre, tipo (ingreso/gasto), padre, grupo, orden, activa, excluir_presupuesto` |
| `grupos` | `usuario, nombre, orden, activa` |
| `cuentas` | `usuario, nombre, tipo, moneda, saldo_inicial, limite_credito, dia_corte, dia_pago, activa, ultima_conciliacion, tc_base_inicial, monto_original, cuota, tasa_anual, categoria_pago` |
| `settings` | `usuario, moneda_base, tipo_cambio_usd` (uno por usuario) |

## Invariantes de servidor (hooks)

- `movimientos.pb.js` (create/update): `monto` entero; `moneda = cuenta.moneda`; ingreso `> 0`, gasto `< 0`; transferencia sin categoría y con `transfer_id`; `reconciliado` implica `conciliado`; `ingreso_proximo_mes` solo en ingresos; `tc_base = 1` en moneda base, o tasa global actual en USD si no viene.
- `guards.pb.js`: bloquea crear patas de transferencia a mano, editar sus campos núcleo, y borrar cuentas o categorías con movimientos.
- Ningún endpoint calcula "Disponible para asignar" ni saldos por categoría: lo hace `finance.ts` en el cliente y `mcp_calculos.js` en el MCP.
