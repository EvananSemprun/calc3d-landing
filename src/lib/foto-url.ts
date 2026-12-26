/**
 * EL PESO DE LAS FOTOS: Cloudflare las achica al vuelo (2026-12-19, decisión D3 = A).
 *
 * Las fotos de R2 se sirven como se subieron: una tarjeta de 300 px descargaba el archivo
 * entero. Con Images → Transformations activado en la zona, la misma foto se pide a
 * `https://<dominio>/cdn-cgi/image/width=…,format=auto,onerror=redirect/<ruta>` y
 * Cloudflare la entrega al ancho pedido y en WebP o AVIF según el navegador.
 *
 * ⚠️ **APAGADO POR DEFECTO.** Solo se arma esa dirección si `PUBLIC_FOTOS_ACHICAR` trae
 * el dominio de las fotos. Con Transformations sin activar, `/cdn-cgi/image/` responde
 * 404: prender la variable antes dejaría la tienda SIN UNA SOLA FOTO. El orden es: el
 * dueño activa Transformations, se prueba una dirección a mano, y recién ahí la variable.
 *
 * ⚠️ **Los anchos son TRES y nadie puede pedir otro.** El plan gratis cuenta 5.000
 * transformaciones únicas al mes (foto × ancho). Un ancho libre por componente las gasta
 * sin que nadie lo decida; por eso `fotoAchicada` sube cualquier pedido al siguiente de
 * la lista.
 *
 * `onerror=redirect`: si Cloudflare no puede transformar una foto, redirige a la
 * original en vez de devolver un error.
 */
export const ANCHOS_DE_FOTO = [400, 800, 1200] as const;

/**
 * El `sizes` de cada lugar donde va una foto: cuánto ocupa en pantalla.
 * Sale de la grilla de `global.css` (`.shop-grid`: 1 columna hasta 560 px, 2 hasta 900,
 * 3 después dentro de un contenedor de ~1200). ⚠️ Si la grilla cambia, esto cambia.
 */
export const TAMANOS = {
  tarjeta: '(max-width: 560px) 100vw, (max-width: 900px) 50vw, 400px',
  /** Las de la portada: 2 por fila en el teléfono, 3 en el resto. */
  categoria: '(max-width: 700px) 50vw, 400px',
} as const;

/** Ancho fijo de la galería de la ficha y de la miniatura del carrito. */
export const ANCHO_DE_GALERIA = 1200;
export const ANCHO_DE_MINIATURA = 400;

/** El dominio de las fotos que Cloudflare puede achicar; vacío = función apagada. */
export function hostDeFotos(): string {
  return ((import.meta.env.PUBLIC_FOTOS_ACHICAR as string | undefined) ?? '').trim();
}

const NO_SE_ACHICA = /\.(svg|gif)$/i;
const anchoPermitido = (ancho: number) =>
  ANCHOS_DE_FOTO.find((a) => a >= ancho) ?? ANCHOS_DE_FOTO[ANCHOS_DE_FOTO.length - 1];

/** Las partes de una foto que SÍ se puede achicar, o `null`. */
function achicable(src: string, host: string): URL | null {
  // Sin un `if (!host)`: con la variable vacía ningún dominio real es igual a ''.
  if (!src.startsWith('https://')) return null;
  let url: URL;
  try {
    url = new URL(src);
  } catch {
    return null;
  }
  if (url.host !== host) return null;
  if (url.pathname.startsWith('/cdn-cgi/') || NO_SE_ACHICA.test(url.pathname)) return null;
  return url;
}

/** La foto a ese ancho. Si no se puede achicar, la misma dirección que entró. */
export function fotoAchicada(src: string, ancho: number, host: string = hostDeFotos()): string {
  const url = achicable(src, host);
  if (!url) return src;
  return `${url.origin}/cdn-cgi/image/width=${anchoPermitido(ancho)},format=auto,onerror=redirect${url.pathname}${url.search}`;
}

/** El `srcset` con los anchos de la lista, o `undefined` si la foto no se achica. */
export function srcsetDeFoto(src: string, host: string = hostDeFotos()): string | undefined {
  if (!achicable(src, host)) return undefined;
  return ANCHOS_DE_FOTO.map((a) => `${fotoAchicada(src, a, host)} ${a}w`).join(', ');
}
