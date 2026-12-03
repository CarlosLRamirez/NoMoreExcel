import { defineConfig } from "vitest/config";

// Configuración mínima de pruebas: solo la lógica pura de src/lib, en Node.
// No carga vite.config.ts (ni el plugin PWA ni la versión de la app).
export default defineConfig({
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
  },
});
