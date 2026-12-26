// Qué entra en la portada. Puro (sin DOM ni React) para poder probarlo en node.
//
// ⚠️ Acá NO va el filtro de las categorías de la portada: ya existe
// `raicesConProductos` (`paginacion.ts`), que `cargarTienda()` llama y sirve como
// `raices` a todas las páginas. Una segunda definición del mismo filtro se desincroniza.
import type { ProductoVitrina } from './producto';

/**
 * Lugares de la franja «Destacados» de la PORTADA: dos filas de cuatro.
 * Eran 4 hasta el 2026-11-09 y la portada se veía vacía — el dueño pidió el doble.
 */
export const TOPE_DESTACADOS = 8;

/**
 * Los productos de la franja «Destacados»: primero los que tienen insignia, después el
 * resto, y se corta en `tope`. Cada mitad conserva el orden de entrada (que ya viene por
 * `position` desde la API).
 * ⚠️ Sin `sort`: un orden estable no necesita reordenarse, y un `sort` invita a cambiar
 * el criterio sin notar que rompe el empate.
 *
 * ⚠️ Es TAMBIÉN el orden «Destacados» del catálogo (`ordenar` en `catalogo.ts`, sin tope):
 * por eso es genérica — el catálogo la aplica sobre el índice liviano (`EntradaIndice`),
 * que trae `badge`. Una sola definición de «destacado» para la portada y el catálogo.
 */
export function destacadosDe<T extends { badge?: string | null; id?: string }>(
  productos: readonly T[],
  tope: number,
  /** Los que ya se ven en la colección de la portada: no se repiten acá (2026-12-19). */
  excluir: ReadonlySet<string> = new Set(),
): T[] {
  const candidatos = productos.filter((p) => !(p.id && excluir.has(p.id)));
  const conBadge = candidatos.filter((p) => p.badge);
  const sinBadge = candidatos.filter((p) => !p.badge);
  return [...conBadge, ...sinBadge].slice(0, tope);
}

/** La colección que publica la API (`GET /public/store/coleccion`), con sus productos adaptados. */
export interface ColeccionPortada {
  /** Su enlace: `/coleccion/<slug>/`. */
  slug: string;
  titulo: string;
  subtitulo: string | null;
  /** Viaja por SLUG: la API no publica ids internos. */
  verTodo: { tipo: 'NONE' | 'CATEGORIA' | 'COLECCION'; valor: string | null };
  productos: ProductoVitrina[];
}

/** Lo que dibuja la franja de la colección en la portada. */
export interface FranjaPortada {
  titulo: string;
  subtitulo: string | null;
  /** null = sin enlace «Ver todo». */
  verTodoHref: string | null;
  productos: ProductoVitrina[];
}

/**
 * Qué muestra la franja de la colección, bajo el hero.
 *
 * ⚠️ SIN colección vigente (`null`) devuelve `null`: la franja NO se dibuja. NO cae a
 * «Destacados». Hubo una versión que sí caía (cuando la portada tenía UNA sola franja y
 * Destacados ocupaba su lugar); ahora «Destacados» es una franja propia que SIEMPRE está
 * más abajo, y caer a ella desde acá la mostraría dos veces. Si un plan viejo dice «sin
 * colección cae a Destacados», está superado: el dueño pidió poder vaciar ese espacio
 * desde el panel.
 *
 * Los productos de una colección van en el orden que fijó el dueño: NO pasan por
 * `destacadosDe`, que los reordenaría por insignia y desharía su orden.
 *
 * El «Ver todo» a otra COLECCIÓN lleva a su página (`/coleccion/<slug>/`). La API ya lo
 * degrada a NONE si esa colección no tiene página hoy (oculta, vencida o borrada).
 */
export function franjaDePortada(
  coleccion: ColeccionPortada | null,
  tope: number,
  /**
   * El catálogo COMPLETO. La API manda los productos de una colección en modo tarjeta,
   * sin los recargos de las opciones, y sin ellos la tarjeta no sabe si su precio es un
   * piso: el mismo producto decía «$8.00» acá y «desde $8.00» en destacados. Cada producto
   * se cambia por su versión completa; el que no esté, se queda como vino.
   */
  completos: readonly ProductoVitrina[] = [],
): FranjaPortada | null {
  if (!coleccion) return null;
  const porId = new Map(completos.map((p) => [p.id, p]));
  const { tipo, valor } = coleccion.verTodo;
  return {
    titulo: coleccion.titulo,
    subtitulo: coleccion.subtitulo,
    verTodoHref: valor ? rutaDeVerTodo(tipo, valor) : null,
    productos: coleccion.productos.slice(0, tope).map((p) => porId.get(p.id) ?? p),
  };
}

/** Los productos que la franja de la colección MUESTRA (después del tope). */
export function idsDeFranja(franja: FranjaPortada | null): ReadonlySet<string> {
  return new Set((franja?.productos ?? []).map((p) => p.id));
}

/** Cuántos de una misma categoría entran en los destacados de la portada. */
const TOPE_POR_CATEGORIA = 2;

/** La categoría de la que trata la colección de arriba, o null si mezcla varias. */
export function categoriaDeColeccion(coleccion: ColeccionPortada | null): string | null {
  if (!coleccion) return null;
  if (coleccion.verTodo.tipo === 'CATEGORIA') return coleccion.verTodo.valor;
  const cats = new Set(coleccion.productos.map((p) => p.cat));
  return cats.size === 1 ? ([...cats][0] ?? null) : null;
}

/** Los primeros de cada categoría, hasta `porCategoria`. Los que no tienen no se cuentan. */
function repartir(productos: readonly ProductoVitrina[], porCategoria: number): ProductoVitrina[] {
  const cuantos = new Map<string, number>();
  return productos.filter((p) => {
    if (!p.cat) return true;
    const n = (cuantos.get(p.cat) ?? 0) + 1;
    cuantos.set(p.cat, n);
    return n <= porCategoria;
  });
}

const sinCategoria = (productos: readonly ProductoVitrina[], cat: string | null) =>
  cat ? productos.filter((p) => p.cat !== cat) : [...productos];

/**
 * Los destacados de la PORTADA: el orden de `destacadosDe`, sin la categoría de la colección
 * que ya sale arriba y con dos por categoría como máximo.
 * ⚠️ Aparte de `destacadosDe` a propósito: esa es también el orden del catálogo, que tiene
 * que mostrar todo.
 */
export function variadosDe(
  productos: readonly ProductoVitrina[],
  tope: number,
  coleccion: ColeccionPortada | null,
): ProductoVitrina[] {
  const orden = destacadosDe(
    sinCategoria(productos, categoriaDeColeccion(coleccion)),
    productos.length,
    idsDeFranja(franjaDePortada(coleccion, tope)),
  );
  return repartir(orden, TOPE_POR_CATEGORIA).slice(0, tope);
}

/** El enlace de la colección del panel que elige los productos junto a la mascota. */
export const COLECCION_DE_PORTADA = 'portada';
const TOPE_EN_PORTADA = 3;

/**
 * Los productos que acompañan a la mascota: los de la colección `portada`, en el orden que
 * les dio el dueño. Sin esa colección, uno por categoría y ninguno de la de temporada.
 */
export function productosDePortada(
  colecciones: readonly ColeccionPortada[],
  productos: readonly ProductoVitrina[],
  vigente: ColeccionPortada | null,
): ProductoVitrina[] {
  const elegidos = colecciones.find((c) => c.slug === COLECCION_DE_PORTADA)?.productos ?? [];
  const candidatos = elegidos.length
    ? elegidos
    : repartir(
        destacadosDe(sinCategoria(productos, categoriaDeColeccion(vigente)), productos.length),
        1,
      );
  return candidatos.filter((p) => p.image).slice(0, TOPE_EN_PORTADA);
}

/** Adónde lleva un «Ver todo» por SLUG. NONE no lleva a ningún lado. */
function rutaDeVerTodo(tipo: ColeccionPortada['verTodo']['tipo'], valor: string): string | null {
  if (tipo === 'CATEGORIA') return `/tienda/${encodeURIComponent(valor)}/`;
  if (tipo === 'COLECCION') return rutaDeColeccion(valor);
  return null;
}

/** La página de una colección. Con barra final, como el resto de las rutas del sitio. */
export function rutaDeColeccion(slug: string): string {
  return `/coleccion/${encodeURIComponent(slug)}/`;
}
