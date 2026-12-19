import { rutaFicha } from './producto';

/**
 * TRABAJOS ENTREGADOS (2026-12-19): piezas reales que el taller ya entregó. Las carga el
 * dueño en el panel (Tienda → Trabajos entregados) y la tienda las lee EN VIVO de
 * `GET /public/store/trabajos`: no se hornean, así que prender o apagar uno no pide
 * despliegue.
 *
 * ⚠️ **Acá no hay ningún trabajo escrito a mano, y no puede haberlo.** La regla de la
 * tienda es «nada de trabajos inventados»: si el panel no tiene ninguno publicado, la
 * sección NO se dibuja (ni un título, ni un «próximamente»).
 */
export interface Trabajo {
  titulo: string;
  /** Texto libre del dueño, sin datos personales («una cafetería»). */
  paraQuien: string | null;
  /** Lo que dijo el cliente. Solo se carga con su permiso. */
  frase: string | null;
  imageUrl: string;
  /** El producto de la tienda parecido a este trabajo, si hay uno PUBLICADO. */
  productSlug: string | null;
}

export type DestinoDeTrabajo = { tipo: 'ficha'; href: string } | { tipo: 'cotizar'; texto: string };

/** Lo que queda escrito en la cotización a medida cuando el trabajo no tiene producto. */
export function textoParaCotizar(titulo: string): string {
  return `Quiero algo como «${titulo.trim()}», que vi en la página.`;
}

/**
 * Adónde lleva «Quiero uno así»: a la ficha del producto asignado o, sin producto, a la
 * cotización de una pieza a medida con el nombre del trabajo ya escrito.
 */
export function destinoDeTrabajo(trabajo: Trabajo): DestinoDeTrabajo {
  return trabajo.productSlug
    ? { tipo: 'ficha', href: rutaFicha(trabajo.productSlug) }
    : { tipo: 'cotizar', texto: textoParaCotizar(trabajo.titulo) };
}

/** Los que se pueden dibujar: con foto y con título. En el orden que les dio el panel. */
export function trabajosParaMostrar(trabajos: Trabajo[]): Trabajo[] {
  if (!Array.isArray(trabajos)) return [];
  return trabajos.filter((t) => Boolean(t?.imageUrl) && Boolean(t?.titulo?.trim()));
}
