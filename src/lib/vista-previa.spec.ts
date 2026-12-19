/**
 * VISTA PREVIA AL COMPARTIR (2026-12-19). Las fichas, categorías y colecciones se arman en
 * el navegador, así que su HTML decía «Banano Lab» y nada más: WhatsApp y Google no
 * ejecutan JS. Una Pages Function reescribe el `<head>` de la página fija con el dato real.
 *
 * Acá se prueba TODO lo que no necesita el runtime de Cloudflare: qué dirección es qué,
 * qué etiquetas salen, y —lo que más importa— que ante cualquier duda se sirva la página
 * fija TAL CUAL. `HTMLRewriter` no existe en node: esa parte se inyecta.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import {
  CABECERAS_DE_SEGURIDAD,
  atender,
  jsonLdSeguro,
  metaDeCategoria,
  metaDeColeccion,
  metaDeProducto,
  paginaDeRuta,
  reescrituras,
  type Entorno,
} from './vista-previa';

const ORIGEN = 'https://bananolab-3d.com';
const PRODUCTO = {
  slug: 'llavero',
  name: 'Llavero con logo',
  priceUsd: 1.5,
  minQty: 1,
  summary: 'Llavero impreso en 3D con el logo de tu negocio.',
  description: 'Texto largo.',
  material: 'PLA',
  images: [{ url: 'https://fotos.bananolab-3d.com/org/store/p1/a.png' }],
};

describe('paginaDeRuta', () => {
  it.each([
    ['/producto/llavero/', { tipo: 'producto', slug: 'llavero' }],
    ['/producto/llavero', { tipo: 'producto', slug: 'llavero' }],
    ['/tienda/navidad/', { tipo: 'categoria', cat: 'navidad', sub: null }],
    ['/tienda/navidad/arboles', { tipo: 'categoria', cat: 'navidad', sub: 'arboles' }],
    ['/coleccion/regalos/', { tipo: 'coleccion', slug: 'regalos' }],
  ])('%s', (ruta, esperado) => {
    expect(paginaDeRuta(ruta)).toEqual(esperado);
  });

  it.each(['/', '/tienda/', '/tienda', '/impresion-3d/', '/404', '/_astro/x.js', '/producto/', '/producto/a/b/', '/tienda/a/b/c/', '/coleccion/'])(
    '%s NO es de la Function: se deja pasar',
    (ruta) => {
      expect(paginaDeRuta(ruta)).toBeNull();
    },
  );

  it('decodifica el slug y descarta uno mal codificado', () => {
    expect(paginaDeRuta('/producto/ni%C3%B1o/')).toEqual({ tipo: 'producto', slug: 'niño' });
    expect(paginaDeRuta('/producto/%E0%A4%A/')).toBeNull();
  });
});

describe('metaDeProducto', () => {
  it('título, resumen, canónica de la ficha, su foto y JSON-LD Product', () => {
    const meta = metaDeProducto(PRODUCTO, ORIGEN);
    expect(meta.titulo).toBe('Llavero con logo — Banano Lab');
    expect(meta.descripcion).toBe('Llavero impreso en 3D con el logo de tu negocio.');
    expect(meta.canonica).toBe('https://bananolab-3d.com/producto/llavero/');
    expect(meta.imagen).toBe('https://fotos.bananolab-3d.com/org/store/p1/a.png');
    expect(meta.tipoOg).toBe('product');
    expect(meta.jsonLd).toMatchObject({
      '@type': 'Product',
      name: 'Llavero con logo',
      material: 'PLA',
      offers: { price: '1.50', priceCurrency: 'USD', url: 'https://bananolab-3d.com/producto/llavero/' },
    });
  });

  it('sin resumen usa la descripción, recortada en una palabra entera', () => {
    // «palabras » mide 9: el corte en 159 cae a media palabra (con 8 caía justo en un espacio).
    const larga = 'palabras '.repeat(40).trim();
    const meta = metaDeProducto({ ...PRODUCTO, summary: null, description: larga }, ORIGEN);
    expect(meta.descripcion?.length).toBeLessThanOrEqual(160);
    expect(meta.descripcion?.endsWith('palabras…')).toBe(true);
  });

  it('sin foto no inventa una: la imagen queda sin tocar', () => {
    const meta = metaDeProducto({ ...PRODUCTO, images: [] }, ORIGEN);
    expect(meta.imagen).toBeNull();
    expect('image' in (meta.jsonLd as object)).toBe(false);
  });
});

describe('metaDeCategoria y metaDeColeccion', () => {
  const categorias = [
    { slug: 'navidad', name: 'Navidad', parentSlug: null },
    { slug: 'arboles', name: 'Árboles', parentSlug: 'navidad' },
  ];

  it('nombra la categoría y su canónica', () => {
    const meta = metaDeCategoria(categorias, 'navidad', null, ORIGEN);
    expect(meta?.titulo).toBe('Navidad — Banano Lab');
    expect(meta?.canonica).toBe('https://bananolab-3d.com/tienda/navidad/');
  });

  it('la subcategoría tiene que ser HIJA de esa madre', () => {
    expect(metaDeCategoria(categorias, 'navidad', 'arboles', ORIGEN)?.titulo).toBe('Árboles — Banano Lab');
    expect(metaDeCategoria(categorias, 'arboles', 'navidad', ORIGEN)).toBeNull();
  });

  it('una categoría que no existe no afirma nada', () => {
    expect(metaDeCategoria(categorias, 'no-existe', null, ORIGEN)).toBeNull();
  });

  it('la colección usa su título, su subtítulo y la foto del primer producto', () => {
    const meta = metaDeColeccion(
      { slug: 'regalos', titulo: 'Regalos', subtitulo: 'Para toda ocasión', productos: [PRODUCTO] },
      ORIGEN,
    );
    expect(meta.titulo).toBe('Regalos — Banano Lab');
    expect(meta.descripcion).toBe('Para toda ocasión');
    expect(meta.canonica).toBe('https://bananolab-3d.com/coleccion/regalos/');
    expect(meta.imagen).toBe(PRODUCTO.images[0].url);
  });
});

describe('reescrituras', () => {
  const meta = metaDeProducto(PRODUCTO, ORIGEN);

  it('toca título, descripción, canónica, og:* y QUITA el noindex', () => {
    const r = reescrituras(meta);
    const de = (selector: string) => r.find((x) => x.selector === selector);
    expect(de('title')).toEqual({ selector: 'title', texto: 'Llavero con logo — Banano Lab' });
    expect(de('meta[name="description"]')?.atributo).toEqual(['content', meta.descripcion]);
    expect(de('link[rel="canonical"]')?.atributo).toEqual(['href', meta.canonica]);
    expect(de('meta[property="og:url"]')?.atributo).toEqual(['content', meta.canonica]);
    expect(de('meta[property="og:title"]')?.atributo).toEqual(['content', meta.titulo]);
    expect(de('meta[property="og:image"]')?.atributo).toEqual(['content', meta.imagen]);
    expect(de('meta[property="og:type"]')?.atributo).toEqual(['content', 'product']);
    expect(de('meta[name="robots"]')).toEqual({ selector: 'meta[name="robots"]', quitar: true });
  });

  it('sin imagen propia NO pisa la de marca que ya trae la página', () => {
    const r = reescrituras({ ...meta, imagen: null });
    expect(r.some((x) => x.selector === 'meta[property="og:image"]')).toBe(false);
  });
});

describe('jsonLdSeguro', () => {
  it('escapa «<»: un </script> en un texto del dueño no cierra la etiqueta', () => {
    const texto = jsonLdSeguro({ name: '</script><script>alert(1)</script>' });
    expect(texto).not.toContain('<');
    expect(JSON.parse(texto).name).toBe('</script><script>alert(1)</script>');
  });
});

describe('CABECERAS_DE_SEGURIDAD', () => {
  it('son EXACTAMENTE las del bloque /* de public/_headers (Pages no las aplica a una Function)', () => {
    const lineas = readFileSync(resolve(__dirname, '..', '..', 'public', '_headers'), 'utf8').split(/\r?\n/);
    const desde = lineas.findIndex((l) => l.trim() === '/*');
    const delArchivo: Record<string, string> = {};
    for (const l of lineas.slice(desde + 1)) {
      if (!l.startsWith('  ')) break;
      const i = l.indexOf(':');
      delArchivo[l.slice(0, i).trim()] = l.slice(i + 1).trim();
    }
    expect(Object.keys(delArchivo).length).toBeGreaterThan(0);
    expect(CABECERAS_DE_SEGURIDAD).toEqual(delArchivo);
  });
});

/* ---------- atender: el camino entero, con el borde simulado ---------- */

const HTML = '<html><head><title>Banano Lab</title></head><body>cáscara</body></html>';
const respuestaHtml = (estado = 200) => new Response(HTML, { status: estado, headers: { 'content-type': 'text/html' } });

function entorno(sobre: Partial<Entorno> = {}): Entorno & { pedidos: string[]; activos: string[] } {
  const pedidos: string[] = [];
  const activos: string[] = [];
  return {
    pedidos,
    activos,
    api: 'https://api.example/api',
    activo: async (ruta) => {
      activos.push(ruta);
      return respuestaHtml();
    },
    pedirJson: async (url) => {
      pedidos.push(url);
      return PRODUCTO;
    },
    reescribir: (res, meta) => new Response(`REESCRITA:${meta.titulo}`, { status: res.status, headers: res.headers }),
    ...sobre,
  };
}
const pedir = (ruta: string, metodo = 'GET') => new Request(`${ORIGEN}${ruta}`, { method: metodo });

describe('atender', () => {
  it('una ficha: pide ESE producto, toma la página fija de producto y la reescribe', async () => {
    const e = entorno();
    const res = await atender(pedir('/producto/llavero/'), e);
    expect(e.pedidos).toEqual(['https://api.example/api/public/store/products/llavero']);
    expect(e.activos).toEqual(['/cascaras/producto/']);
    expect(await res.text()).toBe('REESCRITA:Llavero con logo — Banano Lab');
    expect(res.status).toBe(200);
  });

  it('una categoría y una colección toman SU página fija y SU dato', async () => {
    const cat = entorno({ pedirJson: async () => ({ categories: [{ slug: 'navidad', name: 'Navidad' }] }) });
    expect(await (await atender(pedir('/tienda/navidad/'), cat)).text()).toBe('REESCRITA:Navidad — Banano Lab');
    expect(cat.activos).toEqual(['/cascaras/categoria/']);

    const col = entorno({ pedirJson: async () => ({ slug: 'regalos', titulo: 'Regalos', subtitulo: null, productos: [] }) });
    expect(await (await atender(pedir('/coleccion/regalos/'), col)).text()).toBe('REESCRITA:Regalos — Banano Lab');
    expect(col.activos).toEqual(['/cascaras/coleccion/']);
  });

  it('toda respuesta lleva las cabeceras de seguridad, reescrita o no', async () => {
    const res = await atender(pedir('/producto/llavero/'), entorno());
    for (const [nombre, valor] of Object.entries(CABECERAS_DE_SEGURIDAD)) expect(res.headers.get(nombre)).toBe(valor);
    const sinDato = await atender(pedir('/producto/llavero/'), entorno({ pedirJson: async () => null }));
    expect(sinDato.headers.get('X-Frame-Options')).toBe('DENY');
  });

  it.each([
    ['la API falla', { pedirJson: async () => { throw new Error('caída'); } }],
    ['la API dice que no existe', { pedirJson: async () => null }],
    ['falta la dirección de la API', { api: '' }],
    ['la reescritura revienta', { reescribir: () => { throw new Error('rota'); } }],
  ] as [string, Partial<Entorno>][])('si %s, sirve la página fija TAL CUAL (nunca un error)', async (_, sobre) => {
    const res = await atender(pedir('/producto/llavero/'), entorno(sobre));
    expect(res.status).toBe(200);
    expect(await res.text()).toBe(HTML);
  });

  it('sin la dirección de la API ni siquiera pregunta', async () => {
    const e = entorno({ api: '' });
    await atender(pedir('/producto/llavero/'), e);
    expect(e.pedidos).toEqual([]);
  });

  it('si la página fija no está (no es 200), la devuelve como vino y NO la reescribe', async () => {
    const reescribir = vi.fn();
    const res = await atender(pedir('/producto/llavero/'), entorno({ activo: async () => respuestaHtml(404), reescribir }));
    expect(res.status).toBe(404);
    expect(reescribir).not.toHaveBeenCalled();
  });

  it.each(['/', '/tienda/', '/tienda', '/impresion-3d/', '/404', '/producto/a/b/'])(
    '%s se deja pasar al sitio estático SIN tocar (pide esa misma dirección)',
    async (ruta) => {
      const e = entorno();
      await atender(pedir(ruta), e);
      expect(e.activos).toEqual([ruta]);
      expect(e.pedidos).toEqual([]);
    },
  );

  it('un POST no consulta la API ni reescribe', async () => {
    const e = entorno();
    await atender(pedir('/producto/llavero/', 'POST'), e);
    expect(e.pedidos).toEqual([]);
  });
});
