/**
 * Las insignias de una tarjeta del catálogo, en UN solo lugar.
 *
 * ⚠️ Estaban duplicadas en `TarjetaProducto` y `TarjetaIndice` —y la ficha tenía una
 * TERCERA versión— así que la misma insignia se veía distinta según dónde cayera.
 *
 * ⚠️ **Son OPACAS, y esa es la regla** (2026-11-08). Las dos de color eran translúcidas
 * (`bg-primary/12` y un verde al 14 %) con el texto del mismo tono, así que heredaban lo
 * que hubiera detrás. Sobre la tarjeta oscura daban 8,99 y 7,05 y nadie notó nada; sobre
 * una FOTO CLARA caen a **1,27 y 1,51**, contra el mínimo AA de 4,5 para texto chico.
 * Apareció recién cuando se publicó un producto con foto de fondo beige: el defecto
 * estaba desde el día uno y dependía del contenido, no del código.
 *
 * Opacas dan **12,5** y **11,2** pase lo que pase detrás, porque la foto deja de
 * participar. La dorada usa los mismos tokens que el `Badge` por defecto, que es lo que
 * ya dibuja la ficha: así no se copia un valor que después pueda divergir.
 */

/** Tamaño y tipografía, común a las tres. */
export const INSIGNIA = 'px-[11px] py-[5px] text-[11.5px] font-semibold tracking-[.08em] uppercase';

/** La del dueño ("Nuevo", "Más vendido"). Oro lleno con texto navy, como en la ficha. */
export const INSIGNIA_DESTACADA = `${INSIGNIA} border-transparent bg-primary text-primary-foreground`;

/** Dato neutro ("Personalizable", "Servicio"). Ya era opaca. */
export const INSIGNIA_SUAVE = `${INSIGNIA} border-border bg-card text-muted-foreground`;

/** Oferta. Verde lleno con texto navy; el verde es el mismo de la marca para WhatsApp. */
export const INSIGNIA_OFERTA = `${INSIGNIA} border-transparent bg-[#25d366] text-[#000814]`;

/**
 * «Nuevo», AUTOMÁTICA: la deriva el servidor de la fecha de publicación (`esNuevo` de
 * shared, 15 días). El dueño ya no puede escribirla a mano — el contrato la rechaza.
 *
 * ⚠️ **Color propio, y NO el verde de la oferta.** Las cuatro pueden salir en la misma
 * tarjeta, y dos significados con el mismo color es el error que ya se corrigió una vez
 * acá: si «Nuevo» y «Oferta» fueran iguales, el color dejaría de informar. Blanco de
 * marca sobre navy: opaca como las otras, y distinta de las tres.
 */
export const INSIGNIA_NUEVO = `${INSIGNIA} border-transparent bg-[#EAF1FB] text-[#000814]`;

/**
 * «Ahorras 17 %», en la línea del unitario de la ficha (2026-11-26). Oro lleno con texto
 * navy, opaca como las demás, pero CHICA y sin mayúsculas: va dentro de una línea de
 * texto de 14 px y no puede agrandarla.
 *
 * ⚠️ **El alto está acotado a propósito** (`py-0` + `leading-[1.4]`, ~18 px con el borde):
 * el esqueleto de carga imita el alto de `.pdp-unit` (`esqueleto-mide.spec.ts`) y una
 * insignia más alta que la línea la estiraría solo cuando hay tramo. `align-middle` evita
 * que el `inline-flex` se apoye en la línea de base y empuje la caja hacia abajo.
 */
export const INSIGNIA_AHORRO =
  'ml-2 align-middle border-transparent bg-primary text-primary-foreground px-2 py-0 text-[11.5px] leading-[1.4] font-semibold';
