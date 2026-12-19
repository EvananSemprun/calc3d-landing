/**
 * VISTA PREVIA AL COMPARTIR Y SEO DE LAS PÁGINAS QUE SE ARMAN EN EL NAVEGADOR (2026-12-19).
 *
 * Desde el 2026-12-10 fichas, categorías y colecciones salen de UNA página fija cada una
 * (`src/pages/cascaras/`), así que su HTML decía «Banano Lab» y nada más: WhatsApp y
 * Google no ejecutan JS. Una Pages Function (`functions/`) toma esa página fija ya
 * construida y le reescribe el `<head>` con el dato real de la API.
 *
 * Acá vive TODO lo que no necesita el runtime de Cloudflare, para poder probarlo en node.
 * Lo que sí lo necesita (`HTMLRewriter`, la caché del borde) está en `borde.ts` y entra
 * por `Entorno`.
 *
 * ⚠️ **La regla que manda: ante cualquier duda, la página fija TAL CUAL.** API caída, dato
 * raro, reescritura rota: el visitante ve lo mismo que veía antes de que esto existiera.
 * Nunca un error.
 *
 * ⚠️ Solo imports RELATIVOS en esta cadena (nada de `@/`): la empaqueta el build de
 * Functions de Pages, que no conoce los alias de Astro.
 */
import { jsonLdDeProducto } from './ficha';
import { NEGOCIO } from './negocio';
import { rutaDeCategoria } from './paginacion';
import { rutaDeColeccion } from './portada';
import { adapt, rutaFicha, type ProductoApi } from './producto';

export type PaginaDeRuta =
  | { tipo: 'producto'; slug: string }
  | { tipo: 'categoria'; cat: string; sub: string | null }
  | { tipo: 'coleccion'; slug: string };

/** La página fija que atiende cada familia. Con barra final: sin ella Pages redirige. */
export const CASCARAS: Record<PaginaDeRuta['tipo'], string> = {
  producto: '/cascaras/producto/',
  categoria: '/cascaras/categoria/',
  coleccion: '/cascaras/coleccion/',
};

/**
 * Qué página es una dirección, o `null` si no es de la Function.
 *
 * ⚠️ `null` significa «déjala pasar sin tocar». `public/_routes.json` ya acota qué
 * direcciones llegan hasta acá, pero esta es la segunda llave: si Pages emparejara
 * distinto de como lo interpreta `routes.spec.ts`, `/tienda/` seguiría saliendo entera.
 */
export function paginaDeRuta(ruta: string): PaginaDeRuta | null {
  let partes: string[];
  try {
    partes = ruta.split('/').filter(Boolean).map(decodeURIComponent);
  } catch {
    return null; // un `%` mal codificado no es de nadie
  }
  const [familia, a, b] = partes;
  if (familia === 'producto' && partes.length === 2) return { tipo: 'producto', slug: a };
  if (familia === 'coleccion' && partes.length === 2) return { tipo: 'coleccion', slug: a };
  if (familia === 'tienda' && (partes.length === 2 || partes.length === 3)) {
    return { tipo: 'categoria', cat: a, sub: b ?? null };
  }
  return null;
}

/** La dirección de la API pública que tiene el dato de esa página. */
export function rutaDeApi(pagina: PaginaDeRuta): string {
  if (pagina.tipo === 'producto') return `/public/store/products/${encodeURIComponent(pagina.slug)}`;
  if (pagina.tipo === 'coleccion') return `/public/store/coleccion/${encodeURIComponent(pagina.slug)}`;
  return '/public/store/categories';
}

export interface MetaDePagina {
  titulo: string;
  /** `null` = no tocar la que ya trae la página fija (no se inventa un texto). */
  descripcion: string | null;
  canonica: string;
  /** `null` = no tocar la imagen de marca que ya trae la página fija. */
  imagen: string | null;
  tipoOg: 'product' | 'website';
  jsonLd: Record<string, unknown> | null;
}

const LARGO_DE_DESCRIPCION = 160;

/** Recorta en una palabra entera: una descripción partida a media palabra se ve rota. */
function recortar(texto: string): string {
  const limpio = texto.replace(/\s+/g, ' ').trim();
  if (limpio.length <= LARGO_DE_DESCRIPCION) return limpio;
  const corte = limpio.slice(0, LARGO_DE_DESCRIPCION - 1);
  const espacio = corte.lastIndexOf(' ');
  return `${(espacio > 0 ? corte.slice(0, espacio) : corte).trimEnd()}…`;
}

const fotoDe = (p: ProductoApi): string | null => p.images?.[0]?.url ?? p.image?.url ?? null;
const conMarca = (texto: string) => `${texto} — ${NEGOCIO.nombre}`;

export function metaDeProducto(p: ProductoApi, origen: string): MetaDePagina {
  const canonica = origen + rutaFicha(p.slug);
  const texto = p.summary?.trim() || p.description?.trim() || '';
  const descripcion = texto ? recortar(texto) : null;
  const imagen = fotoDe(p);
  return {
    titulo: conMarca(p.name),
    descripcion,
    canonica,
    imagen,
    tipoOg: 'product',
    jsonLd: jsonLdDeProducto(adapt(p), {
      descripcion: descripcion ?? p.name,
      ...(imagen ? { imagen } : {}),
      url: canonica,
    }),
  };
}

interface CategoriaApi {
  slug: string;
  name: string;
  parentSlug?: string | null;
}

/**
 * `null` si la categoría no existe —o la subcategoría no es hija de esa madre—: ahí la
 * página fija dice «no existe» y no hay nada que afirmar en el `<head>`.
 */
export function metaDeCategoria(
  categorias: CategoriaApi[],
  cat: string,
  sub: string | null,
  origen: string,
): MetaDePagina | null {
  const madre = categorias.find((c) => c.slug === cat);
  if (!madre) return null;
  const elegida = sub === null ? madre : categorias.find((c) => c.slug === sub && c.parentSlug === cat);
  if (!elegida) return null;
  return {
    titulo: conMarca(elegida.name),
    descripcion: null,
    canonica: origen + rutaDeCategoria(cat, sub),
    imagen: null,
    tipoOg: 'website',
    jsonLd: null,
  };
}

interface ColeccionApi {
  slug: string;
  titulo: string;
  subtitulo?: string | null;
  productos?: ProductoApi[] | null;
}

export function metaDeColeccion(c: ColeccionApi, origen: string): MetaDePagina {
  const primero = c.productos?.[0];
  return {
    titulo: conMarca(c.titulo),
    descripcion: c.subtitulo?.trim() ? recortar(c.subtitulo) : null,
    canonica: origen + rutaDeColeccion(c.slug),
    imagen: primero ? fotoDe(primero) : null,
    tipoOg: 'website',
    jsonLd: null,
  };
}

const esTexto = (v: unknown): v is string => typeof v === 'string' && v.trim() !== '';

/** Del JSON de la API a la meta. `null` ante cualquier forma que no sea la esperada. */
export function metaDe(pagina: PaginaDeRuta, datos: unknown, origen: string): MetaDePagina | null {
  if (!datos || typeof datos !== 'object') return null;
  const d = datos as Record<string, unknown>;
  if (pagina.tipo === 'producto') {
    return esTexto(d.slug) && esTexto(d.name) && typeof d.priceUsd === 'number'
      ? metaDeProducto(d as unknown as ProductoApi, origen)
      : null;
  }
  if (pagina.tipo === 'coleccion') {
    return esTexto(d.slug) && esTexto(d.titulo) ? metaDeColeccion(d as unknown as ColeccionApi, origen) : null;
  }
  return Array.isArray(d.categories)
    ? metaDeCategoria(d.categories as CategoriaApi[], pagina.cat, pagina.sub, origen)
    : null;
}

/**
 * JSON-LD listo para ir dentro de un `<script>`. `JSON.stringify` no escapa `<`: un
 * `</script>` en un texto que escribió el dueño cerraría la etiqueta. Misma regla que
 * `Base.astro`.
 */
export function jsonLdSeguro(datos: unknown): string {
  return JSON.stringify(datos).replace(/</g, '\\u003c');
}

export interface Reescritura {
  selector: string;
  texto?: string;
  atributo?: [nombre: string, valor: string];
  quitar?: true;
  /** HTML que se agrega al final del elemento. Solo sale de `jsonLdSeguro`. */
  agregar?: string;
}

/**
 * Qué se le cambia al `<head>` de la página fija.
 *
 * ⚠️ Se QUITA el `noindex`: la página fija lo lleva porque sola no dice nada, pero con el
 * dato puesto es una página de verdad, con su canónica. Si la API no contesta no se
 * reescribe nada y el `noindex` se queda: es lo correcto para una página vacía.
 *
 * ⚠️ Son reescrituras de etiquetas que YA existen: la canónica y `og:url` solo están si
 * el build tuvo `PUBLIC_SITE_URL` (ver `Base.astro`). En producción lo tiene.
 */
export function reescrituras(meta: MetaDePagina): Reescritura[] {
  const lista: Reescritura[] = [
    { selector: 'title', texto: meta.titulo },
    { selector: 'meta[property="og:title"]', atributo: ['content', meta.titulo] },
    { selector: 'link[rel="canonical"]', atributo: ['href', meta.canonica] },
    { selector: 'meta[property="og:url"]', atributo: ['content', meta.canonica] },
    { selector: 'meta[property="og:type"]', atributo: ['content', meta.tipoOg] },
    { selector: 'meta[name="robots"]', quitar: true },
  ];
  if (meta.descripcion) {
    lista.push(
      { selector: 'meta[name="description"]', atributo: ['content', meta.descripcion] },
      { selector: 'meta[property="og:description"]', atributo: ['content', meta.descripcion] },
    );
  }
  if (meta.imagen) lista.push({ selector: 'meta[property="og:image"]', atributo: ['content', meta.imagen] });
  if (meta.jsonLd) {
    lista.push({ selector: 'head', agregar: `<script type="application/ld+json">${jsonLdSeguro(meta.jsonLd)}</script>` });
  }
  return lista;
}

/**
 * Las del bloque `/*` de `public/_headers`. ⚠️ Pages NO aplica `_headers` a lo que
 * responde una Function, así que van a mano; `vista-previa.spec.ts` exige que sean
 * exactamente las del archivo, para que no se separen.
 */
export const CABECERAS_DE_SEGURIDAD: Record<string, string> = {
  'Strict-Transport-Security': 'max-age=15552000; includeSubDomains',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'geolocation=(), microphone=(), camera=()',
};

function conCabeceras(res: Response): Response {
  const copia = new Response(res.body, res);
  for (const [nombre, valor] of Object.entries(CABECERAS_DE_SEGURIDAD)) copia.headers.set(nombre, valor);
  return copia;
}

/** Lo que pone el borde: así `atender` se prueba sin Cloudflare. */
export interface Entorno {
  /** Base de la API pública, sin barra final. Vacía = no se pregunta nada. */
  api: string;
  /** Un archivo del sitio ya construido, por su ruta. */
  activo: (ruta: string) => Promise<Response>;
  /** El JSON de esa dirección; `null` si la API dice que no existe; lanza si falla. */
  pedirJson: (url: string) => Promise<unknown | null>;
  reescribir: (res: Response, meta: MetaDePagina) => Response;
}

export async function atender(request: Request, entorno: Entorno): Promise<Response> {
  const url = new URL(request.url);
  const pagina = paginaDeRuta(url.pathname);
  // No es nuestra: sale el archivo de esa misma dirección, como si la Function no existiera.
  if (!pagina) return conCabeceras(await entorno.activo(url.pathname));

  const cascara = await entorno.activo(CASCARAS[pagina.tipo]);
  const esLectura = request.method === 'GET' || request.method === 'HEAD';
  if (cascara.status !== 200 || !esLectura || !entorno.api) return conCabeceras(cascara);

  try {
    const datos = await entorno.pedirJson(entorno.api + rutaDeApi(pagina));
    const meta = metaDe(pagina, datos, url.origin);
    return conCabeceras(meta ? entorno.reescribir(cascara, meta) : cascara);
  } catch {
    return conCabeceras(cascara);
  }
}
