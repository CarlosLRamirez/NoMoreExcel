# Instrucciones de pruebas unitarias

## Herramienta y configuración

- Runner: Vitest 2 (devDependency nueva en `frontend/package.json`), configurado en `frontend/vitest.config.ts` con entorno `node` e `include: ["src/**/*.test.ts"]`. No carga el plugin PWA de `vite.config.ts`.
- Instalación (una vez, necesita internet): `npm --prefix frontend install`
- Paridad con el servidor MCP: script existente `scripts/mcp-paridad.mjs`, que compila `finance.ts` con esbuild (ya incluido por Vite).

## Cómo correr las pruebas de este trabajo

Desde la raíz del proyecto:

```bash
cd frontend && npx vitest run src/lib/finance.test.ts src/lib/fechas.test.ts
```

```bash
node scripts/mcp-paridad.mjs
```

Comprobación de tipos y construcción (no es una prueba, pero debe pasar):

```bash
npm --prefix frontend run build
```

## Alcance (estrategia Minimal más regresión de bugfix)

Unas 20 pruebas en total:

- `frontend/src/lib/finance.test.ts`: una o más por requisito FR1 a FR4, FR6, FR9, FR10, la identidad FR3.2 con escenarios aleatorios de semilla fija, y NFR4 (10,000 movimientos en menos de 200 ms).
- La regresión dirigida es el escenario de diciembre de FR1: debe dar -Q7,193.46 con la regla nueva y fallar con el código anterior (que daba Q652.30).
- `frontend/src/lib/fechas.test.ts`: los criterios de FR8 y un cambio de año.
- `scripts/mcp-paridad.mjs`: compara `finance.ts` con `mcp_calculos.js` en 400 escenarios aleatorios, ahora con la nueva firma de `disponibleParaAsignar` y con `idsExcluidas`.

## Cobertura esperada

- El alcance bugfix no define un piso de cobertura de líneas. Build and Test confirma que las pruebas y la paridad pasan en el proyecto completo.
- Toda función nueva o cambiada de `finance.ts` (`montoEnBase`, `idsExcluidas`, `balancesCategoria`, `disponibleParaAsignar`) tiene al menos una prueba de caso feliz y dos de borde.

## Mocks y datos de prueba

- Sin mocks: las funciones son puras. Se construyen objetos `Movimiento`, `Presupuesto`, `Categoria`, `Cuenta` y `Settings` con un pequeño constructor de datos dentro del archivo de prueba.
- Datos sintéticos (NFR5): ids como `c1`, `a1`, montos en centavos, fechas en 2026. Las cifras del escenario de noviembre y diciembre reproducen los totales del reporte, sin nombres de cuentas ni comercios reales.
- Las pruebas de FR8 pasan la fecha como argumento (`mesActualGuatemala(new Date("2026-12-01T02:00:00Z"))`), sin depender del reloj del equipo.
