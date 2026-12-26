import { describe, expect, it } from 'vitest';
import { adapt, type ProductoApi } from './producto';
import { POR_TANDA, indiceDeCategoria, rutaDeCategoria } from './paginacion';

const prod = (slug: string, extra: Partial<ProductoApi> = {}) =>
  adapt({ slug, name: slug, priceUsd: 10, minQty: 1, ...extra });

const completo = prod('copa', {
  priceUsd: 24,
  material: 'PLA',
  description: 'Una descripción larga '.repeat(30),
  category: { slug: 'llaveros', name: 'Llaveros' },
  image: { url: 'https://fotos.bananolab-3d.com/copa.jpg', alt: 'Copa', width: 600, height: 600 },
  colors: [{ value: 'Rojo', swatchHex: '#f00' }],
});

describe('índice de categoría', () => {
  it('trae lo que los controles y el carrito necesitan, y nada más', () => {
    const [e] = indiceDeCategoria([completo]);
    expect(Object.keys(e).sort()).toEqual([
      'badge', 'compareAt', 'conOpciones', 'custom', 'desde', 'id', 'image', 'minQty', 'name', 'nuevo', 'price',
      'priceTiers', 'requiresOptions',
    ]);
    // `colors` se sacó con el filtro de color (2026-11-26): su único lector.
    for (const prohibido of ['desc', 'description', 'specs', 'optionGroups', 'images', 'summary', 'colors']) {
      expect(e).not.toHaveProperty(prohibido);
    }
    expect(e).toEqual({
      id: 'copa', name: 'copa', price: 24, image: completo.image,
      priceTiers: [], minQty: 1, requiresOptions: false, conOpciones: false, badge: null, nuevo: false,
      compareAt: null, desde: false, custom: false,
    });
  });

  it('«Nuevo» viaja en el índice: filtrar u ordenar no se la quita al producto', () => {
    // El 2026-11-08 `nuevo` quedó fuera del índice y la tarjeta del índice leía
    // `e.nuevo` → undefined: la insignia desaparecía al tocar cualquier filtro (hoy:
    // al buscar u ordenar).
    expect(indiceDeCategoria([prod('recien', { nuevo: true })])[0].nuevo).toBe(true);
    expect(indiceDeCategoria([prod('viejo')])[0].nuevo).toBe(false);
  });

  it('la insignia y el precio de lista viajan en el índice (ordenar no las quita)', () => {
    const [e] = indiceDeCategoria([prod('oferta', { priceUsd: 8, compareAtUsd: 10, badge: 'Nuevo' })]);
    expect(e.badge).toBe('Nuevo');
    expect(e.compareAt).toBe(10);
  });

  it('«personalizable» viaja en el índice (lo lee el filtro y la insignia de TarjetaIndice)', () => {
    expect(indiceDeCategoria([prod('nombre', { custom: true })])[0].custom).toBe(true);
    expect(indiceDeCategoria([prod('liso')])[0].custom).toBe(false);
  });

  it('un producto sin foto queda con image null, no undefined', () => {
    expect(indiceDeCategoria([prod('sin-foto')])[0].image).toBeNull();
  });

  it('conserva el orden de la API', () => {
    expect(indiceDeCategoria([prod('b'), prod('a')]).map((e) => e.id)).toEqual(['b', 'a']);
  });

  it('cada entrada pesa poco: mil productos no reintroducen los megas', () => {
    const peso = JSON.stringify(indiceDeCategoria([completo])[0]).length;
    expect(peso).toBeLessThan(330);
  });
});

describe('rutas', () => {
  it('POR_TANDA son 24', () => {
    expect(POR_TANDA).toBe(24);
  });

  it('rutaDeCategoria arma /tienda/<cat>/ y /tienda/<cat>/<sub>/', () => {
    expect(rutaDeCategoria('llaveros')).toBe('/tienda/llaveros/');
    expect(rutaDeCategoria('llaveros', null)).toBe('/tienda/llaveros/');
    expect(rutaDeCategoria('llaveros', 'con-logo')).toBe('/tienda/llaveros/con-logo/');
  });

});

import { SLUG_SIN_CATEGORIA, listadoGeneral, raicesConProductos, listadosDe, rutasDeListados, rutaDeSlug } from './paginacion';

describe('listados por categoría', () => {
  const cats = [
    { slug: 'llaveros', nombre: 'Llaveros', parentSlug: null },
    { slug: 'mundial', nombre: 'Mundial', parentSlug: 'llaveros' },
    { slug: 'vacia', nombre: 'Vacía', parentSlug: null },
  ];
  const en = (slug: string, cat: string) => prod(slug, { category: { slug: cat, name: cat } });
  const productos = [en('a', 'llaveros'), en('b', 'mundial'), en('c', 'mundial')];

  it('la madre incluye los productos de sus hijas; la hija, solo los suyos; la vacía no existe', () => {
    const l = listadosDe(cats, productos);
    expect(l.map((x) => [x.cat, x.sub, x.productos.length])).toEqual([
      ['llaveros', null, 3],
      ['llaveros', 'mundial', 2],
    ]);
    expect(l[0].hijas).toEqual([{ slug: 'mundial', nombre: 'Mundial', n: 2 }]);
  });

  it('rutaDeSlug manda las hijas bajo su madre', () => {
    expect(rutaDeSlug('mundial', cats)).toBe('/tienda/llaveros/mundial/');
    expect(rutaDeSlug('llaveros', cats)).toBe('/tienda/llaveros/');
  });
});

describe('productos sin categoría', () => {
  const cats = [{ slug: 'llaveros', nombre: 'Llaveros', parentSlug: null }];
  const en = (slug: string, cat?: string) =>
    prod(slug, cat ? { category: { slug: cat, name: cat } } : {});

  it('tienen su propio listado, y las demás categorías no los pierden', () => {
    const l = listadosDe(cats, [en('a', 'llaveros'), en('b'), en('c', 'borrada')]);
    expect(l.map((x) => [x.cat, x.productos.map((p) => p.id)])).toEqual([
      ['llaveros', ['a']],
      [SLUG_SIN_CATEGORIA, ['b', 'c']],
    ]);
  });

  it('si no hay huérfanos, el listado no existe', () => {
    expect(listadosDe(cats, [en('a', 'llaveros')]).map((x) => x.cat)).toEqual(['llaveros']);
  });

  it('el listado de huérfanos está marcado y NO entra en las raíces del pie', () => {
    const productos = [en('a', 'llaveros'), en('b')];
    const l = listadosDe(cats, productos);
    expect(l.map((x) => [x.cat, x.sinCategoria])).toEqual([['llaveros', false], [SLUG_SIN_CATEGORIA, true]]);
    expect(raicesConProductos(cats, productos).map((r) => r.slug)).toEqual(['llaveros']);
  });

  it('pero SÍ se ven en el catálogo general de /tienda/, que los incluye', () => {
    expect(listadoGeneral([en('a', 'llaveros'), en('b'), en('c', 'borrada')]).productos.map((p) => p.id)).toEqual([
      'a', 'b', 'c',
    ]);
  });

  it('una categoría real con ese slug ROMPE el build, con un mensaje que dice qué hacer', () => {
    const choque = [...cats, { slug: SLUG_SIN_CATEGORIA, nombre: 'Sin categoría', parentSlug: null }];
    expect(() => listadosDe(choque, [en('a', 'llaveros')])).toThrow(/sin-categoria.*Cámbiale el enlace/);
  });
});

describe('catálogo general', () => {
  it('lleva TODOS los productos en el orden de la API', () => {
    const muchos = Array.from({ length: POR_TANDA * 2 + 1 }, (_, i) => prod(`p${i}`));
    const g = listadoGeneral(muchos);
    expect(g.cat).toBeNull();
    expect(g.sub).toBeNull();
    expect(g.productos.map((p) => p.id)).toEqual(muchos.map((p) => p.id));
  });

  it('sin productos es un listado vacío (no rompe)', () => {
    expect(listadoGeneral([])).toEqual({ cat: null, sub: null, productos: [] });
  });

  it('no comparte la lista que recibe (rederivarlo no muta el catálogo)', () => {
    const lista = [prod('a')];
    expect(listadoGeneral(lista).productos).not.toBe(lista);
  });
});

describe('el slug `pagina` ya no está reservado (2026-11-30)', () => {
  const en = (slug: string, cat: string) => prod(slug, { category: { slug: cat, name: cat } });

  it('una categoría `pagina` es una categoría más: el paginado que la tapaba se quitó', () => {
    const cats = [{ slug: 'pagina', nombre: 'Página', parentSlug: null }];
    expect(listadosDe(cats, [en('a', 'pagina')]).map((l) => l.cat)).toEqual(['pagina']);
  });
});

describe('mapa slug → ruta', () => {
  it('las hijas cuelgan de su madre y los huérfanos tienen la suya', () => {
    const cats = [
      { slug: 'llaveros', nombre: 'Llaveros', parentSlug: null },
      { slug: 'mundial', nombre: 'Mundial', parentSlug: 'llaveros' },
    ];
    const en = (slug: string, cat?: string) => prod(slug, cat ? { category: { slug: cat, name: cat } } : {});
    const rutas = rutasDeListados(listadosDe(cats, [en('a', 'mundial'), en('b')]));
    expect(rutas).toEqual({
      llaveros: '/tienda/llaveros/',
      mundial: '/tienda/llaveros/mundial/',
      'sin-categoria': '/tienda/sin-categoria/',
    });
  });
});
