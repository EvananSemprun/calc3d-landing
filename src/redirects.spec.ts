/**
 * `public/_redirects`: qué direcciones van a las páginas fijas (2026-12-10).
 *
 * ⚠️ **Cloudflare Pages aplica `_redirects` ANTES que los archivos.** El 2026-11-08 una
 * regla `/producto/* -> /p/ 200` tapó en producción TODAS las fichas que existían. Por eso
 * lo que más importa acá es la otra mitad: que ninguna regla atrape una página estática
 * que sigue existiendo (`/`, `/tienda/`, `/impresion-3d/`, los assets).
 *
 * ⚠️ **El límite de este test**: interpreta las reglas con un emparejador escrito acá
 * (`:x` = un segmento, `*` = cualquier cosa), que es como lo documenta Cloudflare. Si
 * Pages emparejara distinto, esto no lo vería: lo cubre la prueba en una vista previa de
 * Pages antes de pasar a `main` (`astro preview` no lee `_redirects`).
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const reglas = readFileSync(resolve(__dirname, '..', 'public', '_redirects'), 'utf8')
  .split(/\r?\n/)
  .map((l) => l.trim())
  .filter((l) => l && !l.startsWith('#'))
  .map((l) => {
    const [desde, hacia, estado] = l.split(/\s+/);
    const patron = desde
      .split('/')
      .map((seg) => (seg.startsWith(':') ? '[^/]+' : seg === '*' ? '.*' : seg.replace(/[.+?^${}()|[\]\\]/g, '\\$&')))
      .join('/');
    return { re: new RegExp(`^${patron}$`), hacia, estado };
  });

/** La primera regla que atrapa la dirección, como hace Pages. */
const destino = (ruta: string) => {
  const r = reglas.find((x) => x.re.test(ruta));
  return r ? `${r.hacia} ${r.estado}` : null;
};

describe('public/_redirects', () => {
  it.each([
    '/tienda/navidad/',
    '/tienda/navidad',
    '/tienda/navidad/arboles/',
    '/tienda/navidad/arboles',
    '/tienda/sin-categoria/',
  ])('%s va a la página de categoría', (ruta) => {
    expect(destino(ruta)).toBe('/cascaras/categoria/ 200');
  });

  it.each(['/producto/llavero/', '/producto/llavero'])('%s va a la página de ficha', (ruta) => {
    expect(destino(ruta)).toBe('/cascaras/producto/ 200');
  });

  it.each(['/coleccion/navidad/', '/coleccion/navidad'])('%s va a la página de colección', (ruta) => {
    expect(destino(ruta)).toBe('/cascaras/coleccion/ 200');
  });

  it.each([
    '/',
    '/tienda/',
    '/tienda',
    '/impresion-3d/',
    '/404.html',
    '/_astro/Catalogo.abc123.js',
    '/sitemap-index.xml',
    '/robots.txt',
    '/cascaras/categoria/',
    '/producto/',
  ])('%s NO lo atrapa ninguna regla: es una página o un archivo real', (ruta) => {
    expect(destino(ruta)).toBeNull();
  });

  it('tres niveles bajo /tienda/ no son una categoría: dan la 404 de verdad', () => {
    expect(destino('/tienda/a/b/c/')).toBeNull();
  });
});
