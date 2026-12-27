/**
 * LA NIEVE DE DICIEMBRE, EN HORA DE VENEZUELA (2026-11-27).
 *
 * ⚠️ **Los bordes se corren bajo VARIAS zonas horarias del PROCESO, y no es decoración.**
 * La máquina del dueño está en `America/Caracas`: ahí una versión rota que leyera el mes
 * con `ahora.getMonth()` (la hora local) daría exactamente los mismos resultados y este
 * archivo pasaría en VERDE. Cambiando `process.env.TZ` (Node lo respeta en caliente) se
 * simula al visitante de Madrid, de Hawái y de Kiritimati (UTC+14): si la función dependiera
 * de la hora local, alguno de ellos vería la nieve fuera de fecha.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { esTemporadaDeNieve } from './temporada';

const ZONAS = ['America/Caracas', 'Europe/Madrid', 'Pacific/Honolulu', 'Pacific/Kiritimati', 'UTC'];

describe.each(ZONAS)('esTemporadaDeNieve, con el proceso en %s', (zona) => {
  const original = process.env.TZ;
  beforeAll(() => {
    process.env.TZ = zona;
  });
  afterAll(() => {
    process.env.TZ = original;
  });

  it('la zona del proceso está de verdad puesta (si no, el resto no prueba nada)', () => {
    const esperado = new Intl.DateTimeFormat('en-US', { timeZone: zona, hour: 'numeric', hourCycle: 'h23' })
      .format(new Date('2026-06-15T12:00:00Z'));
    expect(String(new Date('2026-06-15T12:00:00Z').getHours())).toBe(String(Number(esperado)));
  });

  it.each([
    ['2026-12-01T03:59:59Z', false, '30/11 23:59:59 en Caracas: todavía no'],
    ['2026-12-01T04:00:00Z', true, '01/12 00:00 en Caracas: empieza'],
    ['2027-01-01T03:59:59Z', true, '31/12 23:59:59 en Caracas: sigue'],
    ['2027-01-01T04:00:00Z', false, '01/01 00:00 en Caracas: se apagó'],
    ['2026-07-15T12:00:00Z', false, 'un día de julio'],
    ['2027-12-15T12:00:00Z', true, 'el diciembre del año que viene, sin tocar código'],
  ])('%s → %s (%s)', (iso, esperado) => {
    expect(esTemporadaDeNieve(new Date(iso))).toBe(esperado);
  });
});
