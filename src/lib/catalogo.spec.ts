import { describe, expect, it } from 'vitest';
import { adapt, type ProductoApi } from './producto';
import * as catalogo from './catalogo';
import {
  aplicar,
  ESTADO_INICIAL,
  estadoDesdeUrl,
  etiquetaDeVista,
  FILTROS,
  filtrarPorAtributo,
  filtrarPorNombre,
  GRUPOS_DE_VISTA,
  hayBusqueda,
  hrefConBusqueda,
  ORDENES,
  ordenar,
  sincronizarUrl,
  vistaDeListado,
} from './catalogo';
import { POR_TANDA } from './paginacion';

const prod = (slug: string, extra: Partial<ProductoApi> = {}) =>
  adapt({ slug, name: slug, priceUsd: 10, minQty: 1, ...extra });

const conNombre = (id: string, name: string, price = 10, badge: string | null = null) => ({
  id,
  name,
  price,
  badge,
  custom: false,
  priceTiers: [],
});

describe('buscador por nombre', () => {
  const lista = [
    conNombre('corazon', 'Llavero Corazón'),
    conNombre('arbol', 'Árbol de Navidad con nombres'),
    conNombre('soporte', 'Soporte de celular'),
    conNombre('taza', 'Porta TAZA'),
  ];
  const ids = (q: string) => filtrarPorNombre(lista, q).map((p) => p.id);

  it('no distingue tildes en ninguno de los dos lados', () => {
    expect(ids('corazon')).toEqual(['corazon']);
    expect(ids('arbol')).toEqual(['arbol']);
    expect(ids('ÁRBOL')).toEqual(['arbol']);
    expect(ids('corazón')).toEqual(['corazon']);
  });

  it('no distingue mayúsculas', () => {
    expect(ids('taza')).toEqual(['taza']);
    expect(ids('LLAVERO')).toEqual(['corazon']);
  });

  it('con varias palabras exige TODAS, en cualquier orden', () => {
    expect(ids('navidad arbol')).toEqual(['arbol']);
    expect(ids('arbol taza')).toEqual([]);
  });

  it('las palabras de relleno no se exigen, como en el buscador de la portada', () => {
    // «de» no está en «Porta TAZA», pero no cuenta: alcanza con «celular».
    expect(ids('soporte de celular')).toEqual(['soporte']);
  });

  it('busca por pedazo de palabra (se escribe y filtra en el acto)', () => {
    expect(ids('llav')).toEqual(['corazon']);
  });

  it('una consulta vacía o de puros signos devuelve todo, sin mutar', () => {
    expect(ids('')).toEqual(['corazon', 'arbol', 'soporte', 'taza']);
    expect(ids('   ')).toHaveLength(4);
    expect(ids(' ¿? ')).toHaveLength(4);
    expect(filtrarPorNombre(lista, '')).not.toBe(lista);
  });

  it('mira el NOMBRE, no otra cosa', () => {
    expect(ids('navidad')).toEqual(['arbol']);
    expect(ids('arbol-que-no-existe')).toEqual([]);
  });
});

describe('orden', () => {
  const lista = [
    conNombre('a', 'a', 10),
    conNombre('b', 'b', 5, 'Oferta'),
    conNombre('c', 'c', 10),
    conNombre('d', 'd', 5),
    conNombre('e', 'e', 20, 'Nuevo'),
  ];
  const ids = (orden: catalogo.Orden) => ordenar(lista, orden).map((p) => p.id);

  it('los órdenes son los tres que pidió el dueño, con Destacados primero', () => {
    expect(ORDENES.map((o) => [o.valor, o.etiqueta])).toEqual([
      ['destacados', 'Destacados'],
      ['precio-asc', 'Precio: de menor a mayor'],
      ['precio-desc', 'Precio: de mayor a menor'],
    ]);
    expect(ESTADO_INICIAL).toEqual({ q: '', vista: 'destacados' });
  });

  it('el selector tiene DOS grupos con rótulo: Ordenar y Mostrar solo (2026-11-27)', () => {
    expect(GRUPOS_DE_VISTA.map((g) => [g.rotulo, g.opciones.map((o) => o.etiqueta)])).toEqual([
      ['Ordenar', ['Destacados', 'Precio: de menor a mayor', 'Precio: de mayor a menor']],
      ['Mostrar solo', ['Personalizables', 'Con precio al mayor']],
    ]);
    expect(FILTROS.map((f) => f.valor)).toEqual(['personalizables', 'al-mayor']);
    expect(etiquetaDeVista('al-mayor')).toBe('Con precio al mayor');
    expect(etiquetaDeVista('precio-asc')).toBe('Precio: de menor a mayor');
  });

  it('destacados = primero los que tienen insignia, después el resto, estable', () => {
    expect(ids('destacados')).toEqual(['b', 'e', 'a', 'c', 'd']);
  });

  it('precio menor y mayor son estables ante un empate (manda el orden de entrada)', () => {
    expect(ids('precio-asc')).toEqual(['b', 'd', 'a', 'c', 'e']);
    expect(ids('precio-desc')).toEqual(['e', 'a', 'c', 'b', 'd']);
  });

  it('no muta la lista original', () => {
    ordenar(lista, 'precio-asc');
    expect(lista.map((p) => p.id)).toEqual(['a', 'b', 'c', 'd', 'e']);
  });

  it('aplicar = buscar y después ordenar', () => {
    const r = aplicar(
      [conNombre('x', 'Taza grande', 30), conNombre('y', 'Llavero', 1), conNombre('z', 'Taza chica', 3)],
      { q: 'taza', vista: 'precio-asc' },
    );
    expect(r.map((p) => p.id)).toEqual(['z', 'x']);
  });
});

describe('filtros «Mostrar solo» (2026-11-27)', () => {
  const tramo = [{ minQty: 10, unitPriceUsd: 1 }];
  const con = (id: string, name: string, extra: { custom?: boolean; priceTiers?: { minQty: number; unitPriceUsd: number }[]; price?: number; badge?: string | null } = {}) => ({
    id,
    name,
    price: extra.price ?? 10,
    badge: extra.badge ?? null,
    custom: extra.custom ?? false,
    priceTiers: extra.priceTiers ?? [],
  });
  const lista = [
    con('liso', 'Llavero liso', { price: 2 }),
    con('nombre', 'Llavero con nombre', { custom: true, price: 5 }),
    con('lapiz', 'Identificador para lápices', { priceTiers: tramo, price: 1 }),
    con('adorno', 'Adorno con nombre', { custom: true, priceTiers: tramo, price: 3, badge: 'Nuevo' }),
  ];
  const ids = (xs: { id: string }[]) => xs.map((x) => x.id);

  it('«Personalizables» deja solo los custom', () => {
    expect(ids(filtrarPorAtributo(lista, 'personalizables'))).toEqual(['nombre', 'adorno']);
  });

  it('«Con precio al mayor» deja solo los que tienen algún tramo', () => {
    expect(ids(filtrarPorAtributo(lista, 'al-mayor'))).toEqual(['lapiz', 'adorno']);
  });

  it('sin tramos (lista vacía, null o ausente) no es «al mayor»', () => {
    const raros = [
      { ...con('a', 'a'), priceTiers: [] },
      { ...con('b', 'b'), priceTiers: null },
      { id: 'c', name: 'c', price: 1, custom: false },
    ];
    expect(filtrarPorAtributo(raros, 'al-mayor')).toEqual([]);
  });

  it('se combina con la búsqueda y muestra en orden «Destacados»', () => {
    expect(ids(aplicar(lista, { q: 'nombre', vista: 'personalizables' }))).toEqual(['adorno', 'nombre']);
    expect(ids(aplicar(lista, { q: 'llavero', vista: 'al-mayor' }))).toEqual([]);
    expect(ids(aplicar(lista, { q: '', vista: 'al-mayor' }))).toEqual(['adorno', 'lapiz']);
  });

  it('no muta la lista', () => {
    aplicar(lista, { q: '', vista: 'personalizables' });
    expect(ids(lista)).toEqual(['liso', 'nombre', 'lapiz', 'adorno']);
  });
});

describe('hayBusqueda', () => {
  it('lo por defecto no es una búsqueda (se ve la página estática del build)', () => {
    expect(hayBusqueda(ESTADO_INICIAL)).toBe(false);
    expect(hayBusqueda({ q: '   ', vista: 'destacados' })).toBe(false);
  });

  it('escribir algo u ordenar distinto, sí', () => {
    expect(hayBusqueda({ q: 'taza', vista: 'destacados' })).toBe(true);
    expect(hayBusqueda({ q: '', vista: 'precio-asc' })).toBe(true);
  });

  it('un filtro también (la isla pasa a trabajar sobre el índice)', () => {
    expect(hayBusqueda({ q: '', vista: 'personalizables' })).toBe(true);
    expect(hayBusqueda({ q: '', vista: 'al-mayor' })).toBe(true);
  });
});

describe('URL compartible', () => {
  it('restaura la búsqueda y el orden', () => {
    expect(estadoDesdeUrl('?q=taza%20roja&orden=precio-desc')).toEqual({ q: 'taza roja', vista: 'precio-desc' });
  });

  it('un orden desconocido se ignora, sin romper', () => {
    expect(estadoDesdeUrl('?orden=raro')).toEqual(ESTADO_INICIAL);
    expect(estadoDesdeUrl('?orden=name')).toEqual(ESTADO_INICIAL);
  });

  it('los links con ?orden= de antes del 2026-11-27 siguen valiendo', () => {
    expect(estadoDesdeUrl('?orden=precio-asc')).toEqual({ q: '', vista: 'precio-asc' });
    expect(estadoDesdeUrl('?orden=precio-desc')).toEqual({ q: '', vista: 'precio-desc' });
  });

  it('los filtros viajan en ?solo=; si vienen orden Y solo, gana solo', () => {
    expect(estadoDesdeUrl('?solo=personalizables')).toEqual({ q: '', vista: 'personalizables' });
    expect(estadoDesdeUrl('?q=taza&solo=al-mayor')).toEqual({ q: 'taza', vista: 'al-mayor' });
    expect(estadoDesdeUrl('?orden=precio-desc&solo=al-mayor')).toEqual({ q: '', vista: 'al-mayor' });
  });

  it('un solo desconocido se ignora (y no tapa al orden válido)', () => {
    expect(estadoDesdeUrl('?solo=raro')).toEqual(ESTADO_INICIAL);
    expect(estadoDesdeUrl('?solo=raro&orden=precio-asc')).toEqual({ q: '', vista: 'precio-asc' });
    // Un orden en `solo` o un filtro en `orden` no valen: cada uno en su parámetro.
    expect(estadoDesdeUrl('?solo=precio-asc')).toEqual(ESTADO_INICIAL);
    expect(estadoDesdeUrl('?orden=personalizables')).toEqual(ESTADO_INICIAL);
  });

  it('sincronizarUrl escribe el filtro en ?solo= y BORRA el orden (y al revés)', () => {
    expect(sincronizarUrl('http://x/tienda/?orden=precio-asc', { q: '', vista: 'al-mayor' })).toBe('http://x/tienda/?solo=al-mayor');
    expect(sincronizarUrl('http://x/tienda/?solo=al-mayor', { q: '', vista: 'precio-desc' })).toBe('http://x/tienda/?orden=precio-desc');
    expect(sincronizarUrl('http://x/tienda/?solo=al-mayor', ESTADO_INICIAL)).toBe('http://x/tienda/');
  });

  it('los parámetros de los filtros viejos se ignoran', () => {
    expect(estadoDesdeUrl('?col=Rojo&max=5&sort=price-asc&cat=x&mat=pla')).toEqual(ESTADO_INICIAL);
  });

  it('sin parámetros, el estado inicial', () => {
    expect(estadoDesdeUrl('')).toEqual(ESTADO_INICIAL);
  });

  it('sincronizarUrl no escribe lo por defecto (q vacía, destacados)', () => {
    expect(sincronizarUrl('http://x/tienda/?q=a&orden=precio-asc', ESTADO_INICIAL)).toBe('http://x/tienda/');
    expect(sincronizarUrl('http://x/tienda/', { q: '  ', vista: 'destacados' })).toBe('http://x/tienda/');
  });

  it('sincronizarUrl escribe lo activo y respeta lo ajeno (hash, otros params)', () => {
    const u = new URL(sincronizarUrl('http://x/tienda/llaveros/?utm=1&p=2#abajo', { q: 'taza', vista: 'precio-asc' }));
    expect(u.pathname).toBe('/tienda/llaveros/');
    expect(u.searchParams.get('utm')).toBe('1');
    expect(u.searchParams.get('p')).toBeNull(); // la `p` del paginado viejo se borra (2026-11-30)
    expect(u.searchParams.get('q')).toBe('taza');
    expect(u.searchParams.get('orden')).toBe('precio-asc');
    expect(u.hash).toBe('#abajo');
  });

  it('ida y vuelta: lo que se escribe es lo que se restaura (con tildes y espacios)', () => {
    for (const e of [
      { q: 'árbol de navidad', vista: 'precio-desc' as const },
      { q: 'taza', vista: 'destacados' as const },
      { q: '', vista: 'precio-asc' as const },
      { q: 'llavero', vista: 'personalizables' as const },
      { q: '', vista: 'al-mayor' as const },
    ]) {
      expect(estadoDesdeUrl(new URL(sincronizarUrl('http://x/tienda/', e)).search)).toEqual(e);
    }
  });

  it('el href de un chip conserva también el filtro', () => {
    expect(hrefConBusqueda('/tienda/llaveros/', { q: 'taza', vista: 'personalizables' })).toBe(
      '/tienda/llaveros/?q=taza&solo=personalizables',
    );
  });

  it('el href de un chip conserva q y orden, y nada más', () => {
    expect(hrefConBusqueda('/tienda/llaveros/', ESTADO_INICIAL)).toBe('/tienda/llaveros/');
    expect(hrefConBusqueda('/tienda/', { q: 'taza roja', vista: 'precio-asc' })).toBe('/tienda/?q=taza+roja&orden=precio-asc');
    expect(hrefConBusqueda('/tienda/x/', { q: '', vista: 'precio-desc' })).toBe('/tienda/x/?orden=precio-desc');
  });
});

describe('vistaDeListado (lo que pinta la página SIN búsqueda)', () => {
  const productos = [prod('a'), prod('b', { badge: 'Oferta' }), prod('c')];

  it('la página y el índice salen en orden «Destacados»: el rótulo no miente sin buscar', () => {
    const v = vistaDeListado(productos);
    expect(v.productos.map((p) => p.id)).toEqual(['b', 'a', 'c']);
    expect(v.indice.map((e) => e.id)).toEqual(['b', 'a', 'c']);
  });

  it('recorta DESPUÉS de ordenar, y el índice es de TODO el listado', () => {
    const muchos = Array.from({ length: POR_TANDA + 2 }, (_, i) => prod(`p${i}`));
    muchos.push(prod('estrella', { badge: 'Nuevo' }));
    const v = vistaDeListado(muchos);
    expect(v.productos[0]!.id).toBe('estrella');
    expect(v.productos).toHaveLength(POR_TANDA);
    expect(v.indice).toHaveLength(POR_TANDA + 3);
    expect(vistaDeListado(muchos, Infinity).productos).toHaveLength(POR_TANDA + 3);
  });

  it('sincronizarUrl borra la `p` del paginado viejo', () => {
    expect(sincronizarUrl('https://x.com/tienda/?q=taza&p=3', { q: 'taza', vista: 'destacados' })).toBe('https://x.com/tienda/?q=taza');
  });
});

describe('lo que se borró con los filtros viejos no vuelve', () => {
  it('ni colores, ni tope de precio, ni mínimo para filtrar', () => {
    for (const viejo of ['coloresDe', 'topePrecio', 'valeLaPenaFiltrar', 'MINIMO_PARA_FILTRAR', 'filtrosIniciales', 'filtrar']) {
      expect(catalogo).not.toHaveProperty(viejo);
    }
  });
});
