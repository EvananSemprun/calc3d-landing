// Lógica del catálogo (buscador por nombre, orden, filtros «Mostrar solo» y URL
// compartible). Pura: sin DOM ni React, para poder probarla en node.
//
// Desde el 2026-11-27 el selector de orden también filtra («Personalizables», «Con
// precio al mayor»): un solo control, una sola elección (`Vista`). URL `?q&orden&solo`.
//
// Desde el 2026-11-26 (decisión del dueño) el catálogo tiene TRES controles, todos
// arriba: buscador por nombre, chips de categoría (son ENLACES, no estado: ver
// `Catalogo.tsx`) y orden. Se quitaron el filtro de color, el de precio máximo, la
// columna lateral y el mínimo de productos para mostrar los controles. Si un comentario
// viejo habla de `?col&max&sort`, está superado: la URL es `?q&orden&solo` (la `p` del paginado se borró el
// 2026-11-30 con el paginado: ahora se carga de a tandas al bajar).
import { normalizar, palabrasDe } from './indice-busqueda';
import { indiceDeCategoria, POR_TANDA, type EntradaIndice } from './paginacion';
import { destacadosDe } from './portada';
import { tienePrecioAlMayor, type TramoPrecio } from './precio';
import type { ProductoVitrina } from './producto';

export interface Categoria {
  slug: string;
  nombre: string;
  /** Slug de la categoría madre; null/ausente en las raíces. */
  parentSlug?: string | null;
}

export type Orden = 'destacados' | 'precio-asc' | 'precio-desc';

/** Los filtros «Mostrar solo» (2026-11-27). Van en `?solo=`; los órdenes, en `?orden=`. */
export type Solo = 'personalizables' | 'al-mayor';

/**
 * Lo que está elegido en el ÚNICO selector del catálogo: un orden O un filtro, nunca los
 * dos (decisión del dueño, 2026-11-27: un control, una elección a la vez). Un filtro
 * muestra en orden «Destacados». Se eligió un solo campo y no `orden` + `solo` porque con
 * dos campos el tipo admitiría «precio-asc Y personalizables», que el control no puede
 * mostrar: así el estado imposible no se puede escribir.
 */
export type Vista = Orden | Solo;

export interface OpcionVista {
  valor: Vista;
  etiqueta: string;
}

/** Los órdenes, con el rótulo que ve el visitante. El primero es el de por defecto. */
export const ORDENES: readonly { valor: Orden; etiqueta: string }[] = [
  { valor: 'destacados', etiqueta: 'Destacados' },
  { valor: 'precio-asc', etiqueta: 'Precio: de menor a mayor' },
  { valor: 'precio-desc', etiqueta: 'Precio: de mayor a menor' },
];

/** Los filtros «Mostrar solo», con su rótulo. */
export const FILTROS: readonly { valor: Solo; etiqueta: string }[] = [
  { valor: 'personalizables', etiqueta: 'Personalizables' },
  { valor: 'al-mayor', etiqueta: 'Con precio al mayor' },
];

/** Los dos grupos del selector, en el orden en que se ven. */
export const GRUPOS_DE_VISTA: readonly { rotulo: string; opciones: readonly OpcionVista[] }[] = [
  { rotulo: 'Ordenar', opciones: ORDENES },
  { rotulo: 'Mostrar solo', opciones: FILTROS },
];

/** El rótulo de una vista (el que muestra el disparador del selector). */
export function etiquetaDeVista(v: Vista): string {
  return [...ORDENES, ...FILTROS].find((o) => o.valor === v)?.etiqueta ?? ORDENES[0].etiqueta;
}

/** Lo que el visitante eligió. La categoría NO está acá: es la RUTA. */
export interface EstadoCatalogo {
  q: string;
  vista: Vista;
}

export const ESTADO_INICIAL: EstadoCatalogo = { q: '', vista: 'destacados' };

const ORDENES_VALIDOS = ORDENES.map((o) => o.valor) as readonly string[];
const FILTROS_VALIDOS = FILTROS.map((f) => f.valor) as readonly string[];

export function esFiltro(v: Vista): v is Solo {
  return FILTROS_VALIDOS.includes(v);
}

/** El orden que aplica una vista: un filtro muestra en «Destacados». */
export function ordenDe(v: Vista): Orden {
  return esFiltro(v) ? 'destacados' : v;
}

/**
 * ¿Hay algo elegido que cambie lo que se ve? Una consulta de puros espacios o signos no
 * cuenta (no tiene palabras): con ella se sigue viendo la página estática del build.
 */
export function hayBusqueda(e: EstadoCatalogo): boolean {
  return palabrasDe(e.q).length > 0 || e.vista !== 'destacados';
}

/**
 * Los que tienen en el NOMBRE todas las palabras de la consulta, sin importar
 * mayúsculas ni tildes. Mismas palabras que el buscador de la portada (`palabrasDe`):
 * «soporte de celular» no exige el «de». Una consulta sin palabras devuelve todo.
 */
export function filtrarPorNombre<T extends { name: string }>(lista: readonly T[], q: string): T[] {
  const palabras = palabrasDe(q);
  if (palabras.length === 0) return [...lista];
  return lista.filter((p) => {
    const nombre = normalizar(p.name);
    return palabras.every((w) => nombre.includes(w));
  });
}

/**
 * Ordena sin mutar la lista. `destacados` es el orden de la franja de la portada
 * (`destacadosDe`: primero los que tienen insignia); los de precio, por precio de lista.
 * Los tres son ESTABLES: ante un empate manda el orden de entrada, que es el de la API.
 */
export function ordenar<T extends { price: number; badge?: string | null }>(lista: readonly T[], orden: Orden): T[] {
  if (orden === 'destacados') return destacadosDe(lista, lista.length);
  const copia = [...lista];
  // `Array.prototype.sort` es estable desde ES2019: el empate conserva el orden de entrada.
  if (orden === 'precio-asc') copia.sort((a, b) => a.price - b.price);
  else copia.sort((a, b) => b.price - a.price);
  return copia;
}

/**
 * Lo que una pantalla de catálogo pinta SIN búsqueda: los primeros `tope` productos
 * (completos) y el índice de TODO el listado, los dos ya en orden «Destacados». El build
 * hornea la primera tanda (`POR_TANDA`); el refresco en vivo pide todos (`Infinity`) y la
 * isla los va mostrando de a tandas al bajar.
 *
 * ⚠️ El orden por defecto se rotula «Destacados», así que la página estática del build
 * TIENE que venir en ese orden: si saliera en el de la API, el mismo rótulo diría una
 * cosa sin buscar y otra con una búsqueda. La usan el build (`ListadoCatalogo.astro`) y
 * el refresco en vivo (`Catalogo.tsx`): una sola definición, como pide «El build hornea,
 * y el navegador REFRESCA».
 */
export function vistaDeListado(
  productos: readonly ProductoVitrina[],
  tope: number = POR_TANDA,
): { productos: ProductoVitrina[]; indice: EntradaIndice[] } {
  const enOrden = ordenar(productos, 'destacados');
  return { productos: enOrden.slice(0, tope), indice: indiceDeCategoria(enOrden) };
}

/** Lo mínimo que los filtros «Mostrar solo» leen de cada producto (está en el índice). */
interface ConAtributos {
  custom: boolean;
  priceTiers?: readonly TramoPrecio[] | null;
}

/**
 * Deja los que cumplen el filtro. `personalizables` = `custom`; `al-mayor` = con algún
 * tramo (`tienePrecioAlMayor`, la MISMA regla que dibuja la insignia en las dos tarjetas).
 */
export function filtrarPorAtributo<T extends ConAtributos>(lista: readonly T[], solo: Solo): T[] {
  if (solo === 'personalizables') return lista.filter((p) => p.custom);
  return lista.filter((p) => tienePrecioAlMayor(p));
}

/**
 * Lo que pinta la isla con una búsqueda, otro orden o un filtro: busca por nombre, deja
 * los del filtro (si hay uno) y ordena. Con un filtro el orden es «Destacados».
 */
export function aplicar<T extends { name: string; price: number; badge?: string | null } & ConAtributos>(
  lista: readonly T[],
  e: EstadoCatalogo,
): T[] {
  const porNombre = filtrarPorNombre(lista, e.q);
  const filtrados = esFiltro(e.vista) ? filtrarPorAtributo(porNombre, e.vista) : porNombre;
  return ordenar(filtrados, ordenDe(e.vista));
}

/**
 * Restaura desde la URL (vista compartible). Los órdenes viajan en `?orden=` (los links
 * de antes del 2026-11-27, `?orden=precio-asc|precio-desc`, siguen valiendo) y los
 * filtros en `?solo=`. Si vienen los dos, GANA `solo`: el selector muestra una sola cosa.
 * Un valor desconocido se IGNORA, y los parámetros de los filtros viejos (`col`, `max`,
 * `sort`, `cat`, `mat`) también: un enlace guardado antes del 2026-11-26 abre el
 * catálogo sin filtrar, no roto. `search` es `location.search`.
 */
export function estadoDesdeUrl(search: string): EstadoCatalogo {
  const params = new URLSearchParams(search);
  const orden = params.get('orden');
  const solo = params.get('solo');
  const vista: Vista =
    solo && FILTROS_VALIDOS.includes(solo)
      ? (solo as Solo)
      : orden && ORDENES_VALIDOS.includes(orden)
        ? (orden as Orden)
        : 'destacados';
  return { q: (params.get('q') ?? '').trim(), vista };
}

/** Escribe (o borra) `q`, `orden` y `solo` en unos parámetros. Lo por defecto no se escribe. */
function escribir(params: URLSearchParams, e: EstadoCatalogo): void {
  const q = e.q.trim();
  if (q) params.set('q', q);
  else params.delete('q');
  // Uno de los dos, nunca ambos: el otro se BORRA (venir de `?solo=` y elegir un orden
  // no puede dejar el filtro colgado en la URL, que al restaurar ganaría).
  params.delete('orden');
  params.delete('solo');
  if (esFiltro(e.vista)) params.set('solo', e.vista);
  else if (e.vista !== 'destacados') params.set('orden', e.vista);
}

/**
 * Devuelve `href` con la búsqueda reflejada: el link es compartible y ATRÁS desde una
 * ficha vuelve a lo mismo. Lo ajeno (otros parámetros, el hash) se respeta, salvo la `p`
 * del paginado que ya no existe (2026-11-30): un enlace viejo con `?p=3` la pierde.
 */
export function sincronizarUrl(href: string, e: EstadoCatalogo): string {
  const url = new URL(href);
  escribir(url.searchParams, e);
  url.searchParams.delete('p');
  return url.toString();
}

/**
 * El `href` de un chip de categoría conservando la búsqueda, el orden y el filtro
 * actuales: tocar «Llaveros» con «taza» escrito lleva a `/tienda/llaveros/?q=taza`. La página (`p`) NO
 * viaja: en otra categoría es otro resultado.
 */
export function hrefConBusqueda(ruta: string, e: EstadoCatalogo): string {
  const params = new URLSearchParams();
  escribir(params, e);
  const qs = params.toString();
  return qs ? `${ruta}?${qs}` : ruta;
}
