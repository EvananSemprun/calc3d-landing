// Quién tapa a quién. El carrito quedó meses por debajo del encabezado porque una regla
// suelta al final del CSS le bajó la capa: no se veían ni el título ni la X.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { reglas, reglasCon, sinComentarios } from './test/css';

const todas = reglas(sinComentarios(readFileSync('src/styles/global.css', 'utf8')));
const capas = (sel: string) =>
  reglasCon(todas, sel).flatMap((r) => [...r.cuerpo.matchAll(/z-index:\s*(-?\d+)/g)].map((m) => Number(m[1])));

describe('capas de la página', () => {
  it.each(['.cart-overlay', '.cart-drawer', '.custom-modal', '.lupa-velo', '.lupa-panel'])('%s queda sobre el encabezado y WhatsApp', (sel) => {
    const debajo = Math.max(...capas('.nav'), ...capas('.wa-flotante'));
    expect(capas(sel).length).toBeGreaterThan(0);
    expect(Math.min(...capas(sel))).toBeGreaterThan(debajo);
  });
});
