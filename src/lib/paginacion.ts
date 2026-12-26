// Listados e índice de categoría. Puro (sin DOM ni React) para poder probarlo en node.
import type { Categoria } from './catalogo';
import type { TramoPrecio } from './precio';
import { hayRecargo, tieneOpciones, type FotoApi, type ProductoVitrina } from './producto';

/** Una categoría tal como la lista la portada (y los chips del catálogo). */
export interface EntradaCategoria {
  slug: string;
  nombre: string;
  n: number;
  /** Derivada del catálogo (ver `portadaDe`); `null` si ninguna pieza tiene foto. */
  portada: FotoApi | null;
}

/**
 * Tarjetas por tanda: las que trae horneadas el HTML de un listado y las que se agregan
 * cada vez que el visitante llega al final (`useCargaProgresiva`). Hasta el 2026-11-30 era
 * el tamaño de página de un paginado (`/tienda/pagina/<n>/`), que se quitó: esas páginas
 * solo existían si el catálogo pasaba de 24 EL DÍA DEL BUILD, y el refresco en vivo
 * enlazaba a una página 2 que daba 404.
 */
export const POR_TANDA = 24;

/**
 * Lo MÍNIMO que los controles (buscador por nombre, orden y filtros) necesitan de cada producto
 * del listado. Viaja a la isla entero, así que cada campo que se agregue se multiplica
 * por el tamaño del listado —y el general los lleva TODOS—: NO meter `summary`, `desc`,
 * `description`, `specs`, `optionGroups` ni `images` — eso reintroduce el HTML de megas
 * que hornear solo la primera tanda vino a resolver.
 *
 * ⚠️ `colors` se SACÓ el 2026-11-26 junto con el filtro de color: era su único lector.
 */
export interface EntradaIndice {
  id: string;
  name: string;
  price: number;
  image: FotoApi | null;
  /** Lo que el carrito necesita para el "Agregar" de la tarjeta (ordenar no debe quitar la compra). */
  priceTiers: TramoPrecio[];
  minQty: number;
  requiresOptions: boolean;
  /** Hay algo que elegir o escribir (`tieneOpciones`): el texto del botón. */
  conOpciones: boolean;
  /** Insignia de la esquina ("Nuevo"…). Sin ella, ordenar por precio le quitaría la
   *  insignia a la tarjeta. Es también lo que ordena «Destacados» (`destacadosDe`). */
  badge: string | null;
  /** Insignia AUTOMÁTICA de recién publicado. Por la misma razón que `badge`: filtrar
   *  por nombre no puede quitarle a un producto que sea nuevo. */
  nuevo: boolean;
  /** true si alguna opción suma: la tarjeta dice «desde». */
  desde: boolean;
  /** Precio de lista, para el tachado de la oferta. */
  compareAt: number | null;
  /** Se puede personalizar. Lo lee el filtro «Personalizables» y la insignia del mismo
   *  nombre en `TarjetaIndice` (2026-11-27): hasta entonces la tarjeta del índice no la
   *  mostraba porque este campo no viajaba. «Precio al mayor» NO necesita campo propio:
   *  se deriva de `priceTiers`, que ya está. */
  custom: boolean;
}

export function indiceDeCategoria(productos: readonly ProductoVitrina[]): EntradaIndice[] {
  return productos.map((p) => ({
    id: p.id,
    name: p.name,
    price: p.price,
    image: p.image ?? null,
    priceTiers: p.priceTiers,
    minQty: p.minQty,
    requiresOptions: p.requiresOptions,
    conOpciones: tieneOpciones(p),
    badge: p.badge ?? null,
    nuevo: p.nuevo,
    compareAt: p.compareAt ?? null,
    desde: hayRecargo(p),
    custom: p.custom,
  }));
}

/** `/tienda/<cat>/` o `/tienda/<cat>/<sub>/`. */
export function rutaDeCategoria(cat: string, sub?: string | null): string {
  return sub ? `/tienda/${cat}/${sub}/` : `/tienda/${cat}/`;
}

/** La ruta del catálogo GENERAL (todos los productos). */
export const RUTA_GENERAL = '/tienda/';


/* ---------- Listados por categoría ---------- */

/**
 * Una página de listado: una categoría raíz (con los productos de sus hijas) o una
 * subcategoría. Solo existen los que tienen productos: una ruta vacía sería una página
 * en blanco indexable.
 */
export interface Listado {
  cat: string;
  /** null en una categoría raíz. */
  sub: string | null;
  nombre: string;
  /** Nombre de la madre, solo en una subcategoría. */
  nombreMadre: string | null;
  productos: ProductoVitrina[];
  /** Subcategorías con productos (solo en una raíz). */
  hijas: { slug: string; nombre: string; n: number }[];
  /** true solo en el listado de los productos sin categoría: NO es una categoría del negocio. */
  sinCategoria: boolean;
}

/** Slug (y ruta) del listado de los productos que nadie metió en una categoría. */
export const SLUG_SIN_CATEGORIA = 'sin-categoria';

/** Los slugs que la tienda usa para sus propias rutas: ninguna categoría puede llevarlos. */
const SLUGS_RESERVADOS: readonly { slug: string; para: string }[] = [
  { slug: SLUG_SIN_CATEGORIA, para: `los productos sin categoría (/tienda/${SLUG_SIN_CATEGORIA}/)` },
];

export function listadosDe(categorias: readonly Categoria[], productos: readonly ProductoVitrina[]): Listado[] {
  // Una categoría real con un slug reservado pisaría una ruta de la tienda y mezclaría
  // dos cosas distintas bajo la misma URL: se rompe el build en vez de publicarlo mal.
  for (const { slug, para } of SLUGS_RESERVADOS) {
    if (categorias.some((c) => c.slug === slug)) {
      throw new Error(
        `Hay una categoría con el enlace "${slug}", que la tienda reserva para ${para}. ` +
          `Cámbiale el enlace a esa categoría en el panel y vuelve a construir.`,
      );
    }
  }
  const listados: Listado[] = [];
  const colocados = new Set<string>();
  const existe = new Set(categorias.map((c) => c.slug));
  // Una hija cuya madre no existe en la lista se trata como raíz: no se pierde.
  const esHija = (c: Categoria) => !!c.parentSlug && existe.has(c.parentSlug);

  for (const raiz of categorias.filter((c) => !esHija(c))) {
    const hijas = categorias.filter((c) => c.parentSlug === raiz.slug);
    const delas = (slug: string) => productos.filter((p) => p.cat === slug);
    const hijasConN = hijas
      .map((h) => ({ slug: h.slug, nombre: h.nombre, n: delas(h.slug).length }))
      .filter((h) => h.n > 0);
    const deLaRaiz = productos.filter((p) => p.cat === raiz.slug || hijas.some((h) => h.slug === p.cat));
    if (deLaRaiz.length === 0) continue;
    deLaRaiz.forEach((p) => colocados.add(p.id));
    listados.push({
      cat: raiz.slug,
      sub: null,
      nombre: raiz.nombre,
      nombreMadre: null,
      productos: deLaRaiz,
      hijas: hijasConN,
      sinCategoria: false,
    });
    for (const h of hijas) {
      const lista = delas(h.slug);
      if (lista.length === 0) continue;
      listados.push({
        cat: raiz.slug,
        sub: h.slug,
        nombre: h.nombre,
        nombreMadre: raiz.nombre,
        productos: lista,
        hijas: [],
        sinCategoria: false,
      });
    }
  }

  // Los productos sin categoría (o con una que ya no existe) tienen su propio listado:
  // olvidarse de asignar categoría pasa, y no pueden quedar invisibles.
  const huerfanos = productos.filter((p) => !colocados.has(p.id));
  if (huerfanos.length > 0) {
    listados.push({
      cat: SLUG_SIN_CATEGORIA,
      sub: null,
      nombre: 'Sin categoría',
      nombreMadre: null,
      productos: huerfanos,
      hijas: [],
      sinCategoria: true,
    });
  }
  return listados;
}

/** slug → ruta de cada categoría que tiene listado (para los enlaces de los banners). */
export function rutasDeListados(listados: readonly Listado[]): Record<string, string> {
  const rutas: Record<string, string> = {};
  for (const l of listados) rutas[l.sub ?? l.cat] = rutaDeCategoria(l.cat, l.sub);
  return rutas;
}

/**
 * La foto de portada de una categoría: la primera pieza suya que tenga una.
 *
 * ⚠️ `StoreCategory` NO tiene campo de imagen en la base y no se va a agregar: una foto
 * por categoría sería una migración más y una subida más para el dueño por cada
 * categoría nueva. Derivarla del catálogo no cuesta nada y se actualiza sola.
 *
 * `null` cuando ninguna pieza tiene foto: mejor la tarjeta sin imagen que la imagen de
 * otra categoría.
 */
function portadaDe(productos: readonly ProductoVitrina[]): FotoApi | null {
  for (const p of productos) {
    const foto = p.image ?? p.images?.[0];
    if (foto) return foto;
  }
  return null;
}

/**
 * Las categorías raíz REALES que tienen listado: es lo que va al pie de TODAS las páginas
 * y a los chips del catálogo.
 * ⚠️ "Sin categoría" queda afuera a propósito: un solo producto sin asignar le pondría
 * un enlace de relleno al pie del sitio entero. Esos productos se ven en el catálogo
 * general (`/tienda/`), que los incluye.
 */
export function raicesConProductos(
  categorias: readonly Categoria[],
  productos: readonly ProductoVitrina[],
): EntradaCategoria[] {
  return listadosDe(categorias, productos)
    .filter((l) => l.sub === null && !l.sinCategoria)
    .map((l) => ({
      slug: l.cat,
      nombre: l.nombre,
      n: l.productos.length,
      portada: portadaDe(l.productos),
    }));
}

/**
 * El catálogo GENERAL (`/tienda/`): TODOS los productos visibles, también los sin
 * categoría (o con una que ya no existe), en el orden de la API. Se muestra de a tandas
 * igual que una categoría (`POR_TANDA`). Es un listado y no una `Listado` con un slug inventado: no
 * tiene nombre, ni madre, ni subcategorías, y `cat: null` es lo que lo distingue.
 */
export interface ListadoGeneral {
  cat: null;
  sub: null;
  productos: ProductoVitrina[];
}

export function listadoGeneral(productos: readonly ProductoVitrina[]): ListadoGeneral {
  return { cat: null, sub: null, productos: [...productos] };
}

/** Cualquier pantalla de catálogo: la general o la de una categoría/subcategoría. */
export type ListadoCatalogo = Listado | ListadoGeneral;

/** Ruta del listado de una categoría cualquiera (raíz o hija), a partir de su slug. */
export function rutaDeSlug(slug: string, categorias: readonly Categoria[]): string {
  const c = categorias.find((x) => x.slug === slug);
  const madre = c?.parentSlug && categorias.some((x) => x.slug === c.parentSlug) ? c.parentSlug : null;
  return madre ? rutaDeCategoria(madre, slug) : rutaDeCategoria(slug);
}

