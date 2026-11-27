// Datos de la tienda para el BUILD, traídos UNA sola vez y repartidos en memoria entre
// todas las páginas de categoría (con una petición por página, mil productos en cien
// listados reventarían el límite público de la API). Si la API falla, el build FALLA a
// propósito: publicar un catálogo vacío en silencio sería peor que no publicar.
import {
  fetchBanners,
  fetchCategorias,
  fetchColeccion,
  fetchInfo,
  fetchProductos,
  fetchProductosCompletos,
  type InfoApi,
} from './api';
import type { Banner } from './banner';
import type { Categoria } from './catalogo';
import type { ColeccionPortada } from './portada';
import { listadoGeneral, listadosDe, raicesConProductos, type Listado, type ListadoGeneral } from './paginacion';
import type { ProductoVitrina } from './producto';

export interface DatosTienda {
  productos: ProductoVitrina[];
  /** Lo mismo con todo lo de la ficha (descripción, galería, opciones). Solo lo usan las fichas. */
  completos: ProductoVitrina[];
  categorias: Categoria[];
  info: InfoApi;
  /**
   * Banners del panel, ordenados por `position` como los devuelve la API. Los trae el
   * BUILD (antes los pedía el carrusel desde el navegador): el hero es HTML estático y
   * no puede hacer un `fetch`. ⚠️ Consecuencia: un banner nuevo no aparece hasta el
   * próximo build. [] si la API de banners falla — un banner es decoración.
   */
  banners: Banner[];
  /**
   * La colección vigente del panel, para hornearla en la portada (sin JS o para el buscador
   * ya está en el HTML). null si no hay ninguna o si su API falla: como un banner, es
   * decoración y no tumba el build.
   */
  coleccion: ColeccionPortada | null;
  listados: Listado[];
  /** El catálogo GENERAL (`/tienda/`): todos los productos, también los sin categoría. */
  general: ListadoGeneral;
  /** Raíces con productos: los enlaces del pie en TODAS las páginas y los chips del catálogo. */
  raices: { slug: string; nombre: string; n: number }[];
}

let pendiente: Promise<DatosTienda> | null = null;

/**
 * ⚠️ Memoiza PARA SIEMPRE (una sola carga por proceso). En `pnpm dev` un producto nuevo
 * no aparece hasta reiniciar el servidor; en el build es justo lo que se quiere: todas
 * las páginas ven la misma foto del catálogo.
 */
export function cargarTienda(): Promise<DatosTienda> {
  pendiente ??= Promise.all([
    fetchProductos(),
    fetchProductosCompletos(),
    fetchCategorias(),
    fetchInfo(),
    // El catálogo es obligatorio; los banners NO: si fallan, el build sigue sin ellos y
    // el hero usa su arte propio. Publicar la tienda sin un banner es mejor que no publicar.
    fetchBanners().catch(() => [] as Banner[]),
    // Igual que los banners: una colección es decoración, su caída no tumba el build.
    fetchColeccion().catch(() => null),
  ]).then(([productos, completos, categorias, info, banners, coleccion]) => ({
    productos,
    completos,
    categorias,
    info,
    banners,
    coleccion,
    // ⚠️ Se deriva de `completos`, NO de `productos`: la respuesta de TARJETA no trae los
    // recargos de las opciones, y sin ellos la tarjeta no puede saber si su precio es un
    // piso («desde $8» en el árbol, que llega a $30). Las dos ya se piden en este mismo
    // build, así que no cuesta una consulta más.
    listados: listadosDe(categorias, completos),
    general: listadoGeneral(completos),
    raices: raicesConProductos(categorias, completos),
  }));
  return pendiente;
}

/**
 * El `getStaticPaths` de las cuatro rutas de listado, en un solo lugar.
 *  - `subcategoria`: los listados de subcategoría (si no, los de categoría raíz).
 *  - `paginas`: de la página 2 en adelante (si no, solo la página 1, que es la ruta sin `pagina/`).
 */
export async function rutasDeListado({ subcategoria, paginas }: { subcategoria: boolean; paginas: boolean }) {
  const { listados, info, raices } = await cargarTienda();
  return listados
    .filter((l) => (l.sub !== null) === subcategoria)
    .flatMap((listado) => {
      const numeros = paginas ? Array.from({ length: listado.paginas - 1 }, (_, i) => i + 2) : [1];
      return numeros.map((n) => ({
        params: {
          categoria: listado.cat,
          ...(subcategoria ? { subcategoria: listado.sub as string } : {}),
          ...(paginas ? { page: String(n) } : {}),
        },
        props: { listado, info, raices, n },
      }));
    });
}

/**
 * El `getStaticPaths` de `/tienda/pagina/<n>/`: las páginas 2 en adelante del catálogo
 * general (la 1 es `/tienda/`, `pages/tienda/index.astro`). Con 24 productos o menos no
 * hay ninguna, y eso es correcto: devolver `[]` no genera rutas.
 */
export async function rutasDelGeneral() {
  const { general, info, raices } = await cargarTienda();
  return Array.from({ length: general.paginas - 1 }, (_, i) => i + 2).map((n) => ({
    params: { page: String(n) },
    props: { listado: general, info, raices, n },
  }));
}
