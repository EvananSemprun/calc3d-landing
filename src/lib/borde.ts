/**
 * La mitad de la vista previa que SOLO existe en Cloudflare (2026-12-19): `HTMLRewriter`,
 * los archivos ya construidos (el enlace `ASSETS` de Pages) y la caché del borde. La usan las tres
 * Functions de `functions/`; toda la lógica está en `vista-previa.ts`, que sí tiene tests.
 *
 * ⚠️ **Este archivo no corre en ningún test** (node no tiene `HTMLRewriter`) y
 * `astro preview` no ejecuta Functions: se prueba en una vista previa de Pages. Por eso
 * es lo más corto posible.
 *
 * ⚠️ Los tipos del runtime van declarados a mano para no sumar `@cloudflare/workers-types`.
 */
import { CASCARAS, atender, paginaDeRuta, reescrituras, type Entorno } from './vista-previa';

interface Elemento {
  setInnerContent(texto: string): void;
  setAttribute(nombre: string, valor: string): void;
  remove(): void;
  append(contenido: string, opciones?: { html: boolean }): void;
}
interface Reescritor {
  on(selector: string, manejador: { element(el: Elemento): void }): Reescritor;
  transform(res: Response): Response;
}
declare const HTMLRewriter: new () => Reescritor;

interface Contexto {
  request: Request;
  env: { ASSETS: { fetch(entrada: Request | URL | string): Promise<Response> }; PUBLIC_API_URL?: string };
  waitUntil(promesa: Promise<unknown>): void;
}

/** La API tiene 10 s de espera en el navegador; acá quien espera es WhatsApp, y no espera. */
const ESPERA_MS = 2500;
/**
 * Cinco minutos en la caché del borde. La API pública limita 120 por minuto POR IP, y
 * acá todas las peticiones salen de Cloudflare: sin caché, un enlace que se comparte en
 * un grupo gastaría el límite de todos. El costo: un precio cambiado tarda hasta cinco
 * minutos en verse en la vista previa (la página en sí lo muestra al instante).
 */
const CACHE_SEGUNDOS = 300;

const reescribir: Entorno['reescribir'] = (res, meta) => {
  let reescritor = new HTMLRewriter();
  for (const r of reescrituras(meta)) {
    reescritor = reescritor.on(r.selector, {
      element(el) {
        if (r.quitar) el.remove();
        // `setInnerContent` y `setAttribute` escapan el texto: el nombre de un producto
        // no puede inyectar HTML.
        if (r.texto !== undefined) el.setInnerContent(r.texto);
        if (r.atributo) el.setAttribute(r.atributo[0], r.atributo[1]);
        if (r.agregar) el.append(r.agregar, { html: true });
      },
    });
  }
  return reescritor.transform(res);
};

function pedirJsonCon(c: Contexto): Entorno['pedirJson'] {
  return async (url) => {
    const cache = (caches as unknown as { default?: Cache }).default;
    const clave = new Request(url);
    const guardada = await cache?.match(clave).catch(() => undefined);
    if (guardada) return guardada.json();

    const res = await fetch(url, { headers: { accept: 'application/json' }, signal: AbortSignal.timeout(ESPERA_MS) });
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`La API respondió ${res.status}`);
    const texto = await res.text();
    if (cache) {
      const copia = new Response(texto, {
        headers: { 'content-type': 'application/json', 'cache-control': `public, max-age=${CACHE_SEGUNDOS}` },
      });
      c.waitUntil(cache.put(clave, copia).catch(() => undefined));
    }
    return JSON.parse(texto);
  };
}

export async function alPedir(c: Contexto): Promise<Response> {
  // Desestructurado a propósito: `env.spec.ts` toma todo «env punto NOMBRE» —también en un
  // comentario— por una variable de
  // entorno, y `ASSETS` es el enlace de Pages a los archivos construidos, no una variable.
  const { ASSETS: archivos, PUBLIC_API_URL: api = '' } = c.env;
  const activo: Entorno['activo'] = (ruta) => archivos.fetch(new URL(ruta, c.request.url));
  try {
    return await atender(c.request, {
      api: api.replace(/\/+$/, ''),
      activo,
      pedirJson: pedirJsonCon(c),
      reescribir,
    });
  } catch {
    // Último recurso: lo que había antes de que esto existiera.
    const pagina = paginaDeRuta(new URL(c.request.url).pathname);
    return activo(pagina ? CASCARAS[pagina.tipo] : new URL(c.request.url).pathname);
  }
}
