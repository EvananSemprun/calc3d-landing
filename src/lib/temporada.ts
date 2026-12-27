/**
 * ¿Estamos en la temporada de nieve? (2026-11-27)
 *
 * El dueño quiere nieve en el hero de la portada **todo diciembre, en hora de Venezuela**:
 * del 1/12 a las 00:00 al 31/12 a las 23:59:59 de Caracas. Se decide por el MES y no por
 * un año fijo, así que el diciembre que viene vuelve solo, sin tocar código.
 *
 * ⚠️ **La zona horaria es la del NEGOCIO, no la del visitante.** Con `ahora.getMonth()`
 * (hora local del navegador) un cliente en Madrid vería la nieve 5 horas antes y la
 * perdería 5 horas antes; uno en Hawái, al revés. Por eso se lee el mes con
 * `Intl.DateTimeFormat` fijado en `America/Caracas` (UTC−4 todo el año: Venezuela no usa
 * horario de verano). Los tests corren los bordes bajo VARIAS zonas del proceso a
 * propósito: la máquina del dueño está en Caracas, y ahí la versión con `getMonth()` daría
 * los mismos resultados y pasaría en verde.
 */
const MES_EN_CARACAS = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/Caracas',
  month: 'numeric',
});

/** Diciembre, contado como lo cuenta `Intl` (1 = enero). */
const DICIEMBRE = 12;

export function esTemporadaDeNieve(ahora: Date): boolean {
  return Number(MES_EN_CARACAS.format(ahora)) === DICIEMBRE;
}
