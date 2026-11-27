import { describe, expect, it } from 'vitest';
import { adapt, type ProductoApi } from './producto';
import * as catalogo from './catalogo';
import {
  aplicar,
  ESTADO_INICIAL,
  estadoDesdeUrl,
  filtrarPorNombre,
  hayBusqueda,
  hrefConBusqueda,
  ORDENES,
  ordenar,
  sincronizarUrl,
  vistaDeListado,
} from './catalogo';
import { POR_PAGINA } from './paginacion';

const prod = (slug: string, extra: Partial<ProductoApi> = {}) =>
  adapt({ slug, name: slug, priceUsd: 10, minQty: 1, ...extra });

const conNombre = (id: string, name: string, price = 10, badge: string | null = null) => ({ id, name, price, badge });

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
      ['precio-asc', 'Precio menor'],
      ['precio-desc', 'Precio mayor'],
    ]);
    expect(ESTADO_INICIAL).toEqual({ q: '', orden: 'destacados' });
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
      { q: 'taza', orden: 'precio-asc' },
    );
    expect(r.map((p) => p.id)).toEqual(['z', 'x']);
  });
});

describe('hayBusqueda', () => {
  it('lo por defecto no es una búsqueda (se ve la página estática del build)', () => {
    expect(hayBusqueda(ESTADO_INICIAL)).toBe(false);
    expect(hayBusqueda({ q: '   ', orden: 'destacados' })).toBe(false);
  });

  it('escribir algo u ordenar distinto, sí', () => {
    expect(hayBusqueda({ q: 'taza', orden: 'destacados' })).toBe(true);
    expect(hayBusqueda({ q: '', orden: 'precio-asc' })).toBe(true);
  });
});

describe('URL compartible', () => {
  it('restaura la búsqueda y el orden', () => {
    expect(estadoDesdeUrl('?q=taza%20roja&orden=precio-desc')).toEqual({ q: 'taza roja', orden: 'precio-desc' });
  });

  it('un orden desconocido se ignora, sin romper', () => {
    expect(estadoDesdeUrl('?orden=raro')).toEqual(ESTADO_INICIAL);
    expect(estadoDesdeUrl('?orden=name')).toEqual(ESTADO_INICIAL);
  });

  it('los parámetros de los filtros viejos se ignoran', () => {
    expect(estadoDesdeUrl('?col=Rojo&max=5&sort=price-asc&cat=x&mat=pla')).toEqual(ESTADO_INICIAL);
  });

  it('sin parámetros, el estado inicial', () => {
    expect(estadoDesdeUrl('')).toEqual(ESTADO_INICIAL);
  });

  it('sincronizarUrl no escribe lo por defecto (q vacía, destacados)', () => {
    expect(sincronizarUrl('http://x/tienda/?q=a&orden=precio-asc', ESTADO_INICIAL)).toBe('http://x/tienda/');
    expect(sincronizarUrl('http://x/tienda/', { q: '  ', orden: 'destacados' })).toBe('http://x/tienda/');
  });

  it('sincronizarUrl escribe lo activo y respeta lo ajeno (hash, otros params)', () => {
    const u = new URL(sincronizarUrl('http://x/tienda/llaveros/?utm=1&p=2#abajo', { q: 'taza', orden: 'precio-asc' }));
    expect(u.pathname).toBe('/tienda/llaveros/');
    expect(u.searchParams.get('utm')).toBe('1');
    expect(u.searchParams.get('p')).toBe('2');
    expect(u.searchParams.get('q')).toBe('taza');
    expect(u.searchParams.get('orden')).toBe('precio-asc');
    expect(u.hash).toBe('#abajo');
  });

  it('ida y vuelta: lo que se escribe es lo que se restaura (con tildes y espacios)', () => {
    for (const e of [
      { q: 'árbol de navidad', orden: 'precio-desc' as const },
      { q: 'taza', orden: 'destacados' as const },
      { q: '', orden: 'precio-asc' as const },
    ]) {
      expect(estadoDesdeUrl(new URL(sincronizarUrl('http://x/tienda/', e)).search)).toEqual(e);
    }
  });

  it('el href de un chip conserva q y orden, y nada más', () => {
    expect(hrefConBusqueda('/tienda/llaveros/', ESTADO_INICIAL)).toBe('/tienda/llaveros/');
    expect(hrefConBusqueda('/tienda/', { q: 'taza roja', orden: 'precio-asc' })).toBe('/tienda/?q=taza+roja&orden=precio-asc');
    expect(hrefConBusqueda('/tienda/x/', { q: '', orden: 'precio-desc' })).toBe('/tienda/x/?orden=precio-desc');
  });
});

describe('vistaDeListado (lo que pinta la página SIN búsqueda)', () => {
  const productos = [prod('a'), prod('b', { badge: 'Oferta' }), prod('c')];

  it('la página y el índice salen en orden «Destacados»: el rótulo no miente sin buscar', () => {
    const v = vistaDeListado(productos, 1);
    expect(v.productos.map((p) => p.id)).toEqual(['b', 'a', 'c']);
    expect(v.indice.map((e) => e.id)).toEqual(['b', 'a', 'c']);
  });

  it('pagina DESPUÉS de ordenar, y el índice es de TODO el listado', () => {
    const muchos = Array.from({ length: POR_PAGINA + 2 }, (_, i) => prod(`p${i}`));
    muchos.push(prod('estrella', { badge: 'Nuevo' }));
    const v1 = vistaDeListado(muchos, 1);
    expect(v1.productos[0]!.id).toBe('estrella');
    expect(v1.productos).toHaveLength(POR_PAGINA);
    expect(v1.indice).toHaveLength(POR_PAGINA + 3);
    expect(vistaDeListado(muchos, 2).productos).toHaveLength(3);
  });
});

describe('lo que se borró con los filtros viejos no vuelve', () => {
  it('ni colores, ni tope de precio, ni mínimo para filtrar', () => {
    for (const viejo of ['coloresDe', 'topePrecio', 'valeLaPenaFiltrar', 'MINIMO_PARA_FILTRAR', 'filtrosIniciales', 'filtrar']) {
      expect(catalogo).not.toHaveProperty(viejo);
    }
  });
});
