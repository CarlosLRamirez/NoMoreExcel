// Fechas en la zona horaria de la persona usuaria (Guatemala, UTC-6 sin horario de verano).
// El mes "actual" no depende de la hora del navegador ni de UTC.

const ZONA = "America/Guatemala";

const formatoMes = new Intl.DateTimeFormat("en-CA", { timeZone: ZONA, year: "numeric", month: "2-digit" });

/** Mes actual ("YYYY-MM") en hora de Guatemala. */
export function mesActualGuatemala(ahora: Date = new Date()): string {
  const partes = formatoMes.formatToParts(ahora);
  const anio = partes.find((p) => p.type === "year")?.value ?? "";
  const mes = partes.find((p) => p.type === "month")?.value ?? "";
  return `${anio}-${mes}`;
}
