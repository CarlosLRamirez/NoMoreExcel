# Instrucciones de construcción

Fuentes: `aidlc/spaces/default/intents/261202-budget-carryover-fix/construction/code-generation/code-generation-plan.md`, `unit-test-instructions.md` y `code-summary.md` (misma carpeta).

## Requisitos previos

- Node.js 20 (el proyecto usa `@types/node` 20) y npm.
- Internet para la primera instalación (descarga de dependencias, incluida `vitest`).
- No hace falta PocketBase ni variables de entorno para construir ni para correr las pruebas: los cálculos son funciones puras.

## Instalar dependencias

```bash
npm --prefix frontend install
```

npm puede avisar que no ejecutó los scripts de instalación de `esbuild` y `fsevents` (`allowScripts`). La construcción y la paridad funcionan igual.

## Construir

```bash
npm --prefix frontend run build
```

Ejecuta `tsc -b` (TypeScript estricto, también revisa los archivos `*.test.ts`) y `vite build`, que deja la PWA en `frontend/dist/`. El Dockerfile copia ese resultado a `pb_public` al desplegar.

## Verificar la construcción

- La salida termina con `✓ built in ...` y `files generated` del plugin PWA, con código de salida 0.
- Los hooks de `pb/pb_hooks/` no se compilan: los carga PocketBase al arrancar. Su verificación es la paridad (`node scripts/mcp-paridad.mjs`) y que no usen `?.` ni `??`.

## Problemas comunes

- `tsc: command not found`: faltan las dependencias; correr la instalación.
- Aviso de Browserslist desactualizado: es informativo y no afecta la construcción.
- Errores de `noUnusedLocals` o `noUnusedParameters`: el proyecto los trata como errores de compilación.
