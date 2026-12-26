import { describe, expect, it } from 'vitest';
import { adapt } from './producto';
import {
  destacadosDe,
  franjaDePortada,
  idsDeFranja,
  productosDePortada,
  TOPE_DESTACADOS,
  variadosDe,
  type ColeccionPortada,
} from './portada';
import { hayRecargo } from './producto';

const con = (id: string) => adapt({ slug: id, name: id, priceUsd: 10, minQty: 1, badge: 'Nuevo' });
const sin = (id: string) => adapt({ slug: id, name: id, priceUsd: 10, minQty: 1 });

describe('destacadosDe', () => {
  it('entran primero los que tienen badge, en el orden recibido', () => {
    const r = destacadosDe([sin('a'), con('b'), sin('c'), con('d')], 4);
    expect(r.map((p) => p.id)).toEqual(['b', 'd', 'a', 'c']);
  });

  it('sin ningún badge, se completa igual y no queda vacío', () => {
    expect(destacadosDe([sin('a'), sin('b')], 4).map((p) => p.id)).toEqual(['a', 'b']);
  });

  it('con más badges que lugares, corta en el tope y no repite', () => {
    const r = destacadosDe([con('a'), con('b'), con('c'), con('d'), con('e')], 4);
    expect(r.map((p) => p.id)).toEqual(['a', 'b', 'c', 'd']);
  });

  it('sin productos devuelve vacío', () => {
    expect(destacadosDe([], 4)).toEqual([]);
  });

  it('el tope de la portada son 8: dos filas de cuatro (2026-11-09)', () => {
    // Eran 4 y la portada se veía vacía. El dueño pidió el doble.
    expect(TOPE_DESTACADOS).toBe(8);
  });
});

describe('franjaDePortada', () => {
  // Con colección la franja existe siempre: el helper falla fuerte si no, en vez de ensuciar cada test con `?.`.
  const franja = (c: ColeccionPortada, tope: number) => {
    const f = franjaDePortada(c, tope);
    if (!f) throw new Error('con colección tenía que haber franja');
    return f;
  };
  const coleccion = (extra: Partial<ColeccionPortada> = {}): ColeccionPortada => ({
    slug: 'navidad-2026',
    titulo: 'Colección Navidad',
    subtitulo: 'Lo de la temporada',
    verTodo: { tipo: 'CATEGORIA', valor: 'navidad' },
    productos: [sin('x'), con('y')],
    ...extra,
  });

  it('con colección vigente usa su título y sus productos en SU orden, sin reordenar por insignia', () => {
    const f = franja(coleccion(), 8);
    expect(f.titulo).toBe('Colección Navidad');
    expect(f.subtitulo).toBe('Lo de la temporada');
    // x va antes que y aunque y tenga insignia: el orden lo fijó el dueño en el panel.
    expect(f.productos.map((p) => p.id)).toEqual(['x', 'y']);
  });

  it('corta la colección en el tope', () => {
    const f = franja(coleccion({ productos: [sin('1'), sin('2'), sin('3')] }), 2);
    expect(f.productos.map((p) => p.id)).toEqual(['1', '2']);
  });

  it('SIN colección devuelve null: la franja no se dibuja y NO cae a «Destacados»', () => {
    // Destacados es otra franja, siempre presente más abajo: caer a ella la duplicaría.
    expect(franjaDePortada(null, 8)).toBeNull();
  });

  it('con colección devuelve sus productos y su «Ver todo»', () => {
    const f = franja(coleccion(), 8);
    expect(f.productos.map((p) => p.id)).toEqual(['x', 'y']);
    expect(f.verTodoHref).toBe('/tienda/navidad/');
  });

  it('un «Ver todo» de categoría lleva a la página de esa categoría', () => {
    expect(franja(coleccion(), 8).verTodoHref).toBe('/tienda/navidad/');
  });

  it('un «Ver todo» NONE no lleva a ningún lado: sin enlace, no un enlace muerto', () => {
    const f = franja(coleccion({ verTodo: { tipo: 'NONE', valor: null } }), 8);
    expect(f.verTodoHref).toBeNull();
  });

  it('un «Ver todo» a otra colección lleva a SU página, que ahora existe', () => {
    const f = franja(coleccion({ verTodo: { tipo: 'COLECCION', valor: 'regalos' } }), 8);
    expect(f.verTodoHref).toBe('/coleccion/regalos/');
  });
});

describe('la colección y destacados no se contradicen (2026-12-19)', () => {
  // La API manda los productos de una colección en modo TARJETA, sin los recargos de las
  // opciones: el mismo árbol salía «$8.00» en la colección y «desde $8.00» en destacados.
  const deTarjeta = (id: string) => adapt({ slug: id, name: `Pieza ${id}`, priceUsd: 8, minQty: 1 });
  const completo = (id: string) =>
    adapt({
      slug: id,
      name: `Pieza ${id}`,
      priceUsd: 8,
      minQty: 1,
      optionGroups: [{ name: 'Tamaño', required: true, options: [{ value: 'Grande', priceDeltaUsd: 22 }] }],
    });
  const coleccion = (ids: string[]): ColeccionPortada => ({
    slug: 'navidad',
    titulo: 'Navidad',
    subtitulo: null,
    verTodo: { tipo: 'NONE', valor: null },
    productos: ids.map(deTarjeta),
  });

  it('la franja usa la versión COMPLETA del producto cuando la tiene (así sabe decir «desde»)', () => {
    const f = franjaDePortada(coleccion(['arbol', 'reno']), 8, [completo('arbol')]);
    expect(f?.productos.map((p) => p.id)).toEqual(['arbol', 'reno']);
    expect(hayRecargo(f!.productos[0])).toBe(true);
    // El que no está en el catálogo completo se queda como vino: no desaparece.
    expect(hayRecargo(f!.productos[1])).toBe(false);
  });

  it('sin catálogo completo la franja sale igual que siempre', () => {
    expect(franjaDePortada(coleccion(['arbol']), 8)?.productos.map((p) => p.id)).toEqual(['arbol']);
  });

  it('destacados deja afuera los que ya están en la colección, y completa con los siguientes', () => {
    const todos = ['a', 'b', 'c', 'd', 'e'].map(completo);
    const r = destacadosDe(todos, 3, idsDeFranja(franjaDePortada(coleccion(['a', 'c']), 8)));
    expect(r.map((p) => p.id)).toEqual(['b', 'd', 'e']);
  });

  it('sin colección no se excluye nada', () => {
    expect(idsDeFranja(null).size).toBe(0);
    expect(destacadosDe(['a', 'b'].map(completo), 8, idsDeFranja(null)).map((p) => p.id)).toEqual(['a', 'b']);
  });

  it('solo cuentan los que la franja MUESTRA: lo que quedó tras el tope sí puede ser destacado', () => {
    const franja = franjaDePortada(coleccion(['a', 'b', 'c']), 2);
    expect([...idsDeFranja(franja)]).toEqual(['a', 'b']);
  });
});

describe('la portada varía lo que muestra', () => {
  const de = (id: string, cat: string | null, conFoto = true) =>
    adapt({
      slug: id,
      name: id,
      priceUsd: 10,
      minQty: 1,
      category: cat ? { slug: cat, name: cat } : null,
      images: conFoto ? [{ url: `https://x/${id}.png` }] : [],
    } as Parameters<typeof adapt>[0]);
  const coleccion = (slug: string, productos: ReturnType<typeof de>[], valor: string | null = null): ColeccionPortada => ({
    slug,
    titulo: slug,
    subtitulo: null,
    verTodo: { tipo: valor ? 'CATEGORIA' : 'NONE', valor },
    productos,
  });
  const CATALOGO = [
    de('n1', 'navidad'), de('n2', 'navidad'), de('n3', 'navidad'),
    de('m1', 'marvel'), de('m2', 'marvel'), de('m3', 'marvel'),
    de('z1', 'zelda'), de('s1', null), de('s2', null), de('s3', null),
  ];
  const ids = (ps: { id: string }[]) => ps.map((p) => p.id);

  it('destacados: sin la categoría de la colección y dos por categoría como máximo', () => {
    const navidad = coleccion('navidad-2026', [CATALOGO[0]], 'navidad');
    expect(ids(variadosDe(CATALOGO, 8, navidad))).toEqual(['m1', 'm2', 'z1', 's1', 's2', 's3']);
    expect(ids(variadosDe(CATALOGO, 3, navidad))).toEqual(['m1', 'm2', 'z1']);
  });

  it('sin enlace a una categoría, la deduce si todos los productos son de la misma', () => {
    expect(ids(variadosDe(CATALOGO, 8, coleccion('x', [CATALOGO[0], CATALOGO[1]])))).not.toContain('n3');
  });

  it('una colección mezclada solo quita lo que muestra; una sin categoría no vacía nada', () => {
    expect(ids(variadosDe(CATALOGO, 8, coleccion('x', [CATALOGO[0], CATALOGO[3]])))).toEqual(
      ['n2', 'n3', 'm2', 'm3', 'z1', 's1', 's2', 's3'],
    );
    expect(ids(variadosDe(CATALOGO, 9, coleccion('x', [CATALOGO[7]])))).toEqual(['n1', 'n2', 'm1', 'm2', 'z1', 's2', 's3']);
  });

  it('junto a la mascota van los de la colección «portada», en su orden y hasta tres', () => {
    const elegidos = coleccion('portada', [de('z1', 'zelda'), de('n1', 'navidad'), de('m1', 'marvel'), de('m2', 'marvel')]);
    expect(ids(productosDePortada([coleccion('otra', [CATALOGO[1]]), elegidos], CATALOGO, null))).toEqual(['z1', 'n1', 'm1']);
  });

  it('sin esa colección (o vacía), uno por categoría, con foto y fuera de la temporada', () => {
    const navidad = coleccion('navidad-2026', [], 'navidad');
    const catalogo = [de('m0', 'marvel'), ...CATALOGO.slice(0, 7), de('c1', 'colegio', false), de('g1', 'gta')];
    for (const cs of [[], [coleccion('portada', [])]]) {
      expect(ids(productosDePortada(cs, catalogo, navidad))).toEqual(['m0', 'z1', 'g1']);
    }
  });
});
