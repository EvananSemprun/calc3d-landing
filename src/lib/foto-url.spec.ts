/**
 * EL PESO DE LAS FOTOS (2026-12-19, decisión D3 = A): Cloudflare las achica al vuelo.
 *
 * ⚠️ Lo que más importa acá es lo que NO pasa: con la variable vacía —el estado por
 * defecto— no sale ni una dirección `/cdn-cgi/image/`. Si salieran antes de que el dueño
 * active Transformations en Cloudflare, TODAS las fotos de la tienda darían 404.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ANCHOS_DE_FOTO, TAMANOS, fotoAchicada, srcsetDeFoto } from './foto-url';

const HOST = 'fotos.bananolab-3d.com';
const FOTO = `https://${HOST}/org1/store/p1/reno.png`;
const achicada = (ancho: number) =>
  `https://${HOST}/cdn-cgi/image/width=${ancho},format=auto,onerror=redirect/org1/store/p1/reno.png`;

describe('fotoAchicada', () => {
  it('arma la dirección de Cloudflare con el ancho, el formato automático y el respaldo', () => {
    expect(fotoAchicada(FOTO, 800, HOST)).toBe(achicada(800));
  });

  it('SIN la variable devuelve la foto tal cual', () => {
    expect(fotoAchicada(FOTO, 800, '')).toBe(FOTO);
  });

  it.each([
    ['otro dominio', 'https://pub-abc.r2.dev/org1/store/p1/reno.png'],
    ['la API local', 'http://localhost:3001/reno.png'],
    ['una ruta del propio sitio', '/og-banano-lab.png'],
    ['un blob del navegador', 'blob:https://bananolab-3d.com/1234'],
    ['un SVG', `https://${HOST}/org1/logo.svg`],
    ['un GIF (perdería la animación)', `https://${HOST}/org1/anim.GIF`],
    ['una que ya está achicada', achicada(400)],
    ['el mismo dominio sin https', `http://${HOST}/org1/store/p1/reno.png`],
  ])('no toca %s', (_, src) => {
    expect(fotoAchicada(src, 800, HOST)).toBe(src);
  });

  it('un ancho que no está en la lista sube al siguiente permitido (no crea variantes sueltas)', () => {
    expect(fotoAchicada(FOTO, 500, HOST)).toBe(achicada(800));
    expect(fotoAchicada(FOTO, 1, HOST)).toBe(achicada(ANCHOS_DE_FOTO[0]));
    expect(fotoAchicada(FOTO, 99999, HOST)).toBe(achicada(ANCHOS_DE_FOTO[ANCHOS_DE_FOTO.length - 1]));
  });

  it('conserva la consulta de la dirección original', () => {
    expect(fotoAchicada(`${FOTO}?v=2`, 400, HOST)).toBe(`${achicada(400)}?v=2`);
  });
});

describe('srcsetDeFoto', () => {
  it('ofrece los anchos de la lista, y SOLO esos', () => {
    expect(ANCHOS_DE_FOTO).toEqual([400, 800, 1200]);
    expect(srcsetDeFoto(FOTO, HOST)).toBe(`${achicada(400)} 400w, ${achicada(800)} 800w, ${achicada(1200)} 1200w`);
  });

  it('sin la variable, o con una foto que no se achica, no hay srcset', () => {
    expect(srcsetDeFoto(FOTO, '')).toBeUndefined();
    expect(srcsetDeFoto('/og-banano-lab.png', HOST)).toBeUndefined();
  });
});

describe('las dos tarjetas de producto piden la foto igual', () => {
  // TarjetaProducto y TarjetaIndice tienen que dibujar lo mismo: si una pide otro tamaño,
  // la misma foto se descarga dos veces al pasar del índice al catálogo completo.
  it.each(['TarjetaProducto.tsx', 'TarjetaIndice.tsx'])('%s usa TAMANOS.tarjeta', (archivo) => {
    const codigo = readFileSync(resolve(__dirname, '..', 'components', 'catalogo', archivo), 'utf8');
    expect(codigo).toContain('sizes={TAMANOS.tarjeta}');
    expect(TAMANOS.tarjeta).toMatch(/vw/);
  });
});
