import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { reglaDe, reglas, sinComentarios } from './test/css';

/**
 * LAS FOTOS DE PRODUCTO SON CUADRADAS Y SE VEN ENTERAS (2026-11-26).
 *
 * Todas las fotos del catálogo son PNG de 1254×1254. Con `object-fit: cover`, una caja de
 * otra proporción las RECORTA (4/5 cortaba los lados, 4/3 arriba y abajo) y no falla nada:
 * compila y se ve «bien». Este guardián lee el TEXTO de `global.css` (entorno node, sin
 * layout) y exige 1 / 1 en las cajas que pintan una foto de producto.
 *
 * Los banners (16 / 9) y el hero son otro formato a propósito y NO están acá.
 */
const TODAS = reglas(sinComentarios(readFileSync(join(__dirname, 'styles', 'global.css'), 'utf8')));

describe('las fotos de producto declaran aspect-ratio 1 / 1', () => {
  it.each(['.product-photo', '.product .ph', '.cat-card-foto', '.pdp-main'])('%s', (sel) => {
    const cuerpo = reglaDe(TODAS, sel);
    expect(cuerpo, `No encontré la regla \`${sel}\` en global.css`).not.toBe('');
    expect(cuerpo).toMatch(/(?:^|[;{\s])aspect-ratio:\s*1\s*\/\s*1\s*(?:;|$)/);
  });
});
