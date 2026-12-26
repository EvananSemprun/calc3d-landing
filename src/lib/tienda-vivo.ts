import {
  fetchBanners,
  fetchCategorias,
  fetchColeccion,
  fetchColecciones,
  fetchInfo,
  fetchProductos,
  fetchProductosCompletos,
  fetchTrabajos,
} from './api';
import { pedirUnaVez } from './una-vez';

/**
 * Los recursos de la tienda pedidos UNA vez por página (ver `una-vez.ts`). Toda isla que
 * necesite el catálogo, las categorías, la info o los banners pasa por acá, no por el
 * `fetch*` de `api.ts`.
 */
export const productosEnVivo = () => pedirUnaVez('productos', fetchProductos);
export const completosEnVivo = () => pedirUnaVez('completos', fetchProductosCompletos);
export const categoriasEnVivo = () => pedirUnaVez('categorias', fetchCategorias);
export const infoEnVivo = () => pedirUnaVez('info', fetchInfo);
export const bannersEnVivo = () => pedirUnaVez('banners', fetchBanners);
/** La colección de la portada: la piden su franja y «Destacados» (para no repetirla). */
export const coleccionEnVivo = () => pedirUnaVez('coleccion', fetchColeccion);
export const coleccionesEnVivo = () => pedirUnaVez('colecciones', fetchColecciones);
export const trabajosEnVivo = () => pedirUnaVez('trabajos', fetchTrabajos);
