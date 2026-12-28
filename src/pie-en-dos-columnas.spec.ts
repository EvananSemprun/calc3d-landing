// En el teléfono las categorías del pie van en dos columnas y se tocan con el dedo (2026-12-27).
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { reglas, reglasCon, sinComentarios } from './test/css';

const todas = reglas(sinComentarios(readFileSync('src/styles/global.css', 'utf8')));
const enTelefono = (sel: string) =>
  reglasCon(todas, sel)
    .filter((r) => r.envoltorios.join() === '@media (max-width: 767.98px)')
    .map((r) => r.cuerpo)
    .join(';');

describe('categorías del pie por debajo de 768 px', () => {
  it('van en dos columnas', () => {
    expect(enTelefono('#footerCats')).toMatch(/display: grid/);
    expect(enTelefono('#footerCats')).toMatch(/grid-template-columns: repeat\(2, auto\)/);
  });
  it('«Ver todas» ocupa todo el ancho', () => expect(enTelefono('#footerCats .footer-todas')).toMatch(/grid-column: 1 \/ -1/));
  it('cada enlace mide 44 px como mínimo', () => expect(enTelefono('#footerCats a')).toMatch(/min-height: 44px/));
});
