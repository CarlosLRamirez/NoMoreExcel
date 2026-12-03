# Business Overview

## Propósito

NoMoreExcel es una app de finanzas personales de un solo hogar que reemplaza una hoja de Excel. Registra cuentas, movimientos y un presupuesto por sobres al estilo YNAB (You Need A Budget). Interfaz en español, moneda base GTQ (quetzal) con soporte de cuentas en USD.

## Dominio y funciones clave

- **Cuentas**: tipos `monetaria`, `ahorro`, `tarjeta_credito`, `efectivo`, `prestamo`; monedas GTQ y USD. El saldo no se guarda: se calcula como `saldo_inicial + Σ monto`.
- **Movimientos**: tipos `gasto` (monto negativo), `ingreso` (positivo) y `transferencia` (dos patas atómicas). La bandera `conciliado` significa confirmado (apareció en el banco); `reconciliado` bloquea tras una conciliación.
- **Presupuesto por sobres**: se asigna dinero por categoría y mes (`presupuestos`). Se muestran "Disponible para asignar", "Presupuestado/Asignado", "Gastado" y "Disponible (acumulado)" por categoría y grupo. Lo no gastado se arrastra al mes siguiente.
- **Categorías excluidas** ("Excluir del presupuesto y reportes", llamadas "ocultas" en la UI): para ajustes de patrimonio y reembolsos "Por cobrar" (grupo "Cuentas por Cobrar", configurado como datos por el usuario, no existe en el código). Se muestran con el interruptor "Incluir ocultas".
- **Multimoneda**: patrimonio a costo histórico (`tc_base`); presupuesto y reportes convierten USD a GTQ con la tasa global `settings.tipo_cambio_usd`.
- **Préstamos**: cuenta tipo `prestamo`; el abono a capital cuenta como gasto de su `categoria_pago`.
- **Reportes, alertas, importación/exportación CSV, respaldo y reset**; servidor MCP para operar con Claude.
- **No existe "edad del dinero"** (age of money).

## Usuarios y despliegue

Pocos usuarios creados por un superusuario (registro público cerrado, migración 1750000800). Se despliega en Fly.io (una máquina, volumen SQLite).

## Contexto de este intent (budget-carryover-fix)

La persona usuaria reporta que el sobregasto de noviembre (Q7,845.76) no reduce el "Disponible para asignar" de diciembre y que el interruptor "Incluir ocultas" cambia las cifras. Causas en el código: ver `architecture.md` (Cálculo del presupuesto) y `code-quality-assessment.md`.

## Glosario

| Término UI | Campo / función |
|---|---|
| Disponible para asignar | `disponibleParaAsignar().disponible` |
| Presupuestado / Asignado | `presupuestos.monto` del mes (`asignadoMes`) |
| Gastado | `gastadoMes` de `balancesCategoria` |
| Disponible (acumulado) | `disponible` de `balancesCategoria` |
| Ocultas / excluidas | `categorias.excluir_presupuesto` |
| Confirmado | `movimientos.conciliado` |
