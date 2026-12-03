# Preguntas de despliegue

Contexto revisado (`aidlc/spaces/default/intents/261202-budget-carryover-fix/construction/build-and-test/test-results.md` y la configuración real del proyecto):

- Destino único: la app `nomoreexcel` en Fly.io (`fly.toml`), una máquina con el volumen `pb_data` (SQLite con tus datos reales).
- Cómo se despliega hoy: `.github/workflows/fly-deploy.yml` corre `flyctl deploy --local-only` en cada push a `main`. Tus cambios anteriores entraron por pull request (por ejemplo el #16).
- Estás en la rama `main`, igual a `origin/main` (commit `7d1ef84`). Los cambios de este trabajo están sin commit.
- Migraciones: ninguna. No cambia el esquema ni los datos. Volver atrás es desplegar el commit anterior.
- Construcción, 25 pruebas y paridad: en verde.

Responde con la letra de tu opción en cada `[Answer]:`.

## Q1. [Operaciones] ¿Hiciste un respaldo de tus datos antes de desplegar?

El cambio no modifica datos, pero es la red de seguridad si algo sale mal. La app tiene la función de respaldo en Ajustes.

A. Sí, ya descargué el respaldo.
B. Todavía no; lo hago antes de que publiques y te aviso.
X. Other (please specify)

[Answer]:si, lo hice desde el panel de pocketbase

## Q2. [Operaciones] ¿Cómo publico los cambios?

A. Crear una rama, hacer commit, subirla y abrir un pull request, como en tus cambios anteriores. Tú revisas y haces el merge en GitHub, y ese merge dispara el despliegue.
B. Hacer commit en `main` y hacer push directo. Se despliega de inmediato.
C. Solo hacer commit local. Tú subes y despliegas cuando quieras.
X. Other (please specify)

[Answer]:A

## Q3. [Operaciones] ¿Qué incluyo en el commit?

Además del código de la app, este trabajo dejó archivos de AI-DLC: la carpeta `aidlc/` (requisitos, plan, revisiones), `.kiro/`, `AGENTS.md` y una sección nueva en `.gitignore`. AI-DLC recomienda versionar `aidlc/`. Ninguno afecta lo que se despliega: el Dockerfile solo copia `frontend/`, `pb/pb_migrations` y `pb/pb_hooks`.

A. Solo el código de la app (frontend, pb/pb_hooks, scripts y package-lock).
B. Todo: el código y los archivos de AI-DLC.
C. El código en un commit y los archivos de AI-DLC en otro commit aparte.
X. Other (please specify)

[Answer]:b

## Q4. [Operaciones] ¿Cómo verificamos después del despliegue?

A. Yo reviso que el workflow de GitHub termine bien y que la app responda (`/api/health`), y tú haces la verificación manual con tus datos (diciembre, "Incluir ocultas", ingresos sin confirmar) y me cuentas el resultado.
B. Solo la verificación manual tuya.
X. Other (please specify)

[Answer]:a
