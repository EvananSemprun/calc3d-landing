import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const pie = readFileSync('src/components/Footer.astro', 'utf8');
const icono = readFileSync('src/components/IconoRed.astro', 'utf8');

/** El enlace (`<a …>…</a>`) de Contacto que contiene `marca`. */
function enlace(marca: string): string {
  const m = [...pie.matchAll(/<a\b[\s\S]*?<\/a>/g)].map((x) => x[0]).find((a) => a.includes(marca));
  if (!m) throw new Error(`No hay enlace con ${marca}`);
  return m;
}

describe('Footer: íconos en Contacto', () => {
  it('importa IconoRed', () => {
    expect(pie).toMatch(/import IconoRed from '\.\/IconoRed\.astro'/);
  });

  it.each([
    ['data-bl="cotizar"', 'whatsapp'],
    ['instagram.com', 'instagram'],
    ['whatsapp.com/channel', 'canal'],
  ])('el enlace %s lleva el ícono %s antes del texto', (marca, red) => {
    const a = enlace(marca);
    expect(a).toContain(`<IconoRed red="${red}" />`);
    expect(a).toMatch(/class="[^"]*\bitems-center\b[^"]*\bgap-2\b/);
  });

  it('WhatsApp conserva data-bl="cotizar" y data-astro-reload', () => {
    const a = enlace('data-bl="cotizar"');
    expect(a).toContain('data-bl="cotizar"');
    expect(a).toContain('data-astro-reload');
  });

  it('el texto visible no cambia', () => {
    expect(enlace('data-bl="cotizar"')).toMatch(/>WhatsApp<\/a>/);
    expect(enlace('instagram.com')).toMatch(/>Instagram<\/a>/);
    expect(enlace('whatsapp.com/channel')).toMatch(/>Canal de WhatsApp<\/a>/);
  });
});

describe('IconoRed', () => {
  it('es decorativo y hereda el color', () => {
    expect(icono).toContain('aria-hidden="true"');
    expect(icono).toContain('currentColor');
    expect(icono).toContain('width="18"');
  });
});
