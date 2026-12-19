/**
 * `public/_routes.json`: qué direcciones invocan una Pages Function (2026-12-19).
 *
 * ⚠️ Con una carpeta `functions/`, Pages invoca Functions en TODA petición salvo que este
 * archivo lo acote. Es la gemela de `redirects.spec.ts`: ninguna Function puede atrapar
 * `/`, `/tienda/`, `/impresion-3d/`, la 404 ni los assets.
 *
 * ⚠️ El emparejador es el de la documentación de Cloudflare (`*` = cualquier cosa, y
 * `exclude` gana sobre `include`). Si Pages emparejara distinto, esto no lo vería: lo
 * cubre la prueba en una vista previa de Pages. Por eso `atender` ADEMÁS deja pasar sin
 * tocar toda dirección que no sea suya (ver `vista-previa.spec.ts`).
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const raiz = resolve(__dirname, '..');
const rutas = JSON.parse(readFileSync(resolve(raiz, 'public', '_routes.json'), 'utf8')) as {
  version: number;
  include: string[];
  exclude: string[];
};
const aRegex = (patron: string) =>
  new RegExp(`^${patron.split('*').map((s) => s.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*')}$`);
const invoca = (ruta: string) =>
  rutas.include.some((p) => aRegex(p).test(ruta)) && !rutas.exclude.some((p) => aRegex(p).test(ruta));

describe('public/_routes.json', () => {
  it('es la versión 1 y no incluye todo el sitio', () => {
    expect(rutas.version).toBe(1);
    expect(rutas.include).not.toContain('/*');
  });

  it.each(['/producto/llavero/', '/producto/llavero', '/tienda/navidad/', '/tienda/navidad/arboles', '/coleccion/regalos/'])(
    '%s invoca la Function',
    (ruta) => {
      expect(invoca(ruta)).toBe(true);
    },
  );

  it.each([
    '/',
    '/tienda/',
    '/tienda',
    '/impresion-3d/',
    '/404',
    '/404.html',
    '/_astro/pagina.abc123.js',
    '/cascaras/producto/',
    '/og-banano-lab.png',
    '/robots.txt',
    '/sitemap-index.xml',
  ])('%s NO invoca ninguna Function', (ruta) => {
    expect(invoca(ruta)).toBe(false);
  });

  it('cada familia incluida tiene su archivo en functions/, y no hay Functions de más', () => {
    const familias = rutas.include.map((p) => p.split('/')[1]).sort();
    const carpetas = readdirSync(resolve(raiz, 'functions'), { withFileTypes: true })
      .filter((d) => d.isDirectory())
      .map((d) => d.name)
      .sort();
    expect(carpetas).toEqual(familias);
    for (const f of familias) expect(existsSync(resolve(raiz, 'functions', f, '[[ruta]].ts'))).toBe(true);
  });
});
