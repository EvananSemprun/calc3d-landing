import type { Categoria } from './catalogo';
import { listadosDe, type Listado } from './paginacion';
import type { ProductoVitrina } from './producto';

/**
 * Qué muestra una dirección `/tienda/<cat>/` o `/tienda/<cat>/<sub>/`.
 *
 * Desde el 2026-12-10 esas páginas no se generan en el build: una sola página fija
 * (`/cascaras/categoria/`) atiende todas y decide acá qué dibujar. Así una categoría que
 * el dueño crea en el panel se ve al instante, sin reconstruir el sitio.
 *
 * ⚠️ **Lo decide `listadosDe`, la MISMA función de siempre.** Si el navegador listara por
 * su cuenta, el día que cambie la regla la tienda diría una cosa en una página y otra en
 * la siguiente.
 */
export type Resolucion =
  | { tipo: 'listado'; listado: Listado; listados: Listado[] }
  | { tipo: 'vacia'; nombre: string }
  | { tipo: 'no-existe' };

export interface RutaDeCategoria {
  cat: string;
  sub: string | null;
}

/** Los slugs de una dirección de categoría; `null` si la dirección no es una. */
export function slugsDeRuta(pathname: string): RutaDeCategoria | null {
  const m = /^\/tienda\/([^/]+)(?:\/([^/]+))?\/?$/.exec(pathname);
  if (!m) return null;
  try {
    const cat = decodeURIComponent(m[1]).toLowerCase();
    const sub = m[2] ? decodeURIComponent(m[2]).toLowerCase() : null;
    return { cat, sub };
  } catch {
    return null; // un %XX roto no es una categoría
  }
}

export function resolverCategoria(
  ruta: RutaDeCategoria,
  categorias: readonly Categoria[],
  productos: readonly ProductoVitrina[],
): Resolucion {
  const listados = listadosDe(categorias, productos);
  const listado = listados.find(
    (l) => l.cat.toLowerCase() === ruta.cat && (l.sub?.toLowerCase() ?? null) === ruta.sub,
  );
  if (listado) return { tipo: 'listado', listado, listados };

  // ⚠️ Una categoría sin productos publicados NO es «no existe»: el dueño la creó y la
  // va a llenar. Decisión del dueño (2026-12-10): sigue escondida en chips y pie, y su
  // dirección lo dice en vez de dar un error.
  const porSlug = (slug: string) => categorias.find((c) => c.slug.toLowerCase() === slug);
  const existe = new Set(categorias.map((c) => c.slug.toLowerCase()));
  const madreDe = (c: Categoria) => {
    const m = c.parentSlug?.toLowerCase();
    return m && existe.has(m) ? m : null; // madre borrada = raíz, como en listadosDe
  };

  const pedida = porSlug(ruta.sub ?? ruta.cat);
  if (!pedida) return { tipo: 'no-existe' };
  const esperada = ruta.sub ? ruta.cat : null;
  if (madreDe(pedida) !== esperada) return { tipo: 'no-existe' };
  return { tipo: 'vacia', nombre: pedida.nombre };
}
