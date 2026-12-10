# La tienda lee todo de la API, sin build — plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Que toda dirección de categoría, producto y colección de la tienda se arme en el navegador desde la API, así lo que el dueño carga en el panel se ve sin reconstruir el sitio.

**Architecture:** Las rutas dinámicas de Astro (`getStaticPaths`) se reemplazan por tres páginas fijas («cáscaras») que leen el slug de `location.pathname` y piden los datos a la API; `public/_redirects` reescribe (200) cada familia de direcciones a su cáscara. El buscador y los enlaces del pie pasan a leer de la API. Las funciones puras que ya derivan listados, banners y relacionados se reusan tal cual en el navegador.

**Tech Stack:** Astro 7 (output static) + React islands + Tailwind 4, Vitest (proyectos `node`/`dom`/`dist`), Cloudflare Pages.

**Spec:** `../calc3d-api/docs/superpowers/specs/2026-12-10-tienda-sin-build-design.md`

## Global Constraints

- Repo `calc3d-landing`. Español en textos, comentarios y errores; tuteo en lo que lee el cliente («Vuelve al catálogo», nunca voseo).
- Sin dependencias nuevas.
- **Ninguna regla de `_redirects` puede coincidir con una página estática que siga existiendo** (`/`, `/tienda/`, `/impresion-3d/`, `/404`, assets): Pages aplica `_redirects` ANTES que los archivos (incidente 2026-11-08).
- Lo que se deriva en el navegador usa las MISMAS funciones puras de `lib/` (`listadosDe`, `vistaDeListado`, `bannerDeCategoria`, `rutasDeListados`, `relacionadosDe`, `raicesConProductos`, `indiceDeBusqueda`). Nada se re-implementa.
- Categoría sin productos publicados: **escondida** en chips y pie; su dirección dice «Por ahora no hay productos en esta categoría.» + botón «Ver el catálogo» (decisión del dueño 2026-12-10).
- «No existe» = el slug no está en `listadosDe` **ni** en las categorías de la API.
- `/tienda/sin-categoria/` se conserva (lo arma `listadosDe`).
- Las cáscaras: `noindex`, fuera del sitemap.
- Tests: `pnpm test` (node + dom) verde al final de cada tarea; todo test nuevo se valida rompiéndolo a propósito con una mutación que **compile**. Restaurar mutaciones con una copia `cp`, **nunca** `git checkout --`.
- Commit por tarea en `main`. **Nunca `git push`** sin el OK explícito del dueño en el chat: un push a `main` ES un despliegue de producción.

## Review Focus

1. **Una regla de `_redirects` que atrapa una página estática** (`/tienda/` con `:cat` vacío, `/tienda/index.html`, `/indice-busqueda.json` si sobreviviera) → la página real tiene que seguir saliendo. Lo cubre el test de `_redirects` de la Tarea 7 y la verificación de la Tarea 10.
2. **Navegación con el `ClientRouter`**: la caché de peticiones vive en el módulo y sobrevive a navegar; un catálogo cacheado para siempre volvería a esconder lo nuevo. Lo cubre el test de vencimiento de la Tarea 1.
3. **Slug con mayúsculas, acentos codificados (`%C3%B1`) o sin barra final** → resuelve igual que el canónico. Tarea 2.
4. **API caída en una cáscara** → mensaje con «Reintentar», nunca un esqueleto eterno. Tareas 4-6.
5. **El `<title>` de la pestaña** mientras carga y después (marca sola → nombre). Tareas 4-6.

---

### Task 1: Peticiones compartidas y con vencimiento

**Files:**
- Create: `src/lib/una-vez.ts`, `src/lib/una-vez.spec.ts`
- Create: `src/lib/tienda-vivo.ts`

**Interfaces:**
- Produces: `pedirUnaVez<T>(clave: string, cargar: () => Promise<T>, ahora?: () => number): Promise<T>`; `VIGENCIA_MS = 10_000`; `olvidarTodo(): void` (para tests). En `tienda-vivo.ts`: `productosEnVivo()`, `completosEnVivo()`, `categoriasEnVivo()`, `infoEnVivo()`, `bannersEnVivo()` → cada una `pedirUnaVez('<clave>', fetchX)`.

- [ ] **Step 1: Tests** (`una-vez.spec.ts`):
  - `dos pedidos seguidos de la misma clave hacen UNA sola carga` (dos llamadas → `cargar` llamado 1 vez, las dos resuelven al mismo valor).
  - `claves distintas no se mezclan`.
  - `pasada la vigencia se vuelve a cargar` (reloj falso: `ahora` 0 → 1 carga; `ahora` 10_001 → 2 cargas). *Por qué:* el `ClientRouter` conserva el módulo entre navegaciones; sin vencimiento, una categoría nueva no aparecería hasta recargar a mano.
  - `una carga que falla no queda guardada` (rechaza → el siguiente pedido vuelve a llamar a `cargar`).
- [ ] **Step 2:** `pnpm vitest run src/lib/una-vez.spec.ts` → FAIL (módulo no existe).
- [ ] **Step 3:** Implementar `una-vez.ts` (Map clave → `{promesa, desde}`; al rechazar se borra) y `tienda-vivo.ts`.
- [ ] **Step 4:** Mismo comando → PASS. Mutación: quitar el borrado al rechazar → 1 rojo.
- [ ] **Step 5: Commit** `feat(tienda): peticiones compartidas con vencimiento`.

### Task 2: Resolver una dirección de categoría

**Files:**
- Create: `src/lib/resolver-categoria.ts`, `src/lib/resolver-categoria.spec.ts`

**Interfaces:**
- Consumes: `listadosDe`, `Listado`, `Categoria`, `SLUG_SIN_CATEGORIA`.
- Produces:
  ```ts
  slugsDeRuta(pathname: string): { cat: string; sub: string | null } | null
  type Resolucion =
    | { tipo: 'listado'; listado: Listado; listados: Listado[] }
    | { tipo: 'vacia'; nombre: string }
    | { tipo: 'no-existe' };
  resolverCategoria(ruta: { cat: string; sub: string | null }, categorias: Categoria[], productos: ProductoVitrina[]): Resolucion
  ```

- [ ] **Step 1: Tests:**
  - `slugsDeRuta`: `/tienda/navidad/` → `{cat:'navidad', sub:null}`; `/tienda/navidad` (sin barra) igual; `/tienda/navidad/arboles/` → `{cat:'navidad', sub:'arboles'}`; `/tienda/espa%C3%B1a/` → `cat:'españa'`; `/tienda/` → `null`; `/tienda/a/b/c/` → `null`; `/producto/x/` → `null`.
  - `resolverCategoria`: raíz con productos → `listado` con ese `cat`; subcategoría → `listado` con `sub`; `sin-categoria` con un huérfano → `listado` con `sinCategoria: true`; categoría de la API sin productos publicados → `{tipo:'vacia', nombre}`; slug desconocido → `no-existe`; hija con la madre EQUIVOCADA en la URL → `no-existe`; slug en mayúsculas (`/tienda/Navidad/`) → mismo `listado` que `navidad`.
- [ ] **Step 2:** `pnpm vitest run src/lib/resolver-categoria.spec.ts` → FAIL.
- [ ] **Step 3:** Implementar. Busca en `listadosDe(...)` por `cat`+`sub` (comparando en minúscula); si no está, mira si el slug (el de `sub` si hay, si no el de `cat`) es una categoría de la API → `vacia`; si no, `no-existe`.
- [ ] **Step 4:** PASS. Mutación: devolver `no-existe` en vez de `vacia` → 1 rojo.
- [ ] **Step 5: Commit** `feat(tienda): resolver una dirección de categoría en el navegador`.

### Task 3: La cabecera de una categoría en React

**Files:**
- Create: `src/components/catalogo/CabeceraCategoria.tsx`, `CabeceraCategoria.spec.tsx`
- Modify: `src/components/catalogo/ListadoCatalogo.astro` (queda solo para el catálogo general)

**Interfaces:**
- Produces: `CabeceraCategoria({ listado, banners, rutasDeCategoria }: { listado: Listado; banners: Banner[]; rutasDeCategoria: Record<string,string> })` — migas, `BannerCategoriaEnVivo` (inicial = `bannerDeCategoria(banners, sub ?? cat)`), `<h1>`, botón «← madre» en una subcategoría, insignias de hijas con su `n`. Mismo marcado y clases que la rama de categoría de hoy en `ListadoCatalogo.astro` (copiar de ahí).

- [ ] **Step 1: Tests:** raíz → h1 con el nombre, migas «Tienda / Navidad», una insignia por hija con «Árboles · 3», sin botón de volver; subcategoría → migas con la madre enlazada a `/tienda/<madre>/` y botón «← Madre»; sin hijas → no hay lista de subcategorías.
- [ ] **Step 2:** FAIL. **Step 3:** Implementar; borrar de `ListadoCatalogo.astro` la rama de categoría (`deCategoria`) y su prop, dejando el general idéntico. **Step 4:** PASS + `pnpm check` limpio. Mutación: no dibujar las hijas → rojo.
- [ ] **Step 5: Commit** `refactor(tienda): la cabecera de categoría pasa a React`.

### Task 4: Cáscara de categoría

**Files:**
- Create: `src/components/catalogo/CatalogoPorRuta.tsx`, `CatalogoPorRuta.spec.tsx`, `src/components/catalogo/EsqueletoCatalogo.tsx`
- Create: `src/pages/cascaras/categoria.astro`

**Interfaces:**
- Consumes: Tareas 1-3, `Catalogo`, `vistaDeListado`, `rutasDeListados`, `raicesConProductos`.
- Produces: `CatalogoPorRuta()` (sin props). Estados: cargando (esqueleto, `document.title` = marca sola), `listado` (`CabeceraCategoria` + `Catalogo` con `vistaDeListado(listado.productos)`, chips = `raicesConProductos` sin `n`; título `Nombre · Madre — <businessName>` como hoy), `vacia` (h1 con el nombre + «Por ahora no hay productos en esta categoría.» + enlace «Ver el catálogo» a `/tienda/`), `no-existe` («Esta categoría no existe o ya no está publicada.» + «Ver el catálogo»), error de API («No pudimos cargar el catálogo.» + botón «Reintentar» que recarga).

- [ ] **Step 1: Tests** (moquear `tienda-vivo`, fijar `location.pathname`): los cinco estados; que `/tienda/navidad/arboles/` muestre solo los productos de la subcategoría; que el título de la pestaña cambie al nombre al cargar.
- [ ] **Step 2:** FAIL. **Step 3:** Implementar; la página `cascaras/categoria.astro` usa `Base` con `noindex`, título = solo la marca, y monta `<CatalogoPorRuta client:load />` + `CtaCotizar` como el listado de hoy. **Step 4:** PASS. Mutación: ignorar `sub` → rojo.
- [ ] **Step 5: Commit** `feat(tienda): cáscara de categoría armada desde la API`.

### Task 5: Cáscara de ficha

**Files:**
- Create: `src/components/ficha/FichaPorRuta.tsx`, `FichaPorRuta.spec.tsx`
- Create: `src/pages/cascaras/producto.astro`

**Interfaces:**
- Consumes: `completosEnVivo`, `categoriasEnVivo`, `bannersEnVivo`, `infoEnVivo`, `FichaEnVivo` (con `inicial` y `slug`), `RelacionadosEnVivo`, `relacionadosDe`, `rutaDeSlug`.
- Produces: `FichaPorRuta()`. Lee el slug como hoy `FichaEnVivo` (de `/producto/<slug>/`). Con la lista completa: busca el producto por `id`; si está → migas (Tienda / su categoría / nombre), `BannerCategoriaEnVivo`, `FichaEnVivo inicial={p}`, `RelacionadosEnVivo` con `relacionadosDe(lista, p)`; si no está → `FichaEnVivo inicial={null}`, que ya resuelve el «no existe» contra la API. El título lo sigue poniendo `FichaEnVivo` (`tituloDeFicha`).

- [ ] **Step 1: Tests:** producto de la lista → migas con su categoría y los relacionados; producto ausente → se monta `FichaEnVivo` con `inicial` null; API caída → mensaje con «Reintentar».
- [ ] **Step 2-4:** FAIL → implementar (página con `noindex`) → PASS. Mutación: no pasar los relacionados → rojo.
- [ ] **Step 5: Commit** `feat(tienda): cáscara de ficha armada desde la API`.

### Task 6: Cáscara de colección

**Files:**
- Create: `src/pages/cascaras/coleccion.astro`
- Test: `src/components/catalogo/PaginaColeccion.spec.tsx` (ya existe; agregar caso)

**Interfaces:**
- Consumes: `PaginaColeccion inicial={null}` (ya lee el slug de la URL), `infoEnVivo` para la tasa.

- [ ] **Step 1:** Agregar test: con `inicial` null y `location.pathname = /coleccion/navidad/`, pide `fetchColeccionPorSlug('navidad')`. (Si ya está cubierto, anotarlo y seguir.)
- [ ] **Step 2-4:** La página con `noindex`, migas «Tienda / …» y la isla. La tasa: la isla la toma de `infoEnVivo()` en vez de recibirla horneada si hace falta; si no, la horneada del build vale (es un dato de presentación). PASS.
- [ ] **Step 5: Commit** `feat(tienda): cáscara de colección`.

### Task 7: Borrar las rutas horneadas, `_redirects` y la 404

**Files:**
- Delete: `src/pages/tienda/[categoria]/` (las dos), `src/pages/producto/[slug].astro`, `src/pages/coleccion/[slug].astro`, `src/components/ficha/RescatarProducto.tsx`, `src/components/catalogo/RescatarColeccion.tsx`, y `rutasDeListado` de `lib/tienda-build.ts` si queda sin uso.
- Modify: `src/pages/404.astro` (solo el cartel, sin rescates ni el `<script is:inline>`), `astro.config.mjs` (filtro del sitemap: fuera `/cascaras/`).
- Create: `public/_redirects`, `src/lib/redirects.spec.ts`
- Modify: `src/dist-sin-js.spec.ts` (lo que buscaba en `tienda/<cat>/index.html` pasa a `tienda/index.html`)

- [ ] **Step 1: Test** `redirects.spec.ts` (lee `public/_redirects` y lo interpreta con un emparejador mínimo de placeholders `:x` y `*`, escrito en el test):
  - `/tienda/navidad/`, `/tienda/navidad`, `/tienda/navidad/arboles/`, `/tienda/navidad/arboles` → `/cascaras/categoria/` con 200.
  - `/producto/llavero/`, `/producto/llavero` → `/cascaras/producto/` 200; `/coleccion/navidad/` → `/cascaras/coleccion/` 200.
  - **Ninguna regla atrapa** `/`, `/tienda/`, `/tienda/index.html`, `/impresion-3d/`, `/404.html`, `/_astro/x.js`, `/sitemap-index.xml`.
  - `/tienda/a/b/c/` no coincide con ninguna regla.
- [ ] **Step 2:** FAIL. **Step 3:** Escribir `_redirects`, borrar lo listado, ajustar 404 y sitemap. **Step 4:** `pnpm test` y `pnpm check` verdes; `PUBLIC_API_URL=http://localhost:3001/api pnpm build` y `pnpm test:dist` verdes, y en `dist/` no queda ningún `tienda/*/index.html` ni `producto/*/index.html`, y existen los tres `cascaras/*/index.html`. Mutación: una regla `/tienda/*` → rojo.
- [ ] **Step 5: Commit** `feat(tienda): las direcciones de categoría, producto y colección van a sus cáscaras`.

### Task 8: Buscador desde la API

**Files:**
- Modify: `src/components/catalogo/Buscador.tsx`; Delete: `src/pages/indice-busqueda.json.ts`
- Test: `src/components/catalogo/Buscador.spec.tsx` (crear si no existe)

- [ ] **Step 1: Test:** al enfocar, pide `productosEnVivo()` (no `fetch('/indice-busqueda.json')`) y encuentra un producto por nombre; si falla, el campo queda en estado de error y reintenta al volver a enfocar (como hoy).
- [ ] **Step 2-4:** FAIL → `pedirIndice` usa `productosEnVivo().then(indiceDeBusqueda)` → PASS. Mutación: no construir el índice → rojo.
- [ ] **Step 5: Commit** `feat(tienda): el buscador lee el catálogo de la API`.

### Task 9: Enlaces de categorías del pie en vivo

**Files:**
- Create: `src/components/CategoriasDelPie.tsx`, `CategoriasDelPie.spec.tsx`
- Modify: `src/components/Footer.astro` (el `#footerCats` monta la isla con lo horneado como `inicial`)

**Interfaces:**
- Produces: `CategoriasDelPie({ inicial }: { inicial: {slug,nombre}[] })` con `useEnVivo(inicial, () => Promise.all([categoriasEnVivo(), productosEnVivo()]).then(([c,p]) => raicesConProductos(c,p)))`; enlaces `/tienda/<slug>/`.

- [ ] **Step 1: Test:** arranca con lo horneado; al responder la API aparece una categoría nueva con productos; una vacía no aparece; con la API caída se quedan las horneadas.
- [ ] **Step 2-4:** FAIL → implementar (`client:idle`) → PASS. Mutación: no reemplazar con lo de la API → rojo.
- [ ] **Step 5: Commit** `feat(tienda): las categorías del pie se actualizan solas`.

### Task 10: Documentación y verificación en una vista previa de Pages

**Files:**
- Modify: `CLAUDE.md` de `calc3d-landing` (secciones «El build hornea, y el navegador REFRESCA», «El enlace de un producto que todavía no tiene página» y la decisión del 2026-11-09: marcarlas como **revertidas el 2026-12-10 por decisión del dueño**, con el nuevo esquema; no borrarlas sin rastro), y la fila de `calc3d-landing` del `CLAUDE.md` de la carpeta contenedora si hace falta.

- [ ] **Step 1:** Escribir la documentación. Commit `docs(tienda): la tienda ya no depende del build`.
- [ ] **Step 2: STOP — pedir el OK del dueño** para empujar a una rama `preview-sin-build` (no `main`). Sin OK, no se empuja.
- [ ] **Step 3:** Con OK: push de la rama. Si Pages no crea la URL de vista previa, **parar y avisar**; no crear otro proyecto.
- [ ] **Step 4:** En la URL de vista previa, a 390×844 y escritorio, con un Chrome real: las 7 categorías con productos los muestran; las 4 vacías (llaveros, hogar, sanrio, esculturas) dicen «Por ahora no hay productos…»; una subcategoría; 3 fichas con relacionados; una colección; un slug inventado de cada familia; `/`, `/tienda/` e `/impresion-3d/` son sus páginas reales (no la cáscara); `/tienda/a/b/c/` da la 404; buscar un producto; el pie lista las 7. Consola sin errores. Contar las peticiones a la API en una página de categoría (esperado: una por recurso).
- [ ] **Step 5: STOP — informar al dueño con capturas y pedir el OK para `main`.** Con OK: merge a `main` y push; verificar producción por CONTENIDO (que `/tienda/hogar/` responda la cáscara con el mensaje de vacía y `/tienda/coleccion-marvel/` muestre sus 8 productos).
