# CLAUDE.md — `calc3d-landing` (la tienda pública de Banano Lab)

Vitrina pública del catálogo de **Banano Lab**. Cuarto repo del proyecto, hermano de
`calc3d-api` y `calc3d-web`. Idioma de UI y respuestas: **español**.

## ⚠️ El nombre miente: esto NO es una landing

El repo se llama `calc3d-landing`, pero el contenido es la **tienda** (el ex
`calc3d-store`). Incoherencia deliberada: se fusionaron los dos repos y el dueño decidió
**no renombrar** para conservar la historia git y el remoto
(`https://github.com/EvananSemprun/calc3d-landing.git`). Por eso el `package.json` sigue
diciendo `@calc3d/store`.

## ⚠️ La tienda se arma en el NAVEGADOR (2026-12-10) — leer antes que lo de abajo

**Decisión del dueño (2026-12-10): lo que carga en el panel tiene que verse sin reconstruir
el sitio, aunque se pierda el SEO de categorías, fichas y colecciones.** El disparador:
creó categorías y **6 de 11 daban 404** en producción porque el build era anterior.

- **Ya NO hay una página por categoría, producto o colección en el build.** Cada familia la
  atiende UNA página fija en `src/pages/cascaras/` (`categoria`, `producto`, `coleccion`),
  `noindex` y fuera del sitemap. **`public/_redirects`** reescribe (200)
  `/tienda/:cat[/:sub]`, `/producto/:slug` y `/coleccion/:slug` (con y sin barra final) a
  su página fija, y la isla lee la dirección real de `location.pathname`.
  - `CatalogoPorRuta` (+ `CabeceraCategoria`, `EsqueletoCatalogo`, `lib/resolver-categoria.ts`)
  - `FichaPorRuta` (con `FichaEnVivo` y `RelacionadosEnVivo`)
  - `PaginaColeccion` con `inicial={null}` (ahora con esqueleto y «Reintentar»)
- **Siguen horneadas** `/`, `/tienda/` (el catálogo general), `/impresion-3d/` y la 404.
  ⚠️ **Ninguna regla de `_redirects` puede atraparlas**: Pages aplica `_redirects` ANTES
  que los archivos (incidente del 2026-11-08). Lo vigila **`src/redirects.spec.ts`**, con
  un emparejador escrito en el test; su límite está dicho ahí y lo cubre la prueba en una
  vista previa de Pages (`astro preview` NO lee `_redirects`).
- **Categoría sin productos publicados**: sigue escondida en chips y pie, y su dirección dice
  «Por ahora no hay productos en esta categoría.» con «Ver el catálogo» (decisión del
  dueño). «No existe» = el slug no está en `listadosDe` NI en las categorías de la API.
- **Pedidos compartidos**: toda isla pide a la API por `lib/tienda-vivo.ts`
  (`productosEnVivo`, `completosEnVivo`, `categoriasEnVivo`, `infoEnVivo`,
  `bannersEnVivo`), que comparte UNA petición por recurso con `lib/una-vez.ts`.
  ⚠️ **Vence a los 10 s**: el `ClientRouter` conserva el módulo al navegar, y guardado para
  siempre volvería a esconder lo nuevo. Una carga fallida se olvida en el acto.
  `src/test/setup-dom.ts` llama `olvidarTodo()` después de cada test.
- **El buscador** arma su índice desde la API (`productosEnVivo` + `indiceDeBusqueda`);
  `pages/indice-busqueda.json.ts` se borró. **Los enlaces del pie** los refresca
  `CategoriasDelPie` (`client:idle`).
- **Se borraron**: `tienda/[categoria]/…`, `producto/[slug].astro`, `coleccion/[slug].astro`,
  `RescatarProducto`, `RescatarColeccion`, el `<script is:inline>` de la 404 y
  `rutasDeListado`. `ListadoCatalogo.astro` quedó solo para el general.
- **Lo que se pierde, aceptado**: título/descripción/JSON-LD de fichas y categorías en el
  HTML, y la vista previa al compartir un enlace por WhatsApp (sale la marca sola).
- `vitest.config.ts` aliasa `astro:transitions/client` a `src/test/astro-transitions-client.ts`
  (módulo virtual de Astro; sin eso el buscador no se podía testear).
- Plan: `docs/superpowers/plans/2026-12-10-tienda-sin-build.md`; spec en
  `calc3d-api/docs/superpowers/specs/2026-12-10-tienda-sin-build-design.md`.

**Las secciones de abajo que hablan de `getStaticPaths` para categorías/fichas, del rescate
de la 404 y de «El build hornea, y el navegador REFRESCA» quedan como HISTORIA**: lo que
explican de `useEnVivo`, del cruce y de la ficha sigue valiendo; lo de qué páginas genera
el build, no.

## Los datos del negocio viven en `lib/negocio.ts` (2026-12-18)

Fase 1 del plan `docs/superpowers/plans/2026-12-18-mejoras-tienda.md`. El sitio no decía
dónde está el negocio, cómo entrega ni con qué se paga. Ahora lo dicen el **pie** (en todas
las páginas), la **FAQ** y los **beneficios** de la portada, y los **datos estructurados**.

- **Una sola copia.** Ciudad (Maracaibo), entrega local (Yummy), envío nacional (MRW),
  pagos (pago móvil y Binance), correo, redes y horario están en `NEGOCIO`; las preguntas en
  `PREGUNTAS`; la frase de pagos en `FRASE_DE_PAGOS`. Con dos copias, el día que cambie la
  empresa de envíos el pie diría una cosa y la FAQ otra con todo en verde.
- ⚠️ **Lo que NO se publica, y es decisión del dueño (2026-12-18), no un olvido:**
  - **dirección**: es tienda virtual; hay retiro, pero se coordina por WhatsApp;
  - **qué pasa si la pieza llega mal**: no definió la política. No agregar esa pregunta
    hasta que la dé;
  - **«24/7»**: el dato original era «atención 24/7» y eligió «escríbenos a cualquier
    hora; te respondemos lo antes posible», para no prometer respuesta de madrugada.
    `negocio.spec.ts` falla si vuelve el «24/7»;
  - **efectivo, Zelle u otro pago**: no los dio. El texto viejo «en dólares o en
    bolívares, a la tasa del día» se quitó.
- **JSON-LD de la portada** (`jsonLdDeNegocio` + `jsonLdDeFaq`, por la prop `jsonLd`):
  - es **`OnlineStore`, no `LocalBusiness`** (el plan decía `LocalBusiness`): ese tipo es
    para un local con dirección abierta al público. Lleva ciudad y estado, **sin calle ni
    horario de apertura**;
  - ⚠️ **`FAQPage` NO da resultado enriquecido**: desde 2023 Google solo lo muestra para
    sitios de gobierno y salud. Está porque sale del MISMO arreglo que la FAQ visible y no
    cuesta mantenerlo. No esperar verlo en Google ni «arreglarlo» si no aparece;
  - sin `PUBLIC_SITE_URL` se omiten `url` e `image` (una URL relativa ahí no sirve).
- **Imagen para compartir**: `public/og-banano-lab.png` (1200×630, 282.227 bytes; el test exige menos de 300 KiB). ⚠️ **Es el
  valor POR DEFECTO de la prop `image` de `Base.astro`**, no algo que cada página pasa (el
  plan decía «en las tres horneadas»): así la llevan también las páginas fijas de
  `/cascaras/` y la 404, y una página nueva no puede olvidársela. Consecuencia buscada: un
  enlace de ficha pegado en WhatsApp ya muestra la imagen de marca (el título propio del
  producto sigue siendo la fase 4). `twitter:card` pasa a ser siempre
  `summary_large_image`.
  - Se armó SIN dependencias: un HTML con el logotipo, `banano-hola.png` y Poppins,
    capturado con Chrome sin ventana (`chrome --headless=new --window-size=1200,630
    --screenshot`). El HTML no se versionó; para rehacerla, es esa receta.
- ⚠️ **El correo del pie va entre `<!--email_off-->` y `<!--/email_off-->`** (2026-12-26).
  Cloudflare cambia los correos del HTML por «[email protected]» y los restaura con un script
  suyo que solo corre al cargar: con el `ClientRouter`, desde la segunda página visitada el
  cliente leía «[email protected]». En local no se ve (no hay Cloudflare delante). Lo cuida
  `pnpm test:dist`.
- **Las categorías del pie van en dos columnas por debajo de 768 px** (2026-12-27), con «Ver todas»
  a todo el ancho; un nombre que no cabe pasa a dos renglones.
- **El pie usa textos cortos** (`pieUbicacion`, `pieEntregas`, `pieHorario`), cada uno con su
  ícono; el detalle queda en la FAQ. Las categorías llevan ícono y desde 768 px van en UNA columna
  (`lib/icono-categoria.ts`, por palabra del enlace; una nueva sin dibujo lleva la etiqueta).
- **Aire de las franjas de la portada**: 80 px arriba y abajo en computadora, 52 en teléfono.
  Con 48 y 28 el dueño las vio apretadas.
- **Textos alternativos: se auditaron y no cambió ninguno.** Las imágenes sin `alt` son
  decorativas de verdad (isotipo junto al logotipo, arte del hero, foto de la tarjeta de
  categoría con el nombre al lado); las que informan ya lo tenían.
- ⚠️ **Al verificar en `localhost`, el enlace «WhatsApp» del pie NO aparece**: la API de
  producción rechaza ese origen por CORS, no llega el teléfono y `WhatsappCotizar` esconde
  el enlace. No es un bug de esta fase (lo aborda la fase 6 del plan).
- **Tests** (tres capas): `lib/negocio.spec.ts` (15, función pura),
  `src/negocio-en-paginas.spec.ts` (12, lee el FUENTE de pie, portada y layout: un `.astro`
  no se renderiza en vitest) y 5 casos nuevos en `dist-sin-js.spec.ts` (`pnpm test:dist`).
  Mutaciones medidas en rojo el 2026-12-18: FAQ de pago con texto propio (1 de función
  pura), tipo `LocalBusiness` (1), URL relativa sin sitio (2), FAQ visible recortada (1 de
  fuente, **0** de función pura), layout sin imagen por defecto (1), entregas escritas a
  mano en el pie (2), portada sin `jsonLd` (1); y en `dist`, un build sin
  `PUBLIC_SITE_URL` (2).

## El modal de pieza a medida suma chips OPCIONALES (2026-12-18)

Fase 2 del plan del 18/12 (D4 = B). `PiezaAMedida` sigue teniendo **un** campo obligatorio
y debajo ofrece tres grupos de chips: **Cantidad** (1 · 2 a 10 · 11 a 50 · Más de 50),
**Es para** (Mí · Regalar · Mi negocio) y **Para cuándo** (Sin apuro · En 1 o 2 semanas ·
Lo antes posible). Los grupos y la regla viven en `lib/consulta.ts`.

- ⚠️ **NINGÚN chip es obligatorio y ninguno reemplaza al texto**: fue la condición del
  dueño. El botón depende solo de la descripción (`faltaTexto`); un chip marcado sin texto
  no lo enciende. Esto actualiza la regla 5 de «El pedido va DIRECTO a WhatsApp»: sigue
  habiendo un solo campo *exigido*.
- **Sin chips, el mensaje es byte por byte el de antes.** Con chips suma una línea
  «Rótulo: opción» por grupo, **en el orden de los grupos** y no en el de los clics.
- `mensajeConsulta(info, descripcion, detalles)`: ⚠️ **`detalles` es obligatorio** (quien
  no tiene pasa `{}`), por la misma razón que `recargos` en `precio.ts`: con un valor por
  defecto, un llamador que se olvide manda el mensaje sin lo marcado y nada falla.
- **Una opción por grupo; tocar la marcada la quita. Cerrar el modal NO borra los chips**,
  igual que no borra el texto (sin copia en el servidor, es lo único que los conserva).
- «Para cuándo» es lo que PIDE el cliente, no un plazo prometido: por eso no hay «esta
  semana».
- Son `<button class="chip" aria-pressed>`; el marcado se pinta con la regla
  `.chip[aria-pressed="true"]`, sumada a la de `aria-current`. ⚠️ **No usan `.chip-row`**:
  en ≤560px esa fila es un carrusel con sangrado negativo hasta el borde de la página y
  dentro del modal se saldría. Usan `.consulta-chips`, que parte en renglones.
- **Medido en el navegador (build de producción):** a 375×812 el modal mide 764 px, con
  12 px de scroll interno (774 de contenido en 762), chips de 44 px y ninguno fuera del
  modal; a 1280×800 mide 661 px sin scroll y chips de 40. ⚠️ **Límite conocido:** en un
  teléfono más bajo que ~810 px el botón de WhatsApp queda bajo el pliegue del modal y hay
  que deslizar (el modal ya tenía `overflow-y: auto`). Si molesta, la salida es acortar
  rótulos para que cada grupo entre en un renglón.
- **Del plan NO se hizo, por decisión del dueño:** el bloque «En números» de
  `/impresion-3d/` (no dio los datos y eligió no publicarlo) ni los «ejemplos reales por
  uso» (dependen de los trabajos reales de la fase 3).
- **Tests:** 4 de función pura en `lib/pedido.spec.ts` y 7 de pantalla en
  `PiezaAMedida.spec.tsx`. Mutaciones medidas en rojo el 2026-12-18: un chip obligatorio
  (4 de pantalla), los chips sin llegar al enlace (3), cerrar reinicia los chips (1), un
  chip enciende el botón sin texto (1), no poder desmarcar (1), sin `aria-pressed` (4),
  líneas en el orden de los clics (1 de función pura), rótulo de un grupo sin elegir (6),
  un valor ajeno al grupo viaja (1).

## Trabajos entregados: los carga el panel, la tienda los lee en vivo (2026-12-19)

Sección «Trabajos que ya entregamos» en la portada (después de los beneficios) y en
`/impresion-3d/`. Decisión del dueño: los trabajos se gestionan en el **panel** (Tienda →
Trabajos entregados: crear, ordenar, publicar u ocultar, asignar un producto) y la tienda
los pide a `GET /public/store/trabajos`. Ver el `CLAUDE.md` de la API.

- `lib/trabajos.ts` (reglas puras), `components/trabajos/TrabajosEnVivo.tsx` (la isla,
  `client:visible`), `fetchTrabajos` en `lib/api.ts` y `trabajosEnVivo` en
  `lib/tienda-vivo.ts`.
- ⚠️ **NO se hornean**: la isla arranca vacía y pregunta al montar, así que prender o
  apagar un trabajo no pide despliegue y el build no gana una dependencia más de la API.
- ⚠️ **Sin trabajos publicados —o con la API caída— no se dibuja NADA**, ni el título. Es
  la regla de «nada de trabajos inventados»: acá no hay ni puede haber uno escrito a mano.
- **«Quiero uno así» tiene dos formas** (`destinoDeTrabajo`): con `productSlug` es un
  ENLACE a la ficha; sin él es un BOTÓN `data-bl="cotizar"` con `data-bl-texto`, que
  `PiezaAMedida` lee para abrir el modal con «Quiero algo como «…», que vi en la página.»
  ya escrito. La API solo manda `productSlug` si el producto está publicado.
- ⚠️ **El texto sugerido NUNCA pisa lo que el cliente ya escribió**: el modal conserva su
  texto al cerrarse, y solo se precarga si el campo está vacío.
- Es un `<button>` y no un `<a href="#">` a propósito: `WhatsappCotizar` rellena solo
  `a[data-bl="cotizar"]`, y un botón que la isla dibuja después de esa pasada quedaría
  con `href="#"`.
- Estilos: reusa `card cat-card` + `.trabajo-*` en `global.css`.
- Tests: `lib/trabajos.spec.ts` (7), `components/trabajos/TrabajosEnVivo.spec.tsx` (6) y
  2 en `PiezaAMedida.spec.tsx`. Mutaciones en rojo el 2026-12-19: sección vacía dibujada
  **3**, sin filtrar los sin foto **1**, todos a cotizar **2**, todos a ficha **3**, botón
  sin texto **1**, botón sin el marcador `cotizar` **1**, comillas sin frase **1**, filtro
  que acepta sin foto **2** / título en blanco **1** / no-lista **1**, modal que ignora el
  texto **12**, modal que pisa lo escrito **1**.
- ⚠️ **`beforeEach(() => mock.mockReset())` SIN llaves rompe el test del rechazo**: la
  flecha DEVUELVE el mock, vitest toma una función devuelta por `beforeEach` como limpieza
  y la llama al terminar; con un `mockRejectedValue` puesto, el test sale rojo con el error
  simulado aunque el código lo atrape. Siempre con llaves.
- ⚠️ **No se vio con datos en un navegador** el 2026-12-19: la base local no tiene
  trabajos (la foto se sube a R2 desde el panel) y el `astro dev` de la vista previa no
  logró conectarse a la API local. Lo cubren los tests de jsdom; el aspecto real se mira
  al cargar el primer trabajo.

## Vista previa al compartir: una Pages Function reescribe el `<head>` (2026-12-19)

Fichas, categorías y colecciones salen de una página fija cada una, así que su HTML decía
«Banano Lab» y nada más: WhatsApp y Google no ejecutan JS (el costo aceptado el 10/12).
Decisión D2 = A: una Function toma esa página fija **ya construida**, le pide el dato a la
API y le reescribe título, descripción, canónica, `og:*` y —en fichas— el JSON-LD `Product`.

- `functions/{producto,tienda,coleccion}/[[ruta]].ts`: tres archivos de una línea.
  `src/lib/borde.ts`: lo que solo existe en Cloudflare (`HTMLRewriter`, `ASSETS`, caché).
  **`src/lib/vista-previa.ts`: toda la lógica, pura y con tests.**
- ⚠️ **Ante cualquier duda, la página fija TAL CUAL**: API caída o lenta (2,5 s), dato con
  otra forma, categoría que no existe, reescritura rota, falta `PUBLIC_API_URL`. Nunca un
  error; el visitante ve lo que veía antes de que esto existiera.
- ⚠️ **`public/_routes.json` acota qué direcciones invocan una Function.** Sin él, con una
  carpeta `functions/` Pages las invoca en TODA petición. `/tienda/*` empareja también
  `/tienda/`, por eso va en `exclude`. `src/routes.spec.ts` es la gemela de
  `redirects.spec.ts`. Segunda llave: `atender` deja pasar sin tocar lo que no es suyo.
- ⚠️ **Pages NO aplica `_headers` ni `_redirects` a lo que responde una Function**: las
  cabeceras de seguridad van a mano (`CABECERAS_DE_SEGURIDAD`) y un test exige que sean
  exactamente las del bloque `/*` de `public/_headers`. Si cambias una, cambia la otra.
- **Se quita el `noindex`** cuando hay dato: con título y canónica propios es una página de
  verdad. Sin dato se queda. ⚠️ **Siguen fuera del sitemap** (se arma en el build, que no
  conoce los productos): Google las encuentra por los enlaces del catálogo.
- La descripción y la imagen **solo se pisan si hay con qué** (resumen o descripción del
  producto, subtítulo de la colección, primera foto). Una categoría conserva las de marca:
  no se inventa un texto.
- **Caché de 5 minutos en el borde** para el JSON de la API: el límite público es 120 por
  minuto POR IP y acá todas salen de Cloudflare. Un precio cambiado tarda hasta 5 minutos
  en la vista previa; la página en sí lo muestra al instante.
- Solo imports **relativos** en esa cadena (`vista-previa` → `ficha`, `producto`,
  `paginacion`, `portada`, `negocio`): la empaqueta el build de Functions, sin alias `@/`.
- `env.spec.ts` toma todo «env punto NOMBRE» por una variable, **también en comentarios**:
  por eso `borde.ts` desestructura `ASSETS`.
- No se sumó ninguna dependencia (ni `wrangler` ni los tipos de Workers: van a mano).
- Tests: `src/lib/vista-previa.spec.ts` (43) y `src/routes.spec.ts` (18). Mutaciones en
  rojo el 2026-12-19: API caída que revienta **2**, sin cabeceras **1**, reescribir una
  página fija que no dio 200 **1**, POST que consulta **1**, preguntar sin API **2**,
  atrapar lo ajeno **6**, `/tienda/` tomada por categoría **4**, no quitar `noindex` **1**,
  pisar la imagen de marca **1**, JSON-LD sin escapar **1**, subcategoría sin su madre
  **1**, recorte a media palabra **1**, canónica de la página fija **1**, cabecera distinta
  de `_headers` **2**, `_routes.json` con `/*` **12**, sin excluir `/tienda/` **1**.
- ⚠️ **NO está probado en Cloudflare.** `borde.ts` no corre en ningún test y
  `astro preview` no ejecuta Functions. Lo leído en la documentación (2026-12-19) y no
  medido: que `ASSETS.fetch('/cascaras/producto/')` devuelve 200, que `caches.default`
  guarda, y que `_routes.json` empareja como lo interpreta el test. **Primer paso tras
  desplegar**: `curl -s https://bananolab-3d.com/producto/<slug>/ | findstr "<title>"`
  tiene que traer el nombre del producto, y `/`, `/tienda/` e `/impresion-3d/` tienen que
  seguir iguales. Si algo falla, borrar `functions/` y `_routes.json` vuelve al estado
  anterior (las reglas de `_redirects` siguen ahí).

## Fotos achicadas por Cloudflare — APAGADO hasta que el dueño lo prenda (2026-12-19)

Decisión D3 = A (Cloudflare Images Transformations, gratis hasta 5.000 transformaciones
únicas al mes; no toca la API ni R2). `lib/foto-url.ts` arma
`https://<dominio>/cdn-cgi/image/width=…,format=auto,onerror=redirect/<ruta>` y `<Foto>`
lo usa de dos maneras:

- **`sizes`** → `srcset` con tres anchos y el original de respaldo en `src`. Lo llevan
  `TarjetaProducto`, `TarjetaIndice` (las dos con `TAMANOS.tarjeta`, un test lo exige),
  las tarjetas de categoría y los trabajos entregados.
- **`ancho`** → UNA dirección fija en `src`, sin `srcset`. Lo llevan la galería de la ficha
  (principal y miniaturas al MISMO ancho: su cruce depende de que sean la misma dirección,
  ver `Galeria.tsx`) y la miniatura del carrito.
- ⚠️ **Todo esto no hace NADA mientras `PUBLIC_FOTOS_ACHICAR` esté vacía**, que es como
  queda. Con Transformations sin activar, `/cdn-cgi/image/` da 404: prender la variable
  antes deja la tienda sin una sola foto. **Orden para prenderlo**: (1) el dueño activa
  Images → Transformations en la zona `bananolab-3d.com`; (2) se abre a mano
  `https://fotos.bananolab-3d.com/cdn-cgi/image/width=400,format=auto/<una foto real>` y
  tiene que verse; (3) recién ahí `PUBLIC_FOTOS_ACHICAR=fotos.bananolab-3d.com` en las
  variables de Pages y un despliegue. Para apagarlo: vaciar la variable y desplegar.
- ⚠️ **Los anchos son tres (400, 800, 1200) y `fotoAchicada` sube cualquier otro al
  siguiente de la lista**: el cupo se cuenta por foto × ancho, y un ancho libre por
  componente lo gasta sin que nadie lo decida. Tres por foto = unas 1.600 fotos de cupo.
- No se achican: otro dominio, `http`, rutas del sitio, `blob:`, SVG, GIF ni una dirección
  ya achicada.
- **Fuera a propósito**: el hero y los banners (`<img>` propio, candidatos a LCP con su
  propia historia de mediciones) y la foto que sube el cliente al personalizar.
- ⚠️ **`TAMANOS.tarjeta` sale de la grilla de `global.css`** (1 columna hasta 560 px, 2
  hasta 900, 3 después). Si la grilla cambia, hay que cambiarlo.
- Tests: `lib/foto-url.spec.ts` (17) y 4 en `Foto.spec.tsx`. Mutaciones en rojo: otro
  dominio **1** (o **3** si compara mal con la variable vacía), re-achicar / SVG / GIF
  **3**, ancho libre **1**, sin `onerror=redirect` **6**, perder la consulta **1**,
  `srcset` sin `sizes` **1**, `src` pisado junto al `srcset` **2**, `ancho` ignorado
  **1**, `srcset` junto con `ancho` **1**, el índice con otro `sizes` **1**.
- ⚠️ **Sin medir**: el plan pedía el antes y el después con el arnés del 10/11. No se
  puede hasta que esté prendido en producción con fotos reales. Tampoco está probado que
  `onerror=redirect` y el origen R2 se lleven bien: es lo que comprueba el paso (2).

## Portada: «desde» consistente, sin repetidos y WhatsApp horneado (2026-12-19)

Tres detalles de la fase 6 del plan de mejoras, los tres solo de este repo.

- **El mismo producto decía «$8.00» en la colección y «desde $8.00» en destacados.** La
  API manda los productos de una colección en modo TARJETA, sin los recargos de las
  opciones, y `hayRecargo` necesita esos recargos. `franjaDePortada(coleccion, tope,
  completos)` cambia cada producto por su versión del catálogo completo (el que no esté,
  se queda como vino). No se tocó la API. ⚠️ La **página** de una colección
  (`/coleccion/<slug>/`) sigue con el modo tarjeta: ahí el «desde» puede faltar todavía.
- **Destacados no repite lo que ya muestra la colección**, justo arriba:
  `destacadosDe(productos, tope, idsDeFranja(franja))`. Solo en la portada
  (`sinLosDeLaColeccion`); cuentan los que la franja MUESTRA, no toda la colección.
  ⚠️ Si la colección contiene todo el catálogo, destacados queda vacío y no se dibuja.
  Si la colección no se puede leer, no se excluye nada.
- Las dos franjas piden lo mismo (colección y catálogo completo) con `coleccionEnVivo` y
  `completosEnVivo` de `lib/tienda-vivo.ts`: una petición de cada una, no dos. ⚠️ En un
  test, `olvidarTodo()` en el `beforeEach` o cada caso ve la respuesta del anterior.
- **Los enlaces de WhatsApp nacen con el teléfono HORNEADO** (`enlaceDeCotizar` de
  `lib/telefono.ts`, la ÚNICA definición del enlace: build y navegador): botón flotante,
  `LinkButton cotizar`, pie y hero. Sirven sin JavaScript y desde el primer instante; el
  flotante ya no nace oculto si hay teléfono. `WhatsappCotizar` sigue refrescándolos (el
  teléfono puede cambiar después del último despliegue) y escondiéndolos si no hay.
  Con JavaScript nada cambia: `PiezaAMedida` sigue interceptando los `cotizar`.
  ⚠️ **No horneado**: el botón «Quiero uno así» de los trabajos entregados (se dibuja en
  el navegador, sin JavaScript no existe).
- Tests: `portada.spec.ts` (+5), `DestacadosEnVivo.spec.tsx` (5, nuevo),
  `telefono.spec.ts` (+10) y `HeroEnVivo.cotizar.spec.tsx` (3). Mutaciones en rojo: franja
  sin enriquecer **2**, perder al que no está en el catálogo completo **11**, destacados
  sin excluir **2**, excluir después del tope **1**, pantalla sin pasar el catálogo **1**,
  catálogo caído que tumba la colección **1**, ignorar la marca **1**, excluir siempre
  **1**, colección caída que tumba destacados **1**, enlace sin teléfono **4**, otro
  saludo **1**, flotante siempre oculto **1**, `LinkButton` sin hornear **1**.
- Visto en el HTML construido (2026-12-19, API local): los enlaces salen con `wa.me` en
  `/`, `/impresion-3d/`, la 404 y las páginas fijas. **No visto en navegador.**
- ⚠️ **`pnpm test:dist` da 2 rojos contra la base LOCAL** (2 productos, ninguno con foto;
  el guardián pide un listado de más de 3 con fotos). No es de estos cambios: contra el
  catálogo de producción tiene con qué medir.

## Stack: Astro + React + Tailwind 4 + shadcn (migrado el 2026-10-15)

Hasta el 2026-10-15 la tienda era HTML/CSS/JS **vanilla** (sin React). Se reescribió a
**Astro** (sitio estático) + **islas de React** (solo lo interactivo) + **Tailwind 4** +
**shadcn/ui**, para ganar una base de componentes de mejor calidad **sin perder el SEO**
(Astro genera HTML por ruta; las islas hidratan solo lo que lo necesita). La vanilla
quedó en el historial git (último estado vanilla: el commit anterior al cutover).

```
pnpm install        # instala deps
pnpm dev            # http://localhost:5182  (astro dev --strictPort)
pnpm build          # dist/  (SSG: pega a la API en el build, ver abajo)
pnpm preview        # sirve dist/
pnpm check          # astro check (tipos)  ← NO lo cubre pnpm test, ver abajo
pnpm test           # vitest (la lógica de src/lib) — NO incluye el guardián de dist/
pnpm test:dist      # guardián sobre dist/: exige un pnpm build previo, se corre A MANO
```

⚠️ **`pnpm test` en verde NO quiere decir `pnpm check` en verde, y la diferencia esconde
bugs de verdad.** Vitest transpila sin chequear tipos: un campo que no existe se lee como
`undefined` y el test pasa igual. El 2026-11-08 `pnpm check` acumuló **8 errores** que
nadie corrió, y uno era un bug real (la insignia «Nuevo» del catálogo filtrado). **Correr
`pnpm check` antes de dar por terminado un cambio**, sobre todo si tocó un tipo
compartido: el hook de pre-push corre los tests, **no** el chequeo de tipos.

⚠️ **El puerto 5182 está fijado y debe coincidir** (`astro.config.mjs` `server.port`
y `.claude/launch.json`). La API valida este origen exacto en CORS (`STORE_ORIGIN`): en
otro puerto el navegador bloquea las peticiones del cliente (carrito, info, flash sale) y
el error no menciona el puerto. `--strictPort` hace fallar si está ocupado en vez de
saltar a otro.

### Estructura (`src/`)
- `src/pages/` — las rutas. `index.astro` (inicio), `tienda/index.astro` (el **catálogo
  general**, desde el 2026-11-26 — ver «Catálogo» abajo), `producto/[slug].astro`
  (ficha, **una página por producto** vía `getStaticPaths`), `impresion-3d/index.astro`,
  `404.astro`, `robots.txt.ts` (robots dinámico) e `indice-busqueda.json.ts` (el índice
  del buscador, generado en el build).
  - **Listados** (todos pintan `components/catalogo/ListadoCatalogo.astro`, que hasta el
    2026-11-26 se llamaba `ListadoCategoria.astro`): el **general** `/tienda/` y los de
    categoría `/tienda/<cat>/` y `/tienda/<cat>/<sub>/`. **Ya no hay `/pagina/<n>/`**
    (se quitaron el 2026-11-30, ver «Carga progresiva» abajo). Solo existen los listados
    que tienen productos (una ruta vacía sería una página en blanco indexable). Los
    `getStaticPaths` de las dos de categoría salen de `rutasDeListado`. Una categoría con
    slug `sin-categoria` **rompe el build** (`listadosDe`). ⚠️ **Y congela el refresco en
    vivo EN SILENCIO**: la isla del catálogo rederiva con el mismo `listadosDe`, que lanza,
    así que `useEnVivo` lo toma como una API caída y se queda con lo horneado sin avisar a
    nadie. O sea: si el dueño crea en el panel una categoría `sin-categoria`, la tienda deja
    de reflejar cambios hasta el próximo build… y ese build va a FALLAR con el mensaje que
    dice qué renombrar. (`pagina` estuvo reservado igual hasta el 2026-11-30; ya no.)
  - **`/tienda/sin-categoria/`**: el listado de los productos sin categoría (o con una
    que ya no existe), para que no queden invisibles. ⚠️ **NO es una categoría**:
    (`Listado.sinCategoria`) queda fuera de `raices` —es decir, del pie de TODAS las
    páginas—, lleva `noindex` y está filtrado del
    sitemap en `astro.config.mjs`. Sus productos se ven en el catálogo general
    (`/tienda/` los incluye) y no tiene chip. ⚠️ **Desde el 2026-11-26 ninguna página de la
    tienda enlaza a `/tienda/sin-categoria/`** (el índice de `/tienda/` que lo listaba se
    reemplazó por el general): la ruta sigue existiendo para quien tenga el link, pero se
    llega a esos productos por el catálogo general. Antes un solo producto sin asignar ponía un enlace
    "Sin categoría" en el pie del sitio entero. Una categoría real con ese slug
    **rompe el build** a propósito.
- `src/layouts/Base.astro` — `<head>` parametrizable (title/description/canonical/OG/
  jsonLd/ogType + slot `head`), cabecera, pie, y monta las islas globales (carrito,
  pieza a medida, WhatsApp).
- `src/components/` — `.astro` para lo estático (Header, Footer, secciones del inicio) y
  `.tsx` para las **islas**: `catalogo/` (catálogo con buscador + tarjetas), `ficha/` (galería, opciones,
  personalización), `carrito/` (cajón + checkout + pieza a medida), `inicio/` (hero
  estático + flash sale). `components/ui/` son los primitivos de shadcn.
- `src/components/IconoRed.astro` — íconos SVG en línea del pie: WhatsApp e Instagram (Simple
  Icons) y megáfono de lucide para el Canal; `aria-hidden`, sin librería nueva. Lo fija
  `src/footer-iconos.spec.ts` (cada enlace de Contacto lleva su ícono antes del texto).
- `src/lib/` — **lógica pura con tests** (vitest): `precio`, `producto` (`adapt` + tipos),
  `galeria`, `ficha`, `carrito` (estado localStorage), `pedido`, `telefono`, `banner`,
  `escape`, `subir-foto`, `api` (lectura), `api-escritura` (las 2 escrituras).
  - `tienda-build.ts` → **`cargarTienda()`**: trae productos (ligeros y completos),
    categorías, info **y los `banners` del hero** **una sola vez** y los reparte a todas
    las páginas (los banners son la única pieza tolerante: si fallan, el hero usa su arte
    propio en vez de romper el build). Con una petición
    por página, mil productos en cien listados reventarían el límite público (120/min).
    Si la API falla, el build **falla** (publicar un catálogo vacío sería peor).
    ⚠️ **Memoiza PARA SIEMPRE**: en `pnpm dev` un producto nuevo no aparece hasta
    **reiniciar** el servidor. Toda página que necesite catálogo, categorías o info
    tiene que pedirlo ahí, no con su propio `fetch`: `producto/[slug].astro` tenía los
    suyos y el pie de las 1.002 fichas podía salir distinto del resto si el dueño editaba
    una categoría a mitad del build. Por eso `fetchProducto` (uno por uno) se borró: era
    el camino para reintroducir el N+1.
  - `paginacion.ts` — `POR_TANDA` (24, la tanda de la carga progresiva), `listadosDe`,
    `listadoGeneral`, `rutaDeCategoria`, `indiceDeCategoria`. `producto.ts` — `rutaFicha(slug)` (con barra final: es la URL
    servida, la del sitemap y la canónica; todo enlace a una ficha sale de ahí),
    `lineaDeTarjeta`, y **`textoDeEntrega`/`textoDeMinimo`**: los textos «Listo en N» y
    «Mínimo N». ⚠️ Esos dos los pintan la tarjeta del catálogo **y** los hechos de la
    ficha; estuvieron escritos a mano en los dos lados y solo uno tenía test, así que
    cambiar el probado dejaba todas las tarjetas diciendo lo viejo con la suite en verde.
    Hay **una** definición: si hace falta un tercer consumidor, sale de ahí.
  - `portada.ts` — qué entra en la franja «Destacados»: `destacadosDe` (primero los que
    tienen insignia, después el resto; sin `sort`) + `TOPE_DESTACADOS` (8, la portada).
    ⚠️ **`destacadosDe` es también el orden «Destacados» del catálogo** (`ordenar` en
    `catalogo.ts`, sin tope; por eso es genérica). Una sola definición: con un `slice` en
    un lado, la insignia del panel servía en una pantalla y no en la otra, con el mismo
    rótulo. `TOPE_DESTACADOS_TIENDA` se borró el 2026-11-26 con la franja de `/tienda/`.
  - `indice-busqueda.ts` — el buscador (`components/catalogo/Buscador.tsx`, en el
    inicio): pide `/indice-busqueda.json` la primera vez que se enfoca el campo y filtra
    en el navegador. Si el JS falla, el campo no hace nada y el resto anda. `normalizar`
    y `palabrasDe` las REUSA el buscador del catálogo: la misma consulta parte en las
    mismas palabras en los dos lados.
- `src/styles/global.css` — Tailwind 4 **CSS-first** (`@theme inline`) + utilidades
  propias portadas, en `@layer components`. `src/lib/tokens.css` = paleta de marca →
  tokens de shadcn.

### Reglas del stack que NO hay que romper
- **Tailwind 4, no 3** (Astro 7 dejó de soportar `@astrojs/tailwind`): va
  `@tailwindcss/vite`, **no hay `tailwind.config`**. El `.container` de marca es un
  `@utility` (gana por emisión sobre la `.container` built-in de Tailwind 4).
- **Botones/insignias: shadcn** (`Button`, `Badge`, `buttonVariants`), NO un `.btn`/`.badge`
  propio — evita un sistema de botones paralelo.
- **Imágenes sin `sharp`**: `<img src={import.src}>`, no `astro:assets` `<Image>`.
- ⚠️ **shadcn CLI en Windows**: `pnpm dlx shadcn` falla (`@shadcn/registry`); usar
  `npx --yes shadcn@latest add <comp>` y revisar que los imports queden en `@/lib/utils`.
- `typescript` pineado en `^6` (astro check rechaza TS 7).

## Transiciones de vista: `<ClientRouter />` (desde 2026-11-07)

`Base.astro` monta **`<ClientRouter />`** de `astro:transitions` (en Astro 7 se llama
así; `<ViewTransitions />` es el nombre viejo, hasta Astro 5). La navegación entre
páginas ya **no recarga**: hace un fundido y reemplaza el `<body>`.

⚠️ **Esa es la regla que rompe cosas sin avisar:** todo `<script>` que se engancha una
sola vez al evaluarse queda colgado de un elemento que ya no está en el DOM. No hay
error en consola, los tipos compilan y el build sale **verde** — el botón simplemente
deja de hacer nada. Pasó con tres: el menú del `Header`, el CTA de WhatsApp
(`WhatsappCotizar`, que se quedaba en `href="#"`: **una venta perdida**) y la insignia
del carrito. Los tres se recablean en **`astro:page-load`**, que dispara en la carga
inicial *y* en cada navegación.

- **El recableado va en los DOS momentos** (al evaluar el módulo **y** en
  `astro:page-load`): ese evento lo dispara el módulo del router, así que **no existe si
  `ClientRouter` no está montado**. Cablear solo en el evento deja el sitio muerto si
  alguien saca el router.
- **`src/scripts-recableados.spec.ts`** es la regresión: falla si un `<script>` de
  `src/components` o `src/layouts` engancha un listener sin recablearse. Busca la
  **llamada**, no la palabra (con un `includes` se daba por satisfecho con los
  comentarios que nombran el evento).
- ⚠️ **`history.replaceState` nunca con `null`.** En el estado de historia vive el del
  router (`{index, scrollX, scrollY}`) y su `onPopState` arranca con
  `if (ev.state === null) return`: pisarlo deja la entrada muda y **el botón ATRÁS cambia
  la URL sin cambiar la pantalla**. Hay que reusar `window.history.state` (lo hace
  `Catalogo.tsx`, que refleja la búsqueda y el orden en la URL). ⚠️ **Y prohibir solo `null` no
  alcanza: las otras formas rompen PEOR.** Medido: con `undefined`, `history.state` queda
  `undefined`, el `=== null` del router **no corta**, sigue y revienta con
  `TypeError: Cannot read properties of undefined (reading 'index')` — de fallo silencioso
  pasa a excepción en cada ATRÁS; con `{}` o cualquier objeto ajeno tampoco corta y el
  índice de historia queda basura. La regresión es
  **`src/estado-de-historia.spec.ts`**, y exige el invariante real: que el primer argumento
  **sea** `window.history.state` o un `{ ...window.history.state, … }`.
- ⚠️ **El scroll de la navegación lo arregla `Base.astro`, no el router** (2026-11-07).
  El router restaura la posición de lectura con un `scrollTo` hecho **justo después del
  swap**, cuando la página destino todavía no recuperó su alto (islas `client:visible` sin
  hidratar, fotos de R2 sin dimensiones): el destino se **recortaba** a lo que entraba y
  el `scrollend` posterior guardaba ESE valor recortado en la entrada de historia, así que
  la posición real no se recuperaba nunca más. Y ese `scrollTo` va en la forma de **dos
  argumentos** (sin `behavior`), así que `html { scroll-behavior: smooth }` lo volvía un
  deslizamiento animado en cada atrás/adelante (medido: 27 pasos en 530 ms). El script de
  navegación de `Base.astro`:
  - pone **`data-bl-navegando`** en `<html>` para apagar el `smooth` (la regla está en
    `global.css`, **sin capa**), y ⚠️ **lo pone DENTRO del swap, envolviendo `ev.swap` de
    `astro:before-swap`** — ésa es la pieza que no es obvia. `swapRootAttributes` de Astro
    hace `removeAttribute` de **TODOS** los atributos de `<html>`, y el `scrollTo` del
    router va después de eso y antes de `astro:after-swap`: un atributo puesto en
    `astro:before-preparation` llega **muerto** justo al instante que importa (medido en el
    momento exacto de la llamada: `navegando: false`, `scroll-behavior: "smooth"`).
    `ev.swap` es `writable` a propósito y es el único punto entre el swap y el `scrollTo`.
  - **captura el destino en `astro:before-preparation`**, antes de que el router pueda
    pisarlo — después del swap `history.state` ya puede estar contaminado;
  - **reintenta llegar mientras el documento crece** (ventana de 1 s), siempre con
    `behavior: 'instant'`; al aterrizar bien, el `scrollend` del router deja la entrada
    sana.
  - ⚠️ **Y abandona el reintento si se movió el usuario**, con DOS detecciones porque
    ninguna sola alcanza: por **intención** (`wheel`/`touchmove`/`keydown`, que avisan
    incluso cuando el scroll no se mueve — rueda hacia abajo estando ya en el tope
    recortado) y por **posición** (si `scrollY` cambió respecto de lo último que puso el
    script y el alto **no** cambió, lo movió otro). La segunda es la que no adivina la
    fuente: arrastrar la barra de scroll, el autoscroll del botón del medio y arrastrar una
    selección **no emiten ninguno** de esos tres eventos, y sin ella el reintento traía al
    usuario de vuelta al cuadro siguiente. Recuperar su posición es un favor, no una orden.
  - ⚠️ **No se quitó `html { scroll-behavior: smooth }`** (la alternativa): obligaría a un
    listener de clics recableado en `astro:page-load` para que los anclas con hash sigan
    deslizándose, o sea la clase de fallo silencioso que este repo viene cerrando, a cambio
    de algo que hoy funciona bien.
- ⚠️ **Un ancla con `href="#"` el router la toma por navegación** (`new URL('#', …).hash`
  es `''`, así que el atajo de hash no aplica): apila una entrada basura `/#` y el swap se
  lleva lo que haya abierto. Los CTA de cotizar llevan **`data-astro-reload`** para que el
  router se abstenga.
- ⚠️ **La animación `entrada` NO corre al navegar** (2026-11-07). `entrada` se diseñó
  como animación **de carga**, y montar el router convirtió cada clic en una carga: el
  fundido de la transición y la entrada corrían encima, así que la página destino se veía
  **casi vacía** durante los 250 ms del fundido (`entrada` la retiene en opacidad 0), el
  `h1` se fundía dos veces y la grilla no se veía hasta 633 ms después del clic; en ATRÁS
  se **re-escenificaba** una página ya vista (8 animaciones + el fundido + el scroll).
  `Base.astro` pone **`data-bl-navegado`** dentro del swap (envolviendo `ev.swap`, el mismo
  punto que `data-bl-navegando` y por la misma razón: `swapRootAttributes` borra los
  atributos de `<html>`; antes se ponía en `astro:after-swap`, que funcionaba porque entre
  el swap y ese evento no hay repintado, pero dejaba una ventana sin motivo) y `global.css`
  apaga `entrada` con ese atributo. Medido después:
  **0** animaciones `entrada` al navegar y la grilla visible a los **38 ms**; en una carga
  completa siguen estando. **El fundido se queda**: es el movimiento que le corresponde a
  cambiar de página.
- **`prefers-reduced-motion`**: la guardia de la transición está en `global.css`
  (bloque `::view-transition-*`). Astro trae la suya, pero **solo la inyecta si alguna
  página usa `transition:*`**, y acá ninguna lo hace.
- **El prefetch al pasar el mouse queda ENCENDIDO** (decisión del dueño, 2026-11-07):
  `ClientRouter` lo activa para todos los enlaces. En un teléfono —donde los datos se
  pagan— el hover prácticamente no ocurre, y en escritorio el costo es barato frente a
  la navegación instantánea. Y el costo en datos móviles lo cubre la propia librería:
  **Astro no prefetchea con `saveData` ni en 2g** (su `canPrefetchUrl` corta por
  `isSlowConnection()`). Si algún día molesta, la salida es
  `prefetch: { prefetchAll: false }` en `astro.config.mjs`.
- ⚠️ **El movimiento NO se puede medir en una pestaña oculta** (2026-11-08). Si el panel
  del navegador de la app está escondido, la página corre como **página de fondo**: las
  transiciones de vista **no arrancan** y las animaciones CSS **no avanzan**. El síntoma
  engaña: el clic no navega, `data-astro-transition` se queda pegado en `<html>` y
  `getAnimations()` devuelve las mismas animaciones «vivas» para siempre — se lee igual
  que un router roto. Pasó al verificar producción. `tabs_context` termina diciendo si el
  panel está visible: **leer esa línea antes de creerle a la medición**. Para medir
  movimiento, el panel visible o **Playwright** (ahí `visibilityState` es `visible`).

## Movimiento: las reglas del CSS (`global.css`)

- **La guardia de `prefers-reduced-motion` va SIN `@layer`.** Para las declaraciones
  normales, lo que está fuera de capa le gana a lo encapado, y así la guardia pisa a las
  utilidades propias de `@layer components`. ⚠️ **Lo que de verdad la sostiene es ser
  `!important` contra declaraciones normales**: para los `!important` el orden de las
  capas se **invierte** y lo que está fuera de capa queda ÚLTIMO, así que un `!important`
  dentro de un `@layer` le ganaría. Hoy no hay ninguno; si se agrega, la guardia pierde.
- ⚠️ **La guardia solo mata DURACIONES y RETARDOS**, no estados. Un `:hover` con
  `transform` se sigue aplicando entero y de un frame: el «salto sin interpolación» que es
  justo lo que se quiso evitar. Por eso cada `:hover` que mueva algo se anula a mano con
  `<propiedad>: none` **y** vive dentro de `@media (hover: hover)` (en un teléfono, si no,
  queda pegado tras tocar). Eso no depende de que alguien se acuerde:
  **`src/hover-con-reduce.spec.ts`** falla si aparece un `:hover` que mueva sin cubrir en
  cualquiera de los dos sentidos. Vigila **cuatro** propiedades —`transform` y las
  individuales `translate`, `scale` y `rotate`, que desplazan igual— y **no** cuenta el
  valor `none` como movimiento (un `:hover { transform: none }` es una anulación legítima).
  ⚠️ No resuelve el anidamiento `&:hover`: hoy `global.css` no lo usa, y si se empieza a
  usar hay que arreglar el test (daría un falso rojo).
- **`entrada-grid` es la marca de «primera grilla»** y se pone **solo ahí**: en la grilla
  estática del listado (la del HTML del build; `/tienda/` es un listado más desde el
  2026-11-26). **No** la llevan la grilla de resultados de la isla —que se remonta al
  limpiar la búsqueda y repetiría la entrada— ni la franja «Destacados». Una clase explícita es lo que permite que «la
  primera grilla entra» no signifique «toda grilla entra».
- ⚠️ **`.shop-head .container > *` abarca cualquier hijo FUTURO** del encabezado de
  categoría (del 4.º en adelante, a 180 ms): agregar un elemento ahí le suma la entrada
  sola. Es a propósito —enumerar los hijos sería más frágil—, pero si uno no debe entrar,
  hay que excluirlo explícitamente.
- **Las reglas de `entrada` del hero dependen de la FORMA del DOM** (`> div >`, hijo
  directo) y las usan la portada y `/impresion-3d/` con el mismo marcado. Envolver los
  textos en un `div` más apaga la entrada **sin que nada falle**. Está avisado en
  `Hero.astro`.

### Las fotos entran con un cruce corto (2026-11-09)

Las fotos remotas se pintan con **`components/ui/Foto.tsx`**, no con un `<img>` a mano,
**salvo el arte del hero**, que va como `<img>` plana a propósito (`HeroEnVivo.tsx`: es
remoto pero es candidato a LCP de la portada, así que no funde y no necesita el
componente). Funden al cargar, salvo las candidatas a LCP (`prioridad`).

- ⚠️ **La marca de «no cargada» (`data-cargando`) la pone SOLO el JS del cliente, en un
  efecto, después de montar.** El render que Astro hornea sale sin ella, y eso es el
  punto: si apareciera en el HTML del build, Google, la previsualización de WhatsApp y
  quien tenga el JS roto recibirían **las fotos invisibles**, sin un solo error. Lo
  vigilan `components/ui/Foto.spec.tsx` (sobre `renderToStaticMarkup`, que es lo que
  hornea Astro) y **`src/dist-sin-js.spec.ts`**, que lee el `dist/` de verdad.
- ⚠️ **El mecanismo NO puede colgar de `<html>`.** `swapRootAttributes` borra todos los
  atributos de `<html>` en cada navegación del router, así que una marca de «el JS está
  vivo» puesta ahí anda en la primera página y **muere en la segunda**. Por eso vive en el
  efecto de la propia isla: Astro rehidrata las islas de la página destino después del
  swap y el efecto corre de nuevo. Verificado navegando con un clic.
- ⚠️ **El techo por tiempo (`TECHO_CARGA_MS = 3000`, en `lib/foto.ts`) no es opcional.**
  La guardia de movimiento baja la duración a `0.01ms` pero **no cambia el valor
  inicial**: sin el techo, una foto cuyo `load` no llega (red cortada a mitad de la
  descarga) queda transparente **para siempre**. Hay tres salidas: `load`, `error` y el
  techo. Y una foto con `img.complete` **no se marca**: su `load` ya pasó.
- **Con `prefers-reduced-motion` la foto no se esconde NUNCA**: una regla aparte en el
  mismo bloque la deja en opacidad 1. Si no, quien pidió no ver movimiento pagaba la
  ventana invisible y no recibía el cruce a cambio: perdía sin ganar.
- **`prioridad` (sin fundido):** `.pdp-main` —medido, ES el LCP de la ficha: 11,4 s con
  red frenada en escritorio— y las **3 primeras** tarjetas de la grilla estática del
  listado (`COLUMNAS_PRIMERA_FILA` en `Catalogo.tsx`). ⚠️ **No se le quita a
  `.pdp-main`:** una imagen en `opacity: 0` no es candidata a LCP, así que fundirla
  retrasa el LCP. El hero y las fotos locales siguen siendo `<img>` planas.
- ⚠️ **El CSS va al final de `global.css` y FUERA de `@layer`, y su `transition` LISTA
  `transform` a propósito.** `.product-photo` declara `transition: transform …` dentro de
  `@layer components`; `transition` es un atajo y lo que está fuera de capa gana, así que
  una lista con solo `opacity` **mata el zoom del `:hover` de la tarjeta en silencio**
  (build verde, `hover-con-reduce.spec.ts` verde, porque ese mira la guardia de `reduce`,
  no si la transición existe). Lo exige **`src/fotos-funden.spec.ts`**, que además pide
  que el bloque no esté encapado y que las duraciones salgan de los tokens.
- **Los dos atributos no son lo mismo:** `data-fundir` (lo pone `<Foto>` en el marcado,
  también en el horneado) solo declara la transición; `data-cargando` es la opacidad 0.
  Separarlos es lo que permite que el cruce exista sin que el build esconda nada: una
  transición tiene que estar declarada en el estado FINAL.
- **Límite conocido:** una foto `loading="lazy"` muy abajo no empieza a bajar al hidratar,
  así que el techo la libera antes y **aparece sin cruce**. Nada queda invisible; el
  fundido simplemente no llega hasta ahí.
- ⚠️ **Cómo verificar este mecanismo en el navegador, y el error que lo arruina:** NO uses
  `route.abort()` para simular una foto que no llega. Un abort dispara `error`, que **es una
  de las tres vías de liberación**, así que la medición no distingue «nunca se marcó» de «se
  marcó y se liberó» — se lee igual que un mecanismo roto. La medición válida **cuelga** la
  petición (sin `load` ni `error`) y muestrea **dentro** de los 3 s del techo.
- **La galería de la ficha también cruza** al cambiar de foto, con `useCruce` (no con la
  transición de `data-fundir`: ésa deja el elemento en opacidad 0 en reposo, que es justo lo
  que `prioridad` evita en `.pdp-main`). Dos datos medidos que ahorran investigación:
  miniatura y principal **son la misma URL** y las miniaturas no son `lazy`, así que al
  cruzar el archivo ya está en caché y no hay que esperar ningún `load`; y cambiar el `src`
  de un `<img>` **no lo vacía** (a 1,5 s con el servidor colgado seguía pintando el cuadro
  anterior), así que lo que se funde es la foto vieja, no un hueco.
  - ⚠️ **Hoy esto NO SE PUEDE VER en la tienda: 0 de 13 fichas dibujan miniaturas**, porque
    ningún producto tiene más de una foto (`fotos.length > 1` es falso en todo el catálogo).
    El mecanismo está hecho, probado y medido; es invisible hasta que se suba una segunda
    foto a algún producto desde el panel. **No es un bug.**

### `pnpm test` NO corre el guardián de `dist/` (y es a propósito)

`vitest.config.ts` tiene un **tercer proyecto**, `dist`, con `src/dist-sin-js.spec.ts`.
Los scripts filtran por proyecto: `pnpm test` = `vitest run --project=!dist` y
`pnpm test:dist` = `--project=dist`.

- Leer `dist/` exige un `pnpm build`, **y el build le pega a la API**. Atar el gancho de
  pre-push (que corre `pnpm test` y hoy tarda segundos) a tener la API arriba y a un build
  de minutos es lo que entrena el `--no-verify`. Se corre a mano, junto con `pnpm check`.
- ⚠️ **Excluir el archivo del proyecto `node` y nada más NO alcanza:** entonces ningún
  proyecto lo incluye y `vitest run <ruta>` responde «No test files found» y sale en
  **rojo sin haber mirado nada**. Hace falta el proyecto propio.
- ⚠️ **Si `dist/` no existe, el guardián falla fuerte** (los 9 tests en rojo). Nunca dice
  «0 verificados» y sale en verde.
- ⚠️ **LA CONSECUENCIA QUE HAY QUE TENER PRESENTE AL ESCRIBIR UN GUARDIÁN: una prohibición
  que viva SOLO acá no protege al gancho de pre-push.** El gancho corre `pnpm test`, que
  excluye este proyecto, así que el guardián de `dist/` no se entera de nada hasta que
  alguien lo corra a mano. Pasó con la prohibición más fuerte de la Tarea 6: que `.pdp-main`
  no lleve `data-fundir` estaba vigilada en `dist-sin-js.spec.ts` y **en ningún otro lado**.
  **Si la regla se puede comprobar con un render, duplicala en un `*.spec.tsx`** y dejá acá
  solo lo que de verdad necesita el HTML construido. Cuesta un render y cierra el hueco.

## Cómo se prueba y se mide acá (lo que salió más caro de aprender)

Esta sección es el saldo del plan de fluidez de noviembre de 2026. Cada punto costó una
tanda de trabajo tirada o un hallazgo escrito al revés. **No está en el código: si no se
lee acá, se vuelve a pagar.**

### Tests

- ⚠️ **EN JSDOM NO HAY LAYOUT NI CSS.** `getBoundingClientRect()` devuelve ceros y
  `getComputedStyle` no conoce tu hoja de estilos. **Cualquier aserción sobre tamaño,
  posición u opacidad en un `*.spec.tsx` es nula y da VERDE con el diseño roto.** Esto se
  escribió **tres veces** en un mismo plan que ya lo tenía anotado en su encabezado, así que
  la regla tiene que estar donde se escriben los tests y no solo en un prólogo. Lo que SÍ se
  puede testear en jsdom: que la clase esté puesta, que el atributo esté, que el nodo exista.
  La **geometría se mide en un navegador** (Playwright), a 390 y a 1280.
- ⚠️ **El entorno lo elige la EXTENSIÓN** (`*.spec.ts` → node, `*.spec.tsx` → jsdom). Un
  spec que toca `document`, `HTMLImageElement` o un render y se llama `.ts` revienta con
  «document is not defined». Al nombrar un spec, **verificá la extensión con `ls`**, no de
  memoria.
- ⚠️ **Un test se valida con la mutación que uno TEME, no con la que basta para verlo en
  rojo.** Si una regla gana **por posición** en el archivo, la mutación que importa es
  **moverla**, no borrarla — borrarla da rojo y no prueba nada. Pasó con las dos guardias de
  `prefers-reduced-motion` (fotos y cruce): el test «existía» y quedaba verde con la guardia
  movida. También pasó al revés: un guardián de «alguna foto sigue fundiendo» quedaba verde
  con `COLUMNAS_PRIMERA_FILA = 999`, porque otra página siempre dejaba una fundiendo.
- ⚠️ **Y la mutación tiene que COMPILAR.** Si vitest responde «0 tests» o «No test files
  found», eso es un **verde falso**, no un verde.
- ⚠️ **Restaurar una mutación con `cp` desde una copia, NUNCA con `git checkout --`**: borra
  todo lo no commiteado. Después, `diff -q` para comprobar que quedó idéntico.
- **Un guardián que aparenta hermetismo es peor que uno que dice dónde termina.** Donde el
  guardián compara TEXTO y no puede ver un valor calculado, el límite va escrito en el test,
  con la medición a mano que lo cubre.
- **Las tres capas no son intercambiables:** función pura (`src/lib`), **pantalla**
  (`*.spec.tsx`) y `dist/`. Borrar una línea del JSX tumba los tests de pantalla y **cero**
  de función pura. Toda regla que viva en el JSX necesita su test de pantalla.

### Mediciones

**La receta exacta está en `docs/superpowers/plans/2026-11-09-fluidez-tienda-mediciones.md`,
con el script completo. Reusala; no escribas otro arnés.** Lo mínimo:

- **Las dos ramas se miden JUNTAS**, en la misma sesión y con el mismo binario, las dos en
  **el puerto 5182** (la API valida `STORE_ORIGIN` exacto: en otro puerto las islas mueren en
  CORS y se mide una página sin refresco en vivo, o sea otra cosa). El `antes` sale de un
  `git worktree`, construido con las **variables de producción**.
- ⚠️ **Playwright acá usa el Chrome INSTALADO del usuario, que se actualiza solo.** Entre el
  09/11 y el 10/11 pasó de 156 a 157 sin que nadie lo tocara. Por eso anotar la versión no
  alcanza: **re-medir las dos ramas** es lo único que vuelve comparables dos tablas.
- ⚠️ **ANOTÁ EL ELEMENTO DEL LCP JUNTO A CADA NÚMERO.** Es el control más barato que existe
  y el único que cazó una tabla falsa **sin que nadie supiera la causa**: si las corridas
  dicen `h1` en unas y `product-photo` en otras, ya no se está midiendo lo mismo. Anotar
  también `loadEventEnd` cuesta nada y habría ahorrado tres versiones equivocadas de un
  hallazgo.
- ⚠️ **Una mediana solo promedia mediciones del MISMO fenómeno.** Cuando la dispersión no es
  ruido sino dos fenómenos distintos, la mediana elige el mayoritario **y no avisa**. Y si
  una tanda da un resultado dudoso, la salida es **aislar la variable** (neutralizar el
  cambio en el `dist/` ya construido y volver a medir), **no ampliar la muestra** hasta que
  el número entre: eso cambia el método a mitad de camino.
- ⚠️ **Una medición tiene que poder dar que NO**, y conviene comprobarlo con un **control
  positivo**: metele vos la perturbación que buscás y verificá que el arnés la ve. Dos veces
  en ese plan una medición no podía detectar lo que afirmaba descartar.
- **Las cuatro trampas del arnés, todas pagadas ya:**
  1. **`route.fulfill` de Playwright entrega el documento SIN el freno de red de CDP** —
     64 ms contra 259 con el cuerpo **byte por byte idéntico**, sin solaparse. Interceptar
     regala ~195 ms, más que cualquier efecto que se esté buscando. **Interceptá las dos
     ramas o ninguna**, nunca mezcles.
  2. **Esperá a que `getAnimations()` quede quieto** antes de leer geometría, o medís la
     animación de entrada todavía corriendo (pasó: 12 px que no eran del cambio).
  3. **Para ver el respaldo de una fuente hay que bloquear `.woff2` Y `.woff`**: el
     `@font-face` lista las dos y bloquear una sola carga la fuente igual, así que se mide
     el estado equivocado creyendo que es el respaldo.
  4. **Una pestaña de fondo miente**: las transiciones no arrancan y las animaciones no
     avanzan. Con Playwright `visibilityState` siempre es `visible`.
- **Y el sesgo que no es del arnés:** los dos builds le pegan a la **API de producción en
  vivo**. Si el dueño edita el catálogo entre las dos construcciones, la comparación queda
  contaminada y nada avisa. El control es comparar las URLs de foto de los dos `dist/`
  (mismo md5) antes de creerle a la tabla.
- **Un umbral solo sirve aplicado contra el estado CORRECTO.** Comparar «autohospedada +
  precarga» contra «Google Fonts» cuando el estado relevante era «autohospedada sin
  precarga» convirtió una regresión del 22 % en un «+28 ms, pasa». Antes de aplicar un
  umbral, enumerá los estados posibles, no dos.

### Al escribir el porqué

- ⚠️ **Un comentario equivocado no da error, no rompe ningún test, y el próximo lo lee como
  medido.** Apareció **cinco veces** en un solo plan. Si un número aparece en **dos**
  lugares, ya divergió: dejá **una** copia y que los demás la citen.
- ⚠️ **Un mecanismo que explica los datos Y cita código real puede estar igual de equivocado
  que una corazonada.** Lo que separó uno de la verdad fue una medición de 15 segundos que
  nadie hizo antes de escribirlo.
- ⚠️ **Todo número que escribas tiene que salir de un comando que corriste** — incluidos los
  que te pasaron de arriba y los que describen tu propio trabajo. Los errores de ese plan se
  repartieron entre números heredados sin re-medir y números inventados sobre el trabajo
  propio (contar mal sus propios tests sin abrir el archivo).
- ⚠️ **Antes de concluir desde un dato cierto, enumerá TODOS los blancos a los que aplica.**
  «Esas insignias son `position: absolute`» era verdad y valía para **un blanco de tres**.

### ⚠️ Lo que la medición dejó sobre la mesa: las fotos pesan demasiado

Medido el 10/11 con red frenada (150 ms, 1,6 Mbps — datos móviles de un cliente
venezolano), el LCP de las tres pantallas es **malo en las tres**, y el umbral «bueno» de
Google es 2,5 s:

| Pantalla | Móvil | Escritorio | Elemento |
|---|---|---|---|
| Portada | 788 ms | 804 ms | `hero-art` / `h1` — **la única buena** |
| Listado de categoría | **9,9 s** | **30,6 s** | `product-photo` |
| Ficha | **4,2 s** | **11,4 s** | `pdp-main` |

El listado es **la primera pantalla que ve un cliente que llega por un enlace de
categoría**, y es la peor de las tres. La causa es una sola y está medida:

> **Una página de listado baja 12,9 MB de fotos.** Son 12 archivos **PNG** de
> **542 KB a 1,5 MB cada uno**, servidos a **1254×1254** para cajas de ~350 px. A 1,6 Mbps
> eso es **más de un minuto** de descarga, y la foto que define el LCP compite por el ancho
> de banda con las otras once.

Ninguna tarea del plan de fluidez lo toca y meterlo habría sido ampliar el alcance solo.

**Es el hallazgo más valioso del trabajo y está PENDIENTE de una conversación con el
dueño.** Si alguien va a invertir una tarde en que la tienda «se sienta rápida», es acá y no
en el movimiento. Ojo con el bloqueador conocido: **no hay `sharp`** en este repo (las
imágenes van como `<img src>` plano, no `astro:assets`), así que redimensionar no es una
línea de config.

⚠️ Y un dato que conviene tener antes de medir esto: en el listado, el evento `load` **a
veces espera a la foto `lazy` y a veces no**, dentro del mismo build. Es una carrera que no
está aislada. Si una medición del listado da ~1,2 s, no mejoró nada: se cortó la ventana.

## Qué es y qué NO es
- **Es** un catálogo de **solo lectura** que consume la API pública de `calc3d-api`
  (`/public/store/*`). Sin sesión, sin datos personales guardados.
- **NO es** un ecommerce con pago. El pedido **se cierra por WhatsApp** (decisión
  explícita: evita pasarela y toda la superficie de seguridad de los pagos).
- ⚠️ **Y desde el 2026-11-11 tampoco se REGISTRA en ninguna parte**: el botón abre WhatsApp
  y nada más. Ver «El pedido va directo a WhatsApp» abajo.
- **NO hay cuentas de cliente, y ya ni siquiera se pide el nombre.** No se guarda ningún
  dato personal en ningún lado: el único que existe es el que WhatsApp ya trae.

## SEO (lo que NO se puede regresar)

> ⚠️ **Revertido en parte el 2026-12-10** (decisión del dueño): categorías, fichas y
> colecciones ya no tienen página propia en el HTML. Ver «La tienda se arma en el
> NAVEGADOR». Lo de abajo vale solo para `/`, `/tienda/` e `/impresion-3d/`.

- Una página HTML por ruta **y por producto**, con su `<title>`, `description`, canonical,
  OG y, en las fichas, **JSON-LD `Product`**. El contenido está en el HTML (las islas lo
  SSR-renderizan en el build), no solo tras hidratar.
- `@astrojs/sitemap` genera el sitemap **incluyendo las fichas** (`/producto/*`) — ventaja
  sobre la vanilla, que las dejaba afuera. `robots.txt` (dinámico, `src/pages/robots.txt.ts`)
  apunta al sitemap absoluto. Una ruta inexistente da **404 real** (`404.astro` → `dist/404.html`).
- **Necesita `PUBLIC_SITE_URL`** (dominio sin barra final) para el sitemap y las canónicas
  absolutas; sin ella se omiten.

## El build hornea, y el navegador REFRESCA (2026-11-08)

> ⚠️ **Superado el 2026-12-10 para categorías, fichas y colecciones** (ya no se hornean,
> ver arriba). Sigue valiendo para la portada y `/tienda/`.


El build del **catálogo, las fichas, el inicio y los banners** trae todo de la API
(`getStaticPaths` / frontmatter) y lo deja como HTML. Por eso **la API tiene que estar
arriba en el build**; si cae, el build **falla fuerte** (no publica un catálogo vacío).
Local: `PUBLIC_API_URL=http://localhost:3001/api pnpm build`.

⚠️ **Pero eso ya no es toda la historia.** Desde el 2026-11-08 las islas vuelven a
preguntarle a la API **al montar** y reemplazan lo que cambió: prender o apagar un
producto, corregir un precio o cargar un banner **se ve sin reconstruir el sitio**. Lo
hace `useEnVivo` (`lib/vivo.ts`), y lo usan el catálogo (general y de categoría), la
ficha, los destacados y las categorías del inicio, y los tres tipos de banner.

**Por qué así y no una SPA** (decisión del dueño, con las dos opciones medidas): el
primer pintado ya trae productos, así que Google y la previsualización de WhatsApp los
leen del HTML. En una SPA el `index.html` queda en ~2 KB sin un solo producto —medido en
las páginas de Detales, que son ese patrón— y cada ficha compartida previsualiza igual.

Tres reglas que sostienen esto:

1. **Lo que se rederiva usa las MISMAS funciones puras del build** (`listadosDe`,
   `vistaDeListado`, `destacadosDe`, `bannerDeCategoria`…). Si el navegador listara por su
   cuenta, el día que cambie la regla el sitio diría una cosa recién construido y otra un
   minuto después.
2. **Una categoría que se quedó sin productos se muestra VACÍA, no con lo horneado.** La
   primera versión conservaba lo horneado ahí y seguía mostrando el producto que el dueño
   acababa de apagar — justo el bug que esto venía a cerrar.
3. **Si la API falla, se conserva lo horneado y se avisa.** Y **no se reintenta**: el tope
   público es 120 peticiones por minuto y el costo de fallar es ver datos de hace un rato.

⚠️ **Lo que SIGUE necesitando un build**: la página propia de un producto nuevo (su
título, su descripción y su JSON-LD). Mientras no exista, su enlace igual funciona — lo
rescata la 404, ver abajo — pero responde con estado 404.

⚠️ **`PUBLIC_API_URL` se HORNEA en el bundle del cliente.** Al probar el refresco contra
una API distinta hay que **reconstruir**: una corrida apuntando a producción parece
demostrar que el refresco no anda.

### El refresco en vivo CRUZA, y es una `animation` (no una transición) — 2026-11-09

Cuando `useEnVivo` reemplaza un dato que estaba horneado (un precio, una insignia, el texto
de la franja), el valor nuevo no aparece seco: **cruza**. Dos formas, y la diferencia
importa:

- **`useCruce(valor)`** (`components/ui/Cruce.tsx`) esparce el atributo sobre un elemento
  que YA existe — cero nodos nuevos.
- **`<Cruce valor>`** solo para **texto suelto en línea** (el precio de la tarjeta es un
  nodo de texto dentro de un `.price`; el de la franja, un nodo hermano de un emoji).
  Un envoltorio en línea alrededor de texto en línea no cambia la geometría; uno alrededor
  de un hijo `display: block` o de un hijo de flex/grid **sí**. Por eso son dos formas.

⚠️ **Es una `animation` y NO una `transition`, y las tres razones son trampas reales:**

1. **Una transición de 0 a 1 obliga a declarar el dato invisible EN REPOSO**, y entonces con
   `prefers-reduced-motion` se queda esperando: la guardia global solo baja duraciones a
   `0.01ms`, **no** cancela estados, así que el dato nunca llegaría a opacidad 1. Con una
   animación el reposo es opacidad **1** y el 0 vive solo dentro del keyframe: si la
   animación no corre, el dato simplemente está ahí. Por eso tampoco necesita el techo por
   tiempo que sí necesitan las fotos.
2. **La transición de las fotos no se podía reusar:** su selector es `img[data-fundir]`,
   fijado **textualmente** por `fotos-funden.spec.ts`. Ampliarlo rompe un guardián ajeno.
3. **`transition` es un atajo**, y los blancos del cruce son elementos cualesquiera —
   `badge.tsx` trae `transition-[color,box-shadow]`, que el atajo se habría comido.

- **Hay DOS keyframes idénticos** (`cruce-1` / `cruce-2`) y el atributo alterna entre ellos.
  Con uno solo, un elemento que cruza dos veces seguidas no vuelve a animar: reasignar la
  misma `animation` no la reinicia.
- ⚠️ **La guardia de `reduce` (`[data-cruce] { animation: none }`) gana SOLO POR ORDEN.**
  `[data-cruce]` y `[data-cruce='1']` pesan lo mismo (0,1,0), así que **mover el bloque
  arriba de las marcas devuelve el destello sin que nada se vea roto** — y meterlo en un
  `@layer` lo rompe igual. Las dos mutaciones están **medidas en rojo** contra
  **`src/cruce-funde.spec.ts`**: subir la guardia → ROJO; encaparla → ROJO.
- **Lo que APARECE también cruza**, y no es un capricho: `.pdp-badges` es `display: flex` en
  flujo normal justo encima del `<h1>` de la ficha, y `.price-alt` es `display: block`, así
  que una insignia o un tachado que aparece **empuja la página**. Solo en las tarjetas las
  insignias son `position: absolute` y no mueven nada — ése fue el dato cierto al que se le
  dio un alcance que no tenía, en dos blancos de tres.
- **El `0` NO cuenta como ausente.** Un «de $12 a $0» es justo lo que hay que mostrar; un
  `ausente = (v) => !v` lo escondería y ningún caso feliz lo notaría.
- **En la ficha dispara `p.price`, no el total**: fundir el total convierte el contador de
  cantidad en un parpadeo.

### El producto BORRADO deja de ofrecerse (2026-11-08)

Borrar o despublicar un producto no se veía hasta el próximo despliegue, por dos
caminos distintos:

- **La ficha.** `getJson` lanzaba el **mismo `Error`** para un 404 que para un
  corte de red, así que `useEnVivo` se quedaba con lo horneado y la página decía
  *«no pudimos conectar con el catálogo»* —falso— encima del producto muerto, con
  su precio y su botón de comprar. Ahora el 404 es **`NoExiste`** (`lib/api.ts`),
  `useEnVivo` devuelve **`noExiste`** aparte de `error`, y `FichaEnVivo` muestra
  «Este producto ya no está disponible».
  - ⚠️ **Esa guarda va ANTES de la de `!datos` y PISA lo horneado, a propósito.**
    Conservarlo es justo lo que no hay que mostrar. Es la única diferencia entre
    los dos estados: si la API no contesta, lo horneado es lo mejor que hay; si
    la API contesta que no está, lo horneado es la ficha de algo que no se vende.
  - ⚠️ El dato para distinguirlos **ya llegaba**: la API pública devuelve 404
    para lo borrado **y para lo despublicado** (filtra por `visible`).
- **Los relacionados.** Se elegían dentro del `getStaticPaths` de
  `producto/[slug].astro` y nunca se refrescaban. La regla salió a
  **`lib/relacionados.ts`** (`relacionadosDe`), que ahora usan el **build Y la
  isla** (`RelacionadosEnVivo`, `client:visible`): con dos caminos, el sitio
  ofrecería una cosa recién construido y otra un minuto después.
  - ⚠️ Pide el catálogo **COMPLETO**: la tarjeta dice «desde» cuando alguna
    opción suma y los recargos solo vienen en esa respuesta. Con la liviana el
    «desde» desaparecería al refrescar, que es peor que no refrescar.

⚠️ **Esto arregla lo que ve el VISITANTE, no lo que ve Google.** El HTML horneado
sigue teniendo el `og:title` y el JSON-LD del producto muerto hasta el próximo
despliegue. Se evaluó un deploy hook de Pages y **el dueño eligió el arreglo en
vivo primero**; el hook queda disponible si algún día molesta lo de Google.

⚠️ **Una mutación mintió y hay que saberlo**: los tests de pantalla de la ficha
moquean `fetchProducto` y lanzan `NoExiste` ellos mismos, así que **nunca pasan
por `getJson`** — romper la detección del 404 los dejaba a los 5 en verde. Por
eso existe `lib/api.spec.ts`, que prueba el único lugar donde se decide cuál de
los dos errores es.

### El enlace de un producto que todavía no tiene página

> ⚠️ **HISTORIA desde el 2026-12-10**: ya no hay fichas horneadas ni rescate en la 404.
> El `_redirects` que se descartó acá en noviembre volvió, pero ahora **no hay ninguna
> página real debajo que pueda tapar**, que era justo lo que rompió aquella vez.


Lo resuelve **la 404** (`RescatarProducto.tsx`): si la ruta es `/producto/<algo>/`, en vez
del cartel se resuelve ese producto contra la API.

⚠️ **NO se puede hacer con una regla de reescritura, y está probado.** El 2026-11-08 se
intentó con `public/_redirects` (`/producto/* -> /p/ 200`) y en producción **tapó las
fichas que sí existían**: todas pasaron a devolver la cáscara y perdieron su título, su
descripción y su JSON-LD. La suposición de que Cloudflare sirve primero el archivo
estático es falsa para ese caso. La 404, en cambio, solo se sirve cuando no hay archivo.
⚠️ Y no se puede probar en local: `astro preview` no lee `_redirects`.

**La pestaña dice el nombre del producto (2026-11-09).** El rescate mostraba el producto
entero pero dejaba la cabecera del cartel, así que la pestaña decía «Página no
encontrada» encima de un reno. Lo corrige `lib/titulo.ts` (`tituloDeFicha`), que aplica
`FichaEnVivo` en un efecto, y la 404 deja solo la marca antes de pintar para que no
parpadee el título de error.

- ⚠️ **`tituloDeFicha` devuelve `null` mientras no se sabe** (la respuesta viaja, o solo
  hay horneado). Devolver siempre un texto es el mismo bug con otro disfraz: en una
  ficha de verdad el título horneado ya es el correcto.
- ⚠️ **La mutación que hay que recordar**: romper solo el efecto de `FichaEnVivo` deja
  los tests de función pura en VERDE y la pestaña mintiendo. Por eso hay tests en las
  dos capas (`lib/titulo.spec.ts` y `FichaEnVivo.spec.tsx`); medido el 2026-11-09:
  3 de pantalla en rojo, 0 de función pura.
- La marca sale de `meta[property="og:site_name"]`, que ya está en la cabecera: no se
  escribe «Banano Lab» una segunda vez en el script.

⚠️ **DECISIÓN DEL DUEÑO (2026-11-09): el SEO de un producto nuevo se pierde a
propósito.** Se le ofrecieron las tres salidas —deploy hook de Pages, reconstruir a mano,
o renderizar la ficha en el servidor con el adaptador de Cloudflare (que no costaba el
SEO)— y eligió **ninguna**: no quiere reconstruir el sitio ni esperar un build cada vez
que carga productos. O sea que hasta el próximo despliegue, una ficha nueva:

- responde **404** (el visitante igual la ve completa, y ahora con su título);
- se comparte por WhatsApp con la tarjeta del cartel de error (`og:title` = «Página no
  encontrada»), que es el costo real de esto, no la pestaña;
- no la indexa Google.

Medido ese día antes de decidir: **13 productos en la API, 3 en el sitemap** — 10 fichas
respondiendo 404. Un `git push` a este repo las hornea todas; el problema vuelve con el
siguiente producto. **No reabrir el tema sin que lo pida el dueño.**

**Lo que SÍ llega solo, y conviene no confundir.** Un producto nuevo aparece en la tienda
sin ningún despliegue: sale en el catálogo (se refresca contra la API al abrir la página)
y su ficha abre entera por el rescate. Lo ÚNICO que espera un build es que la ruta
responda **200** en vez de 404 — o sea, la tarjeta de WhatsApp y Google. Si el dueño
dice «los productos no llegan solos», casi seguro está hablando de eso y no del catálogo.

**Las dos salidas, con el costo medido el 2026-11-09 — y el dueño eligió NINGUNA:**

| Salida | Qué cuesta |
|---|---|
| Función de Pages (`functions/producto/[slug].ts`) que sirva la cáscara con las etiquetas del producto | Un push para instalarla y nunca más. No toca dominio ni panel. |
| Renderizar la ficha en el servidor (`prerender = false`) | ⚠️ **Obliga a mudar la tienda de Pages a Workers.** |

⚠️ **`@astrojs/cloudflare` YA NO SOPORTA CLOUDFLARE PAGES.** Textual de su documentación:
*«The Astro Cloudflare adapter no longer supports deployment on Cloudflare Pages»* — ahora
apunta a Workers. O sea que el SSR de la ficha **no es un cambio de código**: es mudar el
proyecto y llevarse `bananolab-3d.com` de Pages a Workers, con la tienda en vivo y en el
mismo panel donde el 2026-11-07 ya se creó un Worker por error. Datos para no volver a
investigarlo: Astro instalado **7.3.8**; `@astrojs/cloudflare@14.3.4` pide astro `^7.2.0`
(sirve sin subir Astro) y `14.4.x` pide `^7.4.0`.

**Decisión del dueño (2026-11-09, segunda vez): dejarlo como está.** Se le ofrecieron las
dos y dijo que no. El cliente que navega la tienda ve todo bien; el link pegado en un chat
muestra «Página no encontrada» hasta el próximo despliegue, y eso está aceptado.

## Tramos de mayoreo: DOS formas, y el recargo va aparte (2026-11-08)

`lib/precio.ts` **reimplementa** `precioConTramos` (la tienda no importa shared),
así que tiene que cobrar **lo mismo** o la ficha diría un número y el pedido
llegaría con otro.

| Forma | Campo | Cuándo |
|---|---|---|
| Precio fijo | `unitPriceUsd` | La nueva. Es la única que permite un precio redondo. |
| Descuento | `discountPct` | La vieja. ⚠️ **No se puede retirar**: hay fichas publicadas guardadas así. |

- ⚠️ **`recargos` es un parámetro OBLIGATORIO**, no opcional con default 0. Un
  precio fijo reemplaza al precio de **LISTA** y los recargos de opción se cobran
  **encima**; con un default, un llamador que se olvide muestra el tramo pelado
  mientras el servidor cobra tramo + recargo, y el cliente ve **menos** de lo que
  se le cobra. Que el compilador obligue a decidir en cada llamada es la
  protección — lo pidió la revisión de seguridad, y tenía razón: el servidor ya
  lo pasaba y la ficha y el carrito no.
- Quien de verdad quiere el precio de lista pasa **0**, y así **se lee que lo
  decidió**: la tabla de tramos de la ficha lo hace, porque muestra el «desde N u,
  $X c/u» del producto y no el de la combinación que el visitante tenga elegida.
- **El carrito DENORMALIZA `recargo`** al agregar, como ya hacía con los tramos y
  el mínimo: su `unit` viene congelado y ya sumado, así que sin ese dato no podría
  separarlos. ⚠️ Un carrito guardado **antes** del 2026-11-08 no lo tiene y vale
  0, que es exactamente lo que valía para esos productos.
- **`descuentoDeTramo`** deriva el «−17 %» de la tabla: hay **un** número
  guardado, no dos que mantener de acuerdo.
- ⚠️ Medido en producción ese día: **ninguna ficha tiene tramos Y recargos a la
  vez** (el único con tramos no tiene recargos). O sea que el agujero habría
  quedado latente hasta que el árbol de Navidad llevara mayoreo.

## El carrusel de la portada (2026-11-11)

`.coleccion-fila` eran ~5,5 tarjetas de 200 px cortadas en seco, con la barra de scroll
del sistema a la vista y sin ninguna señal de que aquello se desplazaba. Ahora es
**`components/ui/Carrusel.tsx`**: 4 tarjetas en escritorio, 2 en tablet y **1,3 en móvil**
—el 0,3 es lo que hace que se VEA que hay más—, con flechas, `scroll-snap`, arrastre con
mouse y sin barra. **Sin librería**: es `overflow-x` + snap + unas pocas líneas.

- ⚠️ **`behavior: 'smooth'` NO MUEVE NADA en esa pista**, y por eso el desplazamiento se
  anima a mano. Medido en Chrome: `scrollBy`/`scrollTo` con `smooth` dejan `scrollLeft`
  en 0 y la animación nunca arranca; con `'auto'` se mueve perfecto. **La causa no quedó
  establecida**: en ese mismo navegador `requestAnimationFrame` entregó **un solo cuadro**
  para 320 ms, o sea cuadros famélicos. Lo que importa es que la animación propia
  **degrada bien**: con cuadros normales anima y con cuadros famélicos salta al lugar
  correcto; `smooth` no hacía nada y los 9 tests seguían verdes (jsdom no tiene scroll).
- ⚠️ **Después de mover se vuelve a medir A MANO**, sin esperar el evento `scroll`: ese
  evento va alineado con los cuadros y llegaba tarde, así que la fila quedaba movida y la
  flecha izquierda APAGADA — sin forma de volver. Medido.
- ⚠️ **El arrastre se engancha SOLO a `pointerType === 'mouse'`.** El dedo ya tiene el
  scroll nativo; interceptarlo es cómo estos componentes terminan sintiéndose peores que
  un scroll normal. Y un arrastre suprime el `click` siguiente **en captura**, o deslizar
  la fila abre una ficha que nadie quiso abrir.
- Las flechas **se esconden bajo 560 px**: con 1,3 tarjetas, dos botones de 44 px tapan
  producto, y ahí el dedo es la forma natural. El teclado no se queda sin salida (los
  enlaces de las tarjetas son focalizables).
- **Un clic = UNA tarjeta (2026-11-26).** Antes saltaba `clientWidth × 0,9` (una página) y
  se perdía de vista lo que se estaba mirando. El paso es el ancho del primer hijo + el
  `column-gap` de la pista, y el destino es el borde de tarjeta **más cercano EN LA
  DIRECCIÓN** de la flecha (Siguiente `floor(pos + ε) + 1`, Anterior `ceil(pos − ε) − 1`,
  con `pos = scrollLeft / paso` y ε = `TOLERANCIA` = 0,01 tarjeta). ⚠️ **No `Math.round`**:
  desde 300 con paso 216 mandaba «Anterior» a 0 y se saltaba la tarjeta que asomaba. Y ε no
  es decorativa: con zoom un borde «alineado» vale 215,6 y sin ella «Siguiente» se movía
  0,4 px. Las dos mutaciones están medidas en rojo.
- **Flechas amarillas de 44 px (2026-11-26)**, ícono `ChevronLeft/Right` de lucide.
  ⚠️ **Van centradas en la FOTO, no en la tarjeta**: con `top: 50%` caían sobre la unión
  foto/título y tapaban el título. La foto es 1:1 y mide el ancho de una columna, así que
  `top` repite la cuenta de `grid-auto-columns` con `100cqw` (`.carrusel` lleva
  `container-type: inline-size`). **Si cambia la proporción de la foto o esa cuenta, la
  flecha se descentra sin que nada falle.**
- **En los extremos la flecha se FUNDE y desaparece** (`opacity: 0` + `visibility` diferida
  + `pointer-events: none`), con `disabled` puesto. Antes quedaba al 30 %: al ser
  `position: absolute` no cambia el layout, así que no había nada que conservar.
- ⚠️ **Dos clics seguidos dejaban el `scroll-snap` apagado PARA SIEMPRE** (medido el
  2026-11-26): el segundo leía el snap que el primero ya había puesto en `none` y lo
  «devolvía» así. Ahora un clic nuevo cancela el cuadro pendiente y el snap original se
  guarda una sola vez (`snapOriginal`). Con un clic por tarjeta es común hacer clic otra vez
  antes de que termine la animación, así que esto dejó de ser un caso raro.
- **Dos clics rápidos avanzan DOS tarjetas.** Con la animación en vuelo, `scrollLeft` está
  todavía antes del destino, así que el borde «siguiente» calculado desde ahí era el MISMO
  destino y el segundo clic no hacía nada. El componente guarda el destino pendiente
  (`destinoPendiente`) y, si hay una animación en curso, el clic siguiente calcula un paso
  desde ESE destino en la dirección pedida (Siguiente + Anterior vuelve al punto de
  partida). Al terminar la animación se limpia.
- Al **desmontar** (navegación del router) se cancela el `requestAnimationFrame` pendiente:
  si no, el cuadro escribiría en una pista que ya no existe y haría `setState` sobre un
  componente desmontado.
- Tests: `ui/Carrusel.spec.tsx` (18). ⚠️ Los del destino le pasan un `requestAnimationFrame`
  que responde con un instante muy posterior: así miden el DESTINO —y su recorte en los dos
  extremos— sin depender de cuadros. El ancho de tarjeta se le inyecta con un
  `getBoundingClientRect` a mano (jsdom da 0, y con paso 0 la flecha no mueve nada).
- ⚠️ **`setup-dom.ts` ganó dos dobles**, `ResizeObserver` y `matchMedia`, que jsdom no
  trae. Van ahí y **no** como guardas en el componente: un `typeof X !== 'undefined'` sería
  código muerto en todo navegador real.

**La tarjeta** cambió con él: la foto pasó de `4/3` a `4/5` y **el 2026-11-26 a `1 / 1`**
(`.product-photo`, `.product .ph`, y también `.cat-card-foto`, que era `4 / 3`): las fotos
del catálogo son PNG cuadrados (1254×1254) y con `object-fit: cover` cualquier otra
proporción las recorta (4/5 cortaba los lados, 4/3 arriba y abajo). Lo exige
`src/fotos-cuadradas.spec.ts`. **«Personalizable» bajó de la foto al cuerpo**
—las otras tres insignias son anuncios, ésa es un atributo— y la **etiqueta de categoría se
esconde cuando toda la franja es de la misma**, derivado de los datos y no de haber pasado
`categoria`. Desde el 2026-11-27 `TarjetaIndice` **también** muestra «Personalizable» (el
índice liviano lleva `custom`, que pide el filtro «Personalizables»): ver «Catálogo v2».

**Contraste:** `--text-faint` era `#5d76a0` = **3,90:1** sobre la tarjeta, por debajo del
4,5 de AA y a 12 px. Pasó a `#7e97bd` = **6,05:1**, todavía por debajo de `--text-dim`
(8,30) para conservar la jerarquía. Lo usan cuatro textos chicos, todos sobre fondo oscuro.

**El hero no entraba en un teléfono.** Medido a 390×844: los botones arrancaban en **747 de
844** y el segundo terminaba en 847, fuera de la pantalla. Con el título a 30 px y el arte
a 150, van de **600 a 700**. ⚠️ La primera medición dio números absurdos porque
`window.scrollTo(0, 0)` **no llegó**: con el `scroll-behavior: smooth` del repo hay que
pasar `behavior: 'instant'`, que ya está escrito en la sección de mediciones.

## Áreas táctiles y el botón flotante de WhatsApp (2026-11-11)

- **`BotonWhatsapp.astro`**, montado en `Base`. ⚠️ Lleva **`data-bl="wa-directo"` y no
  `cotizar`**: los `cotizar` los intercepta `PiezaAMedida` para abrir su modal, y éste
  tiene que abrir el chat. Los dos los rellena `WhatsappCotizar`. **Nace `hidden`** y se
  muestra al tener teléfono: si naciera visible, con la API caída habría un botón de venta
  que no hace nada.
- ⚠️ Su `:hover` que mueve vive dentro de `@media (hover: hover)` **porque lo exigió
  `hover-con-reduce.spec.ts`**: en un teléfono un hover que mueve se queda pegado al tocar.
  El guardián hizo su trabajo.
- **Áreas táctiles de 44 px**: «Ver todo →» daba 20 y los enlaces del pie 33. ⚠️ La regla
  va con **`(pointer: coarse), (max-width: 560px)`**, las dos. Lo correcto en teoría es
  solo la primera —decide el dedo, no la pantalla—, pero **un Chrome de escritorio
  redimensionado a 390 px sigue reportando puntero FINO**, así que con esa sola no se puede
  verificar sin emular un dispositivo: medido, el pie seguía en 33. Con el ancho, queda
  comprobable. Después: pie 45-60, «Ver todo» 44.

## El guardián de voseo tenía un agujero ESTRUCTURAL (2026-11-11)

La lista a mano caza lo que alguien pensó en enumerar; un imperativo de un verbo que no
esté pasa en verde. **Dos textos sobrevivieron desde el 09/11**: «coordiná» en la franja
del encabezado y «Cotizá» en la **meta description**, o sea el texto que muestra Google.
Y al poner el patrón apareció un **tercero** que nadie había visto, en `/impresion-3d/`.

- El arreglo es un **patrón sobre `-á`** con lista blanca (`IMPERATIVO_EN_A`), igual que ya
  se hacía con el presente.
- ⚠️ **El primer intento excluía los futuros dejando fuera lo terminado en `-rá`, y ESTABA
  MAL**: se comía «mirá», «comprá», «esperá», «mostrá» — los imperativos más comunes de una
  tienda. Lo cazó el test de discriminación. Es **el mismo error** que se cometió horas
  antes en el guardián de la API con una exención de `-rás` que escondía «comprás».
- **Se eligió fallar hacia el FALSO POSITIVO**, y el costo está medido: en todo el código
  hay tres palabras terminadas en «á» y **ni un futuro**. Si aparece uno, el test se pone
  rojo nombrándolo y se agrega a la lista blanca: una línea, a la vista. Al revés, el
  defecto se publica.
- ⚠️ **`-é` y `-í` quedan fuera del patrón**: chocan con el pretérito de «yo» («compré»,
  «escribí»), donde el falso positivo sería constante.
- ⚠️ **El guardián de `calc3d-api`/`calc3d-web` tiene el MISMO agujero y sigue abierto**:
  su lista de imperativos son 12 palabras. Acá no se tocó porque es otro repo y tiene
  trabajo sin desplegar.

## Una opción puede EXIGIR una medida de otro grupo (2026-11-11)

Los grupos de opciones son independientes y se suman sin mirarse, así que el árbol de
Navidad se podía pedir en **12 cm con 7 nombres** —que no entran— y la ficha cotizaba
**$9,50** cuando con los 18 cm que hacen falta son **$16,50**: $7 regalados por pedido.

⚠️ **La regla ya estaba escrita en el catálogo y nadie la leía**: el dueño rotula la
opción «**7 nombres · desde 18 cm**». `lib/restricciones.ts` la lee de ahí
(`restriccionDeMedida`), apaga los tamaños que no alcanzan y sube al permitido más barato
(`corregirSeleccion`). **Decisión del dueño** frente a las otras dos salidas: un mecanismo
de dependencias en el modelo (correcto, pero es migración + contrato + pantalla de panel) o
partir el producto en dos (sin código, pero le cambia el catálogo y las URLs).

- ⚠️ **EL LÍMITE: depende de un TEXTO.** Si la etiqueta se reescribe de otra forma —«7
  nombres (18 cm o más)»— la regla deja de aplicar **y nada falla**: vuelve el bug. Las
  formas reconocidas están fijadas en `restricciones.spec.ts`.
- **Nada está escrito a mano**: el grupo de medidas se DERIVA (aquel cuyas opciones son
  todas «N cm»), así que renombrarlo «Alto» no lo rompe, y ningún `slug` aparece en el
  código. Para el resto del catálogo la función devuelve `null` y no cuesta nada.
- **La corrección SUBE el precio sin que el visitante lo pida, así que se dice** (un
  `role="status"` bajo las opciones). Un número que cambia solo es el mismo bug al revés.
- Las opciones prohibidas **se apagan, no se esconden**: una opción que desaparece deja al
  visitante buscando el tamaño que vio hace un segundo.
- **Personalización obligatoria por producto (2026-12-25): es OTRA regla.** Llega de la API
  (`customRequired`, casilla del panel) con su ejemplo (`customHint`). Si el producto pide
  nombres, manda la regla de los nombres.
  - El aviso sale **al intentar agregar**, junto al cuadro y con el foco puesto ahí; el
    botón queda encendido (en los nombres, en cambio, se apaga).
  - ⚠️ **El cajón la vuelve a preguntar al abrir**, en una petición y siempre que haya
    renglones: un carrito guardado antes de marcar la casilla no lo sabe. Mientras pregunta
    no hay botón de WhatsApp; si el catálogo no contesta, vale lo guardado.
- **Campos propios por producto (2026-12-25), en lugar del cuadro.** Llegan en
  `customFields`; sin ellos todo sigue igual. Con ellos no cuentan ni la nota obligatoria ni
  los nombres.
  - `lib/campos.ts` es la COPIA de `shared/calc/campos-personalizacion.ts` (la tienda no
    consume `shared`). Tocar una es tocar las dos.
  - **Campos de color (2026-12-26):** los que traen `swatches` se eligen por la muestra
    (`ficha/SelectorDeColor.tsx`, radios nativos) hasta 4. **Con más de 4 (2026-12-30, pedido
    del dueño) es una lista** (`ficha/ListaDeColores.tsx`) con la bolita y el nombre, y al
    final «Otro color (por consultar)», que avisa que se confirma por WhatsApp. El tope y ese
    texto viven en `lib/campos.ts` y en la API: el servidor rechaza cualquier otro. En el carrito y en WhatsApp dicen lo mismo que una lista.
  - `filasDeCampos` junta de a dos: dos listas seguidas o dos textos de hasta 3 letras.
  - ⚠️ **El carrito guardado se compara con el catálogo de HOY** (`alDia` en `Carrito.tsx`).
    La clave de cada renglón es la del GUARDADO: con la del corregido, «Quitar» no lo
    encuentra.
  - **«Completar datos»** (`lib/completar.ts`) abre la ficha con `#completar` y reemplaza ese
    renglón. Cuál es viaja en `sessionStorage`, no en la dirección: lleva datos del cliente.
- **La foto es por producto (`customPhoto`) y llega como ENLACE en el mensaje.** Un renglón
  viejo, sin enlace, conserva «(te mando la foto por aquí)».
- **El campo de personalización deja de ser «(opcional)»** cuando lo elegido pide nombres:
  pasa a «Escribe los nombres, uno por línea», bloquea el botón de agregar y avisa si se
  escriben más de los que se pagaron (`problemaDeNombres`). Cuántos se pagaron sale de la
  misma etiqueta (`cantidadDeNombres`); «Más de 10 · lo coordinamos» no declara cuántos y
  solo exige que haya algo.
- ⚠️ **Y LA NOTA AHORA VIAJA EN EL MENSAJE DE WHATSAPP.** Hasta ese mismo día no llegaba a
  ninguna parte: iba en el `POST` a la bandeja, y al sacar ese POST se perdía entera y en
  silencio —el carrito la mostraba en pantalla y el mensaje no la decía—. Sin eso el pedido
  llega sin el dato con el que se fabrica la pieza. La FOTO no viaja (una clave de bucket
  no le sirve a nadie en un chat): el mensaje pide que la manden por ahí.
- Tests: `lib/restricciones.spec.ts` (22, función pura) y `ficha/Ficha.spec.tsx` (5, el
  CABLEADO — el bug vivía justo ahí, en que nadie leía la regla). Por mutación, que la
  ficha ignore `corregirSeleccion` tumba 2 de pantalla y **0** de función pura.

## El contador de cantidad se ESCRIBE (2026-11-11)

El número entre − y + era un `<span>`: para pedir 24 unidades había que tocar «+» 24 veces.
Ahora es un campo editable, en **`components/ui/Cantidad.tsx`**, y lo usan la ficha **y** el
carrito — con dos copias del mismo JSX, el día que una gane el teclado la otra se queda
atrás y nadie se entera (es lo que le pasó a las dos tarjetas del catálogo con «Nuevo»).

- Solo dígitos; vacío, 0 o negativo vuelven al mínimo **al salir**, no al teclear (si no,
  no se podría borrar para escribir otra cifra). Lo válido se confirma **en el acto**, para
  que el total, el tramo de mayoreo y el carrito se muevan mientras escribe.
- Enter confirma, ↑/↓ suben y bajan, y **dejar apretado − o + repite** (400 ms de espera,
  90 ms por paso).
- ⚠️ **El valor vigente vive en una REF, no en el estado.** Los pasos de la repetición
  salen de un temporizador que capturó el render en que arrancó: con el estado, las diez
  repeticiones calculan desde el MISMO número viejo. Lo encontró su test, que daba 2 donde
  esperaba 6.
- ⚠️ **El primer paso lo da el `click`, no el `pointerdown`**, y el `click` que viene
  DESPUÉS de un `pointerdown` se descarta. El teclado no emite `pointerdown`: sin ese
  filtro, el mouse contaría dos pasos por clic y el teclado ninguno.
- ⚠️ **Bajar del mínimo ya NO borra el renglón del carrito**: `−` se apaga y para sacar
  algo está «Quitar». Perder un renglón por tocar `−` una vez de más era fácil y no tenía
  deshacer.
- ⚠️ **El `.qty` pasó de 104 a 120 px** (el campo mide 40 donde el `span` medía 24), así
  que `.esq-cantidad` lo acompaña. Su guardián **solo comparaba el ALTO**, o sea que el
  ancho del esqueleto no lo vigilaba nadie: ahora `esqueleto-mide.spec.ts` lo deriva de las
  tres declaraciones que lo dibujan (2 botones + 2 huecos + el campo). Medido en el
  navegador: 120 px.
- ⚠️ **«Quitar» salió del `.qty`, y el bug era de ESPECIFICIDAD**: `.cart-del` (0,1,0)
  perdía contra `.qty button` (0,1,1), así que heredaba su `width: 32px` y su borde — el
  recuadro del hover no envolvía la palabra (la «Q» quedaba afuera) y era más alto que − y
  +. Como hermano, `.cart-del` manda sobre sí mismo. Medido después: 57×32 para un texto de
  37 px, alineado al píxel con el contador.
- Tests: `components/ui/Cantidad.spec.tsx` (9), incluidos la repetición con temporizadores
  falsos y los dos caminos del clic (mouse y teclado).

## El pedido va DIRECTO a WhatsApp (2026-11-11)

⚠️ **La tienda ya no escribe NADA en el servidor.** Hasta el 2026-11-11 el cajón pedía
nombre y WhatsApp, hacía `POST /public/store/orders` y recién entonces ofrecía el botón;
la pieza a medida hacía lo mismo contra `/custom-requests`. **Decisión del dueño:** las
dos puertas abren WhatsApp y punto. El formulario pedía datos que WhatsApp ya trae, en el
momento exacto de la compra, que es donde se pierden las ventas.

**La bandeja del panel queda sin usarse y NO se quitó** (decisión del dueño): el endpoint
sigue vivo, y por eso `api-escritura.ts` (`enviarPedido`, `enviarConsulta`),
`itemsParaPedido` y `validarContacto` **se quedan en el repo con sus tests**. No son
código muerto por descuido: volver atrás es un import.

**Lo que se perdió, dicho para que no lo descubra alguien dentro de seis meses:**
- un pedido que no se termina de mandar por WhatsApp **no deja ningún rastro**;
- el pedido ya no nace con `originChannel: STORE`: la atribución por campaña hay que
  ponerla a mano al crearlo en el panel;
- ⚠️ **el total del mensaje lo calcula la TIENDA y el servidor ya no lo recalcula**, así
  que una regla de precio que falte en `lib/precio.ts` se le manda al cliente **por
  escrito**. Esto cambia dónde tiene que vivir la validación del árbol de Navidad (el
  punto 1 del spec de noviembre pedía cerrarla «también en el servidor al crear el
  pedido», y ya no hay creación de pedido en el servidor).

**Reglas que no hay que romper:**
1. ⚠️ **El carrito NO se vacía solo**, ni al cerrar el cajón. Sin copia en el servidor,
   vaciarlo sobre un mensaje que capaz no se envió es perder el pedido entero. Se vacía
   quitando renglones. Lo mismo con el texto del modal de pieza a medida.
2. **El renglón del carrito guarda el unitario PRE-TRAMO** (base + recargos de opción); el
   descuento por mayoreo lo aplica `precioRenglon` con las unidades ACTUALES del producto
   en **todo el pedido** (`unidadesPorProducto`, 2026-12-26): diez nombres distintos son
   diez renglones a precio de 10. La misma regla que `priceItems` y el encargo de la API;
   la tabla de casos de `pedido.spec.ts` está repetida allá. Guardarlo ya con descuento lo
   aplicaría dos veces. ⚠️ La ficha NO mira el carrito: al agregar de a uno muestra el
   precio de uno y el cajón cobra menos, con «Precio por N unidades en total».
3. **El carrito DENORMALIZA** el nombre/imagen/tramos/mínimo en cada renglón al agregarlo,
   para renderizar el cajón **sin re-traer el catálogo** en cada página (robusto, sin
   depender de CORS para mostrar). De la API solo sale el mensaje (teléfono y tasa).
4. **Sin el WhatsApp del negocio no hay enlace: se DICE, no se esconde el botón.** Y
   mientras la info viaja se dice que está en camino — «todavía no llegó» y «llegó y no
   trae teléfono» son dos cosas distintas, y antes no se notaba porque el botón aparecía
   recién después de enviar.
5. La **pieza a medida** conserva **un** campo, el de qué necesita: sin él no hay mensaje
   que mandar. Desde el 2026-12-26 el botón está
   **prendido**: al tocarlo no agrega, dice qué falta y lleva el foco ahí. Que SOBREN nombres se
   avisa apenas pasa.

⚠️ **Y una advertencia sobre los tests:** `Carrito.spec.tsx` **nunca cubrió el checkout**,
así que al borrar el formulario entero los 416 tests quedaron **verdes**. Los casos del
flujo nuevo están en `Carrito.spec.tsx` («el pedido va directo a WhatsApp», 3) y en
`PiezaAMedida.spec.tsx` (3, el archivo no existía). Medido por mutación: devolver el
vaciado automático al cerrar tumba **1** test, el que corresponde.

La **pieza a medida** (`PiezaAMedida`) intercepta los enlaces `[data-bl="cotizar"]` por
delegación con `preventDefault`; si el JS falla, el enlace a WhatsApp (que pone
`WhatsappCotizar`) sigue andando.

## Catálogo: buscador, chips y orden ARRIBA (2026-11-26)

**Decisiones del dueño (no reabrir):**
- **`/tienda/` es el catálogo GENERAL**: todos los productos visibles (también los sin
  categoría), de a tandas de 24 al bajar (ver «Carga progresiva»). Antes era un índice de
  categorías + 8 destacados y no listaba productos.
- **`/tienda/<cat>/` sigue existiendo** y es la MISMA pantalla con esa categoría ya
  elegida, con su `<title>`, descripción, canónica, banner y migas propios: los enlaces
  compartidos no se rompen. En una raíz ya no está «← Todas las categorías» (lo hace el
  chip «Todas»); en una subcategoría se conserva «← madre».
- **Controles, todos arriba y sin columna lateral**: (1) buscador por nombre, (2) chips
  «Todas · raíz 1 · raíz 2…», (3) orden **Destacados** (por defecto) · **Precio menor** ·
  **Precio mayor**. En escritorio en una fila; en ≤900px apilados. ⚠️ **Superado el
  2026-11-27** por «Catálogo v2» (abajo): el selector también filtra, los rótulos de
  precio cambiaron y el selector bajó a la fila del contador.
- **Se ELIMINARON** el filtro de color, el de precio máximo, la columna lateral, el botón
  «Filtros» y el mínimo de productos para mostrar los controles (`MINIMO_PARA_FILTRAR`).
  Si un comentario viejo habla de `?col&max&sort`, `Filtros.tsx` o `valeLaPenaFiltrar`,
  está superado.

**Cómo está hecho** (`components/catalogo/Catalogo.tsx` + `lib/catalogo.ts`):
- **Buscador**: minúsculas y sin tildes en los dos lados (`normalizar`), y exige TODAS
  las palabras en el NOMBRE, partidas igual que el buscador de la portada (`palabrasDe`,
  sin relleno: «soporte de celular» no exige el «de»). Se aplica mientras se escribe.
- **Chips = ENLACES** (`<a href>` a `/tienda/` y `/tienda/<raíz>/`), no estado: Google y
  el visitante sin JS los siguen. El activo lleva `aria-current="page"` solo si el chip
  lleva a ESTA misma página (el general o la raíz); en una
  subcategoría (donde el activo es el de su madre) lleva `"true"`, porque apunta a otra URL.
  Los dos se pintan igual. En `/tienda/sin-categoria/` no hay ninguno. En el cliente el `href`
  suma `?q`, `?orden` y `?solo` actuales (`hrefConBusqueda`).
- **Orden**: `destacados` = `destacadosDe` (portada) sin tope; los de precio, estables.
  ⚠️ **La página ESTÁTICA del build también sale en orden «Destacados»**
  (`vistaDeListado`, que usan el build y el refresco en vivo): si saliera en el orden de
  la API, el mismo rótulo diría una cosa sin buscar y otra al escribir. Consecuencia: en
  todo listado los productos con insignia van primero.
- **URL `?q&orden&solo`**: lo por defecto no se escribe (`q` vacía, `destacados`); un
  `orden` desconocido y los parámetros viejos se ignoran. La `p` del paginado viejo se
  BORRA al sincronizar (`sincronizarUrl`), para que un enlace viejo no la arrastre. Las reglas de siempre siguen:
  no sincronizar antes de restaurar (`listo`), sincronizar también sin resultados, y
  `replaceState(window.history.state, …)`.

**Sin búsqueda y con el orden por defecto** se muestran las tarjetas completas del listado
(las primeras 24 vienen en el HTML del build, para SEO). **Con búsqueda u otro orden** la
isla trabaja sobre el **índice liviano** de TODO el listado actual (`EntradaIndice`) y
pinta `TarjetaIndice`. Las dos de a tandas: ver «Carga progresiva».

**Estado vacío** (lo puede dejar el refresco en vivo): listado sin productos (el general en
0 o una categoría que se vació) → «Todavía no hay productos publicados.» / «Por ahora no hay
productos en esta categoría.». La isla se monta también con el general vacío: si el
refresco trae productos, aparecen sin reconstruir.

### Carga progresiva: se quitó el paginado (2026-11-30)

**El bug:** `/tienda/pagina/2/` daba **404** en producción con 26 productos en la API. Las
páginas `/pagina/<n>/` las generaba el BUILD, y el del 26/11 vio 24 o menos: no hubo página
2. El refresco en vivo, en cambio, contaba 26 y dibujaba el botón «2» hacia una página que
no existía. Es la misma clase de problema que las fichas nuevas («El enlace de un producto
que todavía no tiene página»), y volvía con cada producto que cruzara un múltiplo de 24.

**Decisión del dueño: scroll infinito PURO**, sin botón «Ver más» (se le ofreció
automático + botón como recomendado; eligió sin botón sabiendo que con muchos productos el
pie cuesta alcanzarlo). Cómo está hecho (`catalogo/useCargaProgresiva.ts`):
- Se pintan `POR_TANDA` (24) y un **centinela** vacío al final de la grilla; cuando entra en
  la zona observada llega la tanda siguiente. **No hay peticiones por tanda**: el refresco
  en vivo ya trae el catálogo completo.
- ⚠️ **La zona observada incluye TODO lo de arriba** (`rootMargin` con 100000 px arriba,
  800 abajo). Un salto (tecla Fin, deslizar rápido) lleva al centinela de «abajo, lejos» a
  «arriba, fuera» sin cruzar la pantalla, y el observador no avisa: medido en el navegador,
  la grilla se quedaba en 24 de 26 con el visitante en el pie.
- ⚠️ **El efecto se rearma con cada tanda**: un observador solo avisa cuando la
  intersección CAMBIA; si tras 24 tarjetas el centinela sigue a la vista, no volvería a
  avisar.
- ⚠️ **«No hay `IntersectionObserver`» se decide en un EFECTO, nunca en el render.** En el
  build (node) tampoco existe: la primera versión lo leía en el render, horneaba el listado
  entero y el navegador hidrataba con 24 → **error #418 de React** en cada carga. Lo fija un
  test sobre `renderToStaticMarkup` en `Catalogo.spec.tsx`.
- Sin búsqueda se recorre el ÍNDICE y cada entrada usa su producto completo si llegó; si la
  API está caída (solo hay lo horneado), lo que pasa de 24 sale con `TarjetaIndice` en vez
  de quedar inalcanzable. Verificado: desde `localhost` la API de producción rechaza por
  CORS, y aun así se ven los 26.
- Buscar, ordenar o filtrar vuelve a la primera tanda (`reiniciar`).
- **Se borraron** las tres rutas `pagina/[page].astro`, `Paginacion.tsx`, `rutasDelGeneral`,
  `rutaDePagina`, `paginaDe`, `ventanaDePaginas`, `conPagina`, `paginaDesdeUrl`,
  `totalDePaginas`, el campo `paginas` de los listados y `SLUG_PAGINA`. `POR_PAGINA` pasó a
  llamarse `POR_TANDA`.
- **Límite conocido:** volver ATRÁS desde una ficha con la grilla en la tanda 3 remonta la
  isla en la primera: la posición de scroll no se recupera del todo. Con el catálogo de hoy
  (26) no se nota.
- Mutaciones medidas en rojo: el observador sin sumar tanda (3 tests) y buscar sin
  `reiniciar` (1).

⚠️ Ese índice viaja entero a la isla —y el del general lleva TODOS los
productos—, así que cada campo se multiplica: lleva lo mínimo (nombre, precio, foto,
tramos, `badge`, `nuevo`, `compareAt`, `desde` y, desde el 2026-11-27, `custom`) y **tiene prohibido** `desc`,
`description`, `specs`, `optionGroups`, `images`, `summary` y (desde el 2026-11-26, con el
filtro de color, su único lector) `colors` — su test exige las claves exactas. `badge`,
`nuevo` y `compareAt` están para que ordenar no le quite a la tarjeta su insignia ni su
tachado; `badge` además ordena «Destacados».

Tests: `lib/catalogo.spec.ts` (función pura), `lib/paginacion.spec.ts` (listado general,
rutas) y `components/catalogo/Catalogo.spec.tsx` (pantalla,
incluido el refresco en vivo con la API respondiendo: chips rederivados, general con todo,
categoría vaciada). Mutaciones medidas en rojo el 2026-11-26: búsqueda sin normalizar
tildes (4 tests), `replaceState` con `null` (2: el guardián y el de pantalla), quitar el
`onChange` del campo (4 de pantalla), la página estática fuera de orden «Destacados» (3),
no rederivar los chips en vivo (1) y `aria-current` siempre `"page"` (3).

⚠️ **Las DOS tarjetas tienen que dibujar lo mismo, y es fácil que no lo hagan.**
`TarjetaProducto` (listado sin búsqueda) y `TarjetaIndice` (búsqueda u orden) son dos
componentes con el mismo aspecto, así que una insignia agregada a una no aparece en la otra
y **nadie se entera**: el visitante solo ve la segunda después de buscar u ordenar. Pasó el 2026-11-08
con «Nuevo» — `TarjetaIndice` leía `e.nuevo` y el índice no lo llevaba, así que valía
`undefined`. **Todo test de insignia cubre las dos** (`insignias.spec.tsx`), porque cubrir
una sola fue exactamente lo que dejó pasar esto.

### Catálogo v3: una sola barra (2026-12-22)

Elegida por el dueño entre dos simulaciones. Reemplaza la distribución de ESCRITORIO de la v2
(abajo); el teléfono queda igual.
- **>900px**: `.shop-toolbar` es un grid. Arriba, buscador (hasta 460 px), contador y selector;
  debajo, los chips a todo el ancho. Al lado del buscador no entraban y el último caía solo.
- El rótulo «Elige tu categoría» en escritorio **no se ve pero sigue en el DOM**: es el nombre
  accesible de la fila. No borrarlo. En ≤900px se ve, como lo pidió el dueño.
- **El orden del DOM es buscador → selector → chips**, el que se lee en escritorio. En ≤900px
  `.shop-resumen { order: 1 }` baja el contador y el selector, así que ahí el Tab pasa por el
  selector antes que por los chips.
- `.shop-head` tiene menos aire arriba y abajo en pantallas anchas (lo comparten las categorías y la colección).

**Medido** (documento, CSS px, 8 chips): el primer producto pasa de **616 a ~500 a 1483×900**, con
los chips en una fila; a 1024 son dos filas (primer producto a 525). En 375 no cambia nada.

### Catálogo v2: «Elige tu categoría», filtros en el selector, insignia y móvil compacto (2026-11-27)

Segunda vuelta, pedida por el dueño después de ver el catálogo en su celular. **Decisiones
del dueño (no reabrir):**
- Encima de los chips, el rótulo **«Elige tu categoría»** (`.shop-rotulo`, el estilo de
  `.pdp-opt-group h4`). Es el nombre accesible de la fila (`aria-labelledby`).
- **UN solo selector** «Ordenar y filtrar» con **dos grupos** (`SelectGroup` +
  `SelectLabel`): **Ordenar** — «Destacados» · «Precio: de menor a mayor» · «Precio: de
  mayor a menor» — y **Mostrar solo** — «Personalizables» · «Con precio al mayor». Una
  elección a la vez: un filtro muestra en orden «Destacados» y se combina con la categoría
  (la ruta) y la búsqueda.
- Insignia **«Precio al mayor»** en el cuerpo de LAS DOS tarjetas, junto a
  «Personalizable» (no sobre la foto).
- **Móvil compacto**: buscador; «Elige tu categoría» como título en UNA línea, ENCIMA, y
  debajo los chips en una fila que se desliza; contador y selector en la misma fila. ⚠️ El
  dueño vio el rótulo a la IZQUIERDA de los chips en dos renglones y lo rechazó: va encima,
  sin partirse (`white-space: nowrap`), a 6 px de los chips.

**Cómo está hecho:**
- **El estado es `{ q, vista }`** (`Vista = Orden | Solo`, `lib/catalogo.ts`), no `orden` +
  `solo`: con dos campos el tipo admitiría «precio ↑ Y personalizables», que el control no
  puede mostrar. `ordenDe(vista)` da el orden que aplica (un filtro → `destacados`).
- **URL**: los órdenes siguen en `?orden=` (los links viejos `?orden=precio-asc|desc`
  valen) y los filtros van en `?solo=personalizables|al-mayor`. **Si vienen los dos, gana
  `solo`**. Al escribir se borra el que no corresponde (venir de `?solo=` y elegir un orden
  no deja el filtro colgado, que al restaurar ganaría). Cada valor solo vale en SU
  parámetro (`?solo=precio-asc` se ignora).
- **«Al mayor» = `tienePrecioAlMayor` (`lib/precio.ts`, `priceTiers.length > 0`)**, el
  mismo criterio de la tabla de la ficha y una sola definición para el filtro y la
  insignia. No es un campo del índice: sale de `priceTiers`, que ya viajaba.
- **Las insignias de atributo son UN componente**, `catalogo/InsigniasAtributo.tsx`, que
  usan las dos tarjetas (no dos copias del JSX: ver «Las DOS tarjetas»).
- Con un filtro la isla trabaja sobre el índice y pinta `TarjetaIndice`, como con una
  búsqueda (`hayBusqueda` cuenta la vista). **Estado vacío propio** si el FILTRO deja la
  lista vacía: «No hay productos personalizables / con precio al mayor en esta categoría»
  («en el catálogo» en el general) + «Ver todos» (vuelve a Destacados, conserva `q`). Si el
  filtro sí tiene productos y lo que vacía es la búsqueda, sale el de siempre con «Limpiar
  búsqueda»: quitar el filtro no la arreglaría.
- **Chips y selector miden lo mismo**: `--alto-filtro` (40 con puntero fino, **44** con
  dedo o ≤560px, el bloque de áreas táctiles). ⚠️ El disparador va con utilidades en el
  JSX (`DISPARADOR`) y no con una clase de `global.css`: el `SelectTrigger` de shadcn trae
  `h-9`/`rounded-md`/`border` como utilidades y `@layer components` pierde contra ellas.
- **≤560px**: `.chip-row` sin wrap, `overflow-x: auto`, sin barra y `scroll-snap`
  `proximity` (el tratamiento de `.carrusel-pista`); `padding-block: 4px` + margen negativo
  para que el `overflow` no corte el anillo de foco, y sangrado a la derecha hasta el borde
  para que el chip cortado se vea. El rótulo va encima en todos los anchos; en ≤560px en una
  sola línea, a 6 px de los chips (el `gap` de `.shop-categorias`: el padding de 4 px de la
  fila y su margen negativo se cancelan).

**Medido el 2026-11-27** (Playwright + Chrome 158, `dist/` con las variables de
producción, `/tienda/`, CSS px desde el tope del documento): el primer producto empieza en
**622 → 598 a 390×844** (la barra de filtros + contador pasó de 216 a 192 px; con el rótulo
a la izquierda daba 574, pero el dueño lo quiso encima) y en
**514 → 555 a 1280×800** (escritorio baja 41: el rótulo encima de los chips y el selector
en la fila del contador). ⚠️ **Lo que queda arriba en el teléfono NO es la barra**: el
encabezado (kicker + `h1` + el `lead` de 4 renglones) mide 275 px y la cabecera del sitio
130. Si el dueño quiere el producto más arriba todavía, es ahí, y es una decisión suya.

Tests: `lib/catalogo.spec.ts` (filtros, URL `?solo=`, prioridad de `solo`, chips),
`lib/paginacion.spec.ts` (claves exactas del índice, ahora con `custom`),
`Catalogo.spec.tsx` («el selector ordena Y filtra», 11) e `insignias.spec.tsx` (las dos
insignias en LAS DOS tarjetas, 8). Mutaciones medidas en rojo: el filtro «al mayor»
ignorando los tramos (6), `TarjetaIndice` sin `InsigniasAtributo` (5), el índice sin
`custom` (6) y `orden` ganándole a `solo` en la URL (2).

## El precio de la ficha: total grande, unitario e insignia de ahorro (2026-11-26)

El precio aparece **UNA sola vez**. Arriba, grande, el **TOTAL** de lo que se está por
pedir (cantidad, recargos de opción y tramo ya aplicados); debajo, en chico, el unitario
(`$1.25 c/u`, más el equivalente en moneda local si hay tasa) y, solo si hay un tramo
aplicado que **de verdad descuenta**, una insignia `Badge` «**Ahorras 17 %**».

- ⚠️ **El renglón «N × precio = total» (`.pdp-total`) se QUITÓ el 2026-11-26.** Se había
  agregado el 2026-11-08, cuando el grande era el UNITARIO: sin él, subir la cantidad no
  cambiaba nada visible. Desde que el grande pasó a ser el total, el renglón repetía la
  misma cifra debajo del botón, y eso es lo que el dueño pidió sacar. **No devolverlo**:
  `Ficha.spec.tsx` falla si vuelve (medido por mutación).
- **El número de la insignia sale de `descuentoDeTramo`, la MISMA cuenta que la columna
  «−17%» de la tabla** (`puntosDeAhorro` en `Ficha.tsx`, usada por las dos). Un tramo por
  precio fijo igual al de lista no ahorra nada y **no** muestra «Ahorras 0 %». Reemplazó
  al viejo texto «· Precio por mayor aplicado».
- La insignia es **chica y de alto acotado** (`INSIGNIA_AHORRO` en `catalogo/insignias.ts`,
  `py-0` + `leading-[1.4]`, 18,1 px medidos): el esqueleto de carga imita el alto de
  `.pdp-unit` y la insignia no puede estirarlo. Medido en el navegador a 390 y a 1280:
  `.pdp-unit` = **21,7 px con y sin insignia**.
- **La fila del tramo aplicado de `.pdp-tiers` se resalta** (`on` + `aria-current="true"`):
  así se ve de dónde sale el «Ahorras».
- **`totalRenglon(unit, qty)`** (en `precio.ts`) sigue viva: calcula el total grande y el
  pie del carrito con el mismo redondeo por renglón. Con dos cuentas distintas, lo que el
  cliente vio antes de agregar no coincidía con lo que ve en el cajón.
- Lo cubre **`Ficha.spec.tsx`** (pantalla), no la función pura: borrar el total del JSX
  deja a `totalRenglon` perfectamente verde.

**La ficha ya NO muestra especificaciones** (2026-11-26, decisión del dueño). `p.specs`
sigue llegando de la API y sigue en el tipo y en `adapt`: solo no se pinta. Si se quiere
devolver, el dato está.

**En móvil la ficha va toda a la IZQUIERDA** (2026-12-26; del 26/11 al 26/12 lo pedido iba
centrado y la descripción no, y se veía desparejo). El esqueleto igual (`esqueleto-mide.spec`).

**Barra de compra (≤900 px)**: precio y «Agregar al pedido» fijos abajo mientras el botón de
la ficha no está a la vista. Es el MISMO botón (`botonDeAgregar`), no una copia.

**El botón de WhatsApp busca un hueco** (`lib/hueco-libre.ts` + `BotonWhatsapp.astro`): con la
página quieta sube de a 16 px (hasta 240) hasta no tapar textos ni botones; si no hay lugar se
esconde hasta el próximo movimiento. Una foto sí se puede tapar.
**En la ficha del teléfono (≤900 px) se aparta mientras la página se mueve** (2026-12-27,
`lib/boton-whatsapp.ts`): `data-moviendo` lo marca y el CSS lo esconde; vuelve al detenerse, ya
colocado. ⚠️ La regla cuelga de `.pdp-buy` y NO de `.pdp-barra`: la barra no existe mientras el
botón de la ficha está a la vista, y ahí es donde tapaba la descripción.

## Avisos flotantes: sonner, y sus DOS trampas (2026-11-09)

Al agregar al pedido sale un **aviso flotante** (`toast.success` de **sonner**) con
«Agregado a tu pedido», la pieza y la cantidad, y un botón «Ver pedido». Reemplazó al
cartel fijo «Ya está en tu pedido» que vivía debajo del botón (`​.pdp-agregado`, borrado).

- **sonner es la ÚNICA librería de avisos del repo.** No sumar otra: dos sistemas de
  toasts conviviendo es el problema, no la solución.
- El aviso **no abre el cajón solo**: quien arma un pedido de varias piezas tendría que
  cerrarlo en cada una. El botón «Ver pedido» dispara **`abrirCarrito()`**
  (`lib/carrito.ts`), que emite el evento global **`cart:open`** que `Carrito` escucha.
  No usa `[data-bl="cart-open"]` porque el aviso vive en un **portal**, fuera del árbol
  de la ficha.

**Trampa 1 — el aviso que no se ve.** `toast()` empuja a un store global que SOLO se
pinta si hay un **`<Toaster />` montado**. La isla es `components/ui/Avisos.tsx` y va en
**`Base.astro`**. Si desaparece de ahí, cada aviso del sitio se vuelve un **no-op
silencioso**: sin error en consola, sin fallar el build, con los tipos compilando. Lo
cuida **`components/ui/avisos.spec.ts`**, que lee la FUENTE del layout (un `.astro` no se
puede renderizar desde vitest). Por lo mismo, `Ficha.spec.tsx` monta su propio
`<Toaster />` y busca el **texto en pantalla**: un test con `vi.mock('sonner')` quedaría
verde justo con el defecto puesto.

**Trampa 2 — el CSS de marca que pierde en silencio.** sonner **inyecta sus estilos en
tiempo de ejecución**, sin `@layer`, así que:
1. Un bloque dentro de `@layer components` **pierde siempre**, por mucha especificidad
   que tenga (lo que no está en capa le gana a cualquier capa). Por eso los estilos del
   aviso viven **al final de `global.css` y FUERA de capa**, como la «Guardia de
   movimiento».
2. Una **clase y un atributo pesan lo mismo**: `[data-sonner-toaster].bl-toaster` empata
   con `[data-sonner-toaster][data-sonner-theme="dark"]` y **pierde por orden**. Hay que
   sumar un selector más (`[data-sonner-theme]`).
Lo que se pisa son sus **variables** (`--normal-bg`, `--normal-text`, `--normal-border`…),
no sus clases: así una versión nueva de sonner no rompe el color. Medido el 2026-11-09
con cada paso mal: el aviso salía **negro con el botón blanco**, con el CSS cargado,
escrito y sin un solo error.

## Personalización (productos `custom`)
Nota opcional + foto opcional. La foto **solo** si la API reporta `storageReady` (R2
configurado): se sube en dos pasos (`subir-foto.ts` → `/uploads/custom-url` → PUT firmado)
y viaja solo la **clave**. Sin R2, el cargador no aparece y el pedido entra con la nota.

## Hero de la portada y Flash Sale

⚠️ **El carrusel VOLVIÓ el 2026-11-08**, por pedido del dueño y con el reparo sobre la
mesa (se había quitado porque era una isla de React y el mensaje no se leía sin JS). Vive
en `components/inicio/HeroEnVivo.tsx`, que reemplazó a `Hero.astro` y a
`CarruselHero.astro`. Si en un comentario viejo dice que el carrusel no existe, está
desactualizado.

**La mitigación del riesgo, que es obligatoria:** todas las diapositivas se generan
también en el BUILD —las islas de Astro se renderizan ahí— así que el `h1` y el mensaje
siguen en el HTML. El JS solo elige cuál está activa. Medido: **un solo `<h1>`** en la
portada, con o sin banners.

⚠️ **Se conserva la FORMA del DOM**: `section.hero > .container.hero-art-grid > div` + la
imagen hermana. Las reglas de la animación de entrada se enganchan con hijo directo sobre
esa estructura; envolver los textos en un div más **la apaga sin que nada falle**.

⚠️ **Solo la primera diapositiva lleva `<h1>`**; las demás usan `<p class="h1">`, que se
ve igual. Un solo banner **no** es carrusel: ni puntos ni rotación. Con
`prefers-reduced-motion` no rota sola, pero los puntos siguen andando.

### Los TRES tipos de banner (2026-11-08)

`StoreBanner.kind` dice **dónde** se muestra; `linkType` dice **adónde lleva**. Son cosas
distintas y conviven.

| `kind` | Dónde se ve | Sin ninguno cargado |
|---|---|---|
| `HERO` | El carrusel de la portada | El arte de marca (`banano-hola.png`) |
| `TEXTO` | La franja de arriba, en todas las páginas | El texto escrito a mano en `Header.astro` |
| `CATEGORIA` | `/tienda/<cat>/` y las fichas de sus productos | No se dibuja nada |

Un `TEXTO` no lleva imagen y un `CATEGORIA` exige su categoría: lo fija el contrato Zod,
que además **prohíbe** lo ajeno a cada tipo. Un `CATEGORIA` cuya categoría se borró **no
se devuelve** por la API: no hay página donde mostrarlo.

### El HERO lleva DOS imágenes (2026-11-11)

Un `HERO` tiene **fondo** (`backgroundUrl`: la foto grande detrás del texto, a todo el
ancho) y **arte** (`imageUrl`: lo que reemplaza al banano, en la columna de al lado).
**Las dos son opcionales por separado y hace falta al menos una** — lo exige el contrato.

⚠️ **El filtro es el que decide si un banner se ve, y era la pieza que faltaba.**
`bannersDeHero` pedía `imageUrl`, así que un banner **con solo fondo** se guardaba bien en
el panel, la API lo publicaba, y la portada **no lo mostraba nunca, sin un solo error**.
Hoy acepta `imageUrl || backgroundUrl`; 3 tests fijan las tres combinaciones. Si alguna
vez se agrega una tercera imagen al hero, **este filtro es el tercer lugar que hay que
tocar** (contrato → proyección pública → filtro).

⚠️ **El velo sobre el fondo (`.hero-fondo::after`) NO es decoración: es lo que hace que el
título se lea.** El texto va en blanco y, encima de una foto cualquiera, la mitad de las
veces no se distingue. Son dos degradados (horizontal en escritorio, **vertical en el
teléfono**, porque ahí el texto ocupa todo el ancho). Verificado en el navegador con una
foto **clara a propósito** —el caso difícil para texto blanco— a 1280×900. Si se saca, el
hero pasa a ser legible por suerte.

- La capa del fondo va **FUERA del `.container`** (su razón de ser es el ancho completo) y
  se dibuja **solo la del slide activo**: con todas montadas, el navegador baja varias
  fotos de 1920 px para mostrar una.
- Sin arte, el slide lleva `hero-slide--sin-arte` y el texto toma la fila entera, acotado
  a `56ch`: una línea de 1.200 px no se lee.
- ⚠️ **El fondo NO va en `fotos-reservan-espacio.spec.ts`**, y está dicho en el propio
  test: está posicionado absoluto cubriendo al hero, así que no empuja nada al cargar —
  reservarle alto sería reservarlo dos veces.

⚠️ Los tres **ya no necesitan un despliegue**: se refrescan en el navegador como el resto
del catálogo.
- Si los banners fallan, el build **NO** se cae (`fetchBanners().catch(() => [])`): un
  banner es decoración. El catálogo, en cambio, sí es obligatorio.
- El arte de un banner es remoto y sus medidas no se conocen en el build, así que no puede
  llevar `width`/`height`: la reserva de espacio la hace `.hero-art--banner` con
  `aspect-ratio` + `object-fit`. Sin eso el hero salta cuando la imagen carga.
  - ⚠️ **Era `1 / 1` + `contain` y pasó a `16 / 9` + `cover` el 2026-11-11.** El panel
    dice «Se recomienda horizontal (16:9)» y **previsualiza el arte recortado a 16:9**
    (`StoreBanners.tsx`), pero el hero reservaba un CUADRADO: una imagen horizontal
    quedaba centrada con espacio vacío arriba y abajo, ~320×180 dentro de 320×320. O sea
    que lo aprobado en la vista previa no era lo publicado. Es el mismo criterio que ya
    estaba escrito para el banner de CATEGORÍA, donde los dos lados sí coincidían.
  - ⚠️ **Nada comprueba que las dos proporciones sigan iguales**, porque viven en repos
    distintos (el recorte en `calc3d-web`, el dibujo acá). Si alguna vez se cambia una,
    hay que cambiar la otra a mano.
  - ⚠️ **En móvil el banner NO se achica como el banano**: el banano es decoración y a
    150 px se entiende; un banner lleva un mensaje y a 150 px no se lee. Va a 240 de
    ancho, que en 16/9 son 135 de alto — menos que el cuadrado del banano, así que el
    hero no crece.
- ⚠️ **El banner de CATEGORÍA reserva `16 / 9`** (`.banner-cat img`, + `object-fit: cover`),
  y el número lo eligió el dueño **por coherencia con la vista previa del panel**: el arte
  se sube viéndolo en ese recorte, así que cualquier otra proporción acá recorta distinto de
  lo que el dueño aprobó. No es un valor «de diseño» que se pueda afinar a ojo.
  - Medido a 390 px con una imagen que nunca carga: **210,9 px** de alto reservado
    (proporción 1,778). Con `aspect-ratio: auto` vuelve a **0 px** y el listado salta
    entero cuando llega el arte.
  - Lo exige **`src/fotos-reservan-espacio.spec.ts`**, y exige el **valor**, no solo que la
    declaración exista: un guardián que acepte `auto` no protege nada, porque `auto` es
    exactamente el defecto.
- **Flash Sale**: isla que consume `/public/store/sale`; `{ sale: null }` → oculta. Contador
  regresivo; el precio cobrado NO cambia (solo tacha + badge `-XX%`).

### La portada desde el 2026-12-26

**La nieve de diciembre va SOLO detrás de la mascota** (`inicio/Nieve.tsx`, dentro de
`.hero-escena`): antes cruzaba el texto y el dueño la quitó. Se prende y se apaga sola con el
mes, en hora de Caracas (`lib/temporada.ts`), y con «reducir movimiento» queda quieta. Con
copos de 3 a 7 px parecía polvo: van de 6 a 14.
Sin banners, el hero (`.hero-marca`) lleva la mascota apoyada abajo y dos o tres piezas.

- **Esas piezas las elige el dueño sin código:** son los productos de la colección del panel
  con enlace `portada`, en su orden. Sin ella, uno por categoría y ninguno de la de temporada
  (`productosDePortada`). ⚠️ Se busca en `/colecciones` y no en `/coleccion/portada`: sin esa
  colección, la segunda daría un 404 en la consola en cada visita. La colección tiene además
  su página pública, como todas.
- **Destacados = `variadosDe`**, aparte de `destacadosDe` porque esa es también el orden del
  catálogo: sin la categoría de la colección de arriba y dos por categoría como máximo.
- **Los dos fondos se alternan contando las secciones que EXISTEN** (`:nth-child(… of …)` +
  `:has(> section)`), no con una clase por sección: Flash Sale y Trabajos van y vienen.
- **Categorías:** 6 como máximo y «Ver las N categorías». Con 10 o con 100 mide lo mismo.

### La lupa del encabezado (2026-12-26)

`catalogo/Lupa.tsx` abre el MISMO `Buscador` de la portada en un panel arriba de todo (no hay
otro buscador: un cambio en `lib/indice-busqueda.ts` vale para los dos). Usa `usePanelAbierto`,
el mismo control del carrito, que enfoca lo primero del panel: por eso el campo va antes que
la X. Sin resultados, `Buscador` ofrece pedir la pieza por WhatsApp con lo que se escribió.

### Nada se esconde para animarse (2026-12-26)

`@keyframes entrada` solo DESPLAZA. Arrancaba en `opacity: 0` con hasta 450 ms de retardo y, al
bajar rápido por el catálogo, cada tanda nueva era media pantalla vacía. Se animan las primeras
8 tarjetas; las que llegan al bajar aparecen quietas, y la tanda se pide 2400 px antes.

## Marca (fuente de verdad del CSS en `src/styles`)
Navy + amarillo, Poppins, oscuro siempre (`<html class="dark">`). Paleta en
`src/lib/tokens.css` (`--ink-900 #000814`, `--ink-700 #001D3D`, `--ink-600 #003566`,
`--yellow #FFC300`, `--yellow-2 #FFD60A`). Logo/isotipo/mascotas en `src/assets/brand/`.
**No** inventar contadores, reseñas ni portafolio: solo lo verdadero.

### Poppins va AUTOHOSPEDADA, con overrides de métrica (2026-11-09)

Hasta el 09/11 Poppins venía de **Google Fonts por `<link>`**: 5 peticiones a otro dominio
en una carga de portada (1 de CSS + 4 woff2) justo en el camino crítico, y el `h1` de la
portada **crecía 37,1 px de alto (33 %)** cuando por fin llegaba, empujando todo lo de
abajo. Ahora va en el bundle (`@fontsource/poppins`, las 6 caras `latin` por `@import` al
principio de `global.css`) y **no se le pide nada a Google**.

Lo que sostiene que no salte, y que es lo fácil de romper:

- **Dos `@font-face` de respaldo con overrides de métrica**, calibrados contra **Arial**
  (`local('Arial'), local('Helvetica'), local('Liberation Sans')`). Uno por rango de peso,
  con `size-adjust` **104 %** y **123 %**.
- ⚠️ **Los `ascent-override`/`descent-override` van DIVIDIDOS por su `size-adjust`**, porque
  `size-adjust` escala también las métricas sobreescritas. Los comentarios del CSS llevan la
  cuenta al lado de cada número (`1050/1000 / 1.04`). Sin dividir, el ajuste **agrega** el
  salto que vino a quitar.
- **Arial, no `system-ui`**: un `size-adjust` solo tiene sentido contra UN juego de anchos
  concreto. En Windows y macOS `local('Arial')` resuelve y el ajuste aplica; **en Android cae
  a Roboto**, que es más angosta, y la corrección es parcial. Lo que hace aceptable el
  riesgo: **toda rama que falle cae a `system-ui` sin ajustar = el comportamiento de antes**,
  nunca peor.
- `@fontsource` trae **`font-display: swap`** en cada cara. No se cambia a `block`.
- Los `size-adjust` se eligieron contra los títulos que el sitio tiene HOY.
- Lo vigila **`src/fuentes.spec.ts`**.

⚠️ **LA PRECARGA CUESTA 20 ms EN MÓVIL Y 76 ms EN ESCRITORIO, Y ESTÁ PUESTA A PROPÓSITO.**
No es un descuido ni una optimización a medias: es **decisión del dueño**, tomada con dos
capturas y los dos números delante. Lo que compra es cerrar la ventana de **~540 ms** en que
el titular principal de la portada se ve en la familia de respaldo — **no se mueve de
lugar** (148,3 × 335 px y el mismo quiebre en 4 líneas, con y sin Poppins: los overrides
funcionan), pero se ve **fino en vez de negro**. Solo afecta la primera visita.

- **El `<link rel="preload">` vive en `Base.astro`** y su URL sale de
  `import … '@fontsource/poppins/files/poppins-latin-900-normal.woff2?url'`. ⚠️ **Esa ruta
  no se escribe a mano**: tiene que ser el **mismo** archivo que resuelve el `@font-face`, o
  son dos URLs y el mismo woff2 se baja **dos veces** — más tráfico que antes de
  autohospedar.
- `src/fuentes.spec.ts` **permite esta precarga y prohíbe una segunda** por otro camino.
- **El peso 900 no es arbitrario:** el CSS *declara* 6 pesos pero la portada *descarga* 4
  (400, 600, 700, 900); 500 y 800 quedan `unloaded`. Precargar uno de los dos que no se usan
  habría sido tráfico puro.
- ⚠️ **No reabrir el tema con una medición nueva sin leer antes la sección de medición de
  este archivo.** Este número se midió mal una vez (dio −150/−220 ms, o sea «la precarga
  mejora todo») y el error era del arnés, no de la página.

**El resultado, medido el 10/11 comparando el estado previo al plan contra hoy:**

| | Antes (Google Fonts) | Después |
|---|---|---|
| Reflujo del `h1` de la portada (390×844) | **+37,1 px (33 %)** | **0 px** |
| CLS de la portada móvil | 0,0342 | **0,0167 (−51 %)** |
| Peticiones a Google por carga | 5 | **0** |
| Ventana con la fuente de respaldo en pantalla | 514 ms | **0 ms** |
| LCP de la portada (móvil / escritorio) | 788 / 780 ms | 788 / **804** ms |

O sea: el LCP de la portada queda **igual en móvil y +24 ms en escritorio** (dentro de la
tolerancia de 50 ms del plan), y a cambio desaparece el salto de 37 px y la mitad del CLS.
Los 76 ms de la precarga son reales, pero son el costo **contra autohospedada-sin-precarga**,
que no es el estado del que se viene: autohospedar devuelve casi todo lo que la precarga
cuesta.

## Seguridad
- Todo lo interpolado se **escapa** (`escape.ts`; el JSON-LD escapa `<` para que un
  `</script>` del dueño no rompa la etiqueta).
- La API pública **nunca** devuelve costos ni el origen de costeo (fijado con tests en
  `calc3d-api`).
- Cabeceras de seguridad: `public/_headers` (Cloudflare Pages) y `nginx.conf` (contenedor).
  Desde la auditoría del 2026-11-05 incluye **HSTS**, agregado antes de comprar el dominio
  (solo actúa sobre HTTPS, y ponerlo después deja sin él a la primera gente que entre).
  ⚠️ **Sigue sin CSP a propósito**: tiene que listar R2 en `img-src` y la API en
  `connect-src`, y mal puesto no avisa — deja las fotos en blanco. Y el bloque de caché
  de `/_astro/*` que está debajo **no es decorativo**: al editar ese archivo, conservarlo.

## El texto habla de TÚ, no de vos (2026-11-09)

El sitio nació con voseo argentino y el negocio es venezolano: el cliente leía a alguien
de otro país. Se tradujeron los 36 textos de cara al usuario (portada, ficha, catálogo,
carrito, FAQ, 404, impresión 3D) a «tú», y «acá» pasó a «aquí».

Lo que lo sostiene es **`src/idioma.spec.ts`**, que lee el código fuente y falla si
vuelve a aparecer una forma de voseo en texto visible. Tres cosas que no hay que deshacer:

- ⚠️ **Mira el FUENTE, no una pantalla renderizada.** Lo que hay que atajar es el texto
  recién escrito, antes de que lo vea un cliente.
- ⚠️ **La lista de formas es A MANO.** Un patrón general («cualquier palabra terminada
  en -ás») se come «además», «después», «atrás» y «quizás»; un guardián que grita por
  todo termina desactivado.
- ⚠️ **`` NO funciona junto a una vocal acentuada en JavaScript**, y esto mordió DOS
  veces. Un `/acá/` no encuentra «desde acá»: después de la «á» no hay frontera de
  palabra. La primera versión del test pasó en VERDE con «desde acá» escrito en la
  portada. Se arregló en `LUGAR`… y se dejó el `` en la lista de voseo, así que
  **ninguna forma terminada en vocal acentuada se detectaba**: «mirá», «probá»,
  «mandá», «elegí». Las que terminan en «s» sí, y eso hizo parecer que el guardián
  andaba. «Mirá por categoría» siguió publicado en la portada hasta que se corrigió, el
  mismo día. Las dos listas usan miradas laterales (`(?<![a-záéíóúñ…])`).
- Los comentarios del código se saltan (de línea Y de bloque): están en el español de
  quien los escribió y no los lee ningún cliente. Validado con dos mutaciones el
  2026-11-09: voseo en texto visible → rojo; el mismo voseo en un comentario → verde.

⚠️ **Los textos que vienen de la API son DATOS** (las descripciones que escribe el
dueño): no se traducen desde acá ni los mira el guardián.

## La portada, después del 2026-11-09

Cinco cambios que pidió el dueño porque «se veía vacía». Lo que no hay que deshacer:

- ⚠️ **El hero YA NO entra con animación.** Arrancaba en `opacity: 0` y se encendía
  escalonado hasta los 180 ms: lo primero que veía el visitante era un hueco en blanco,
  justo arriba. El contenido ya está horneado, no hay nada que esperar. Las demás
  entradas siguen, que están más abajo. El selector viejo quedó anotado en el CSS por si
  alguna vez se quiere devolver.
- **La franja principal es la COLECCIÓN del panel** (2026-11-13): `ColeccionEnVivo` pinta la colección horneada y al montar lee `GET /public/store/coleccion`; va **bajo el hero** y se hornea en el build (`cargarTienda().coleccion`; si su API falla el build sigue). Sin colección vigente `franjaDePortada` da `null` y **no se dibuja nada** (NO cae a Destacados: «Destacados» es otra franja propia, más abajo). La franja hardcodeada «Colección Navidad 2026» se **quitó**: la colección del panel la reemplaza. Cada colección tiene página `/coleccion/<slug>/` (`PaginaColeccion`; 404 de la API si está oculta o fuera de ventana; una creada tras el build la rescata la 404 vía `RescatarColeccion`).
- **Destacados son 8** (`TOPE_DESTACADOS`), en 4 columnas y **2 en celular**:
  `.shop-grid--destacados` no baja a una columna, porque 8 productos en una columna son
  ocho pantallas de scroll y la portada se sigue sintiendo vacía.
- **Las tarjetas de categoría llevan foto**, y sale del CATÁLOGO (`portadaDe`, en
  `paginacion.ts`): `StoreCategory` no tiene campo de imagen en la base y no se va a
  agregar — sería una migración más y una subida por categoría. Si ninguna pieza de la
  categoría tiene foto, la tarjeta va sin imagen y NO con la de otra categoría.

## La moneda que se muestra: BCV, no USD (2026-11-09)

El precio publicado está en **dólares BCV**, que no es el dólar del costeo (ese es USDT;
ver el CLAUDE.md de la API). La etiqueta decía «USD» en todas partes.

⚠️ **Se cambió en la ficha y el carrito, y las TARJETAS se quedaron en USD**: el catálogo
y la ficha del mismo producto nombraban monedas distintas para el mismo número. Por eso
existe `components/catalogo/moneda.spec.tsx`, que falla si un lugar nuevo vuelve a
escribir «USD» en texto visible.

⚠️ La excepción es `product:price:currency` de los datos estructurados, que pide un
**código ISO** y no existe uno para «dólar BCV». Ahí queda `USD` a propósito: inventar
un código rompería los resultados enriquecidos de Google.

## Despliegue (Cloudflare Pages) — dominio `bananolab-3d.com`

El dominio se compró el 2026-11-07 (sin `www`, decisión del dueño). El panel se
quedó en `calc3d-web.pages.dev`; este repo es el que lleva dominio propio.

| Configuración de compilación | Valor |
|---|---|
| Valor preestablecido del marco | Ninguno |
| Comando de compilación | `pnpm install --frozen-lockfile && pnpm build` |
| Directorio de salida | `dist` |
| Directorio raíz | vacío |
| Rama de producción | `main` |

| Variable (tipo **Texto**, no Secreto) | Valor |
|---|---|
| `PUBLIC_API_URL` | `https://calc3d-api-production.up.railway.app/api` |
| `PUBLIC_SITE_URL` | `https://bananolab-3d.com` |
| `NODE_VERSION` | `22.18.0` (Astro 7 pide >=22.12; pnpm 11 pide >=22.13) |
| `PNPM_VERSION` | `11.6.0` |

- ⚠️ **`PUBLIC_`, NO `VITE_`.** Astro solo expone al navegador lo que empieza con
  `PUBLIC_`. Con `VITE_` el build sale **verde** y la tienda publicada le habla a
  `http://localhost:3001/api` (hay respaldo en `api.ts`): fichas vacías, sin un solo
  error. El `.env.example` documentó los nombres equivocados hasta el 2026-11-07; ahora
  lo vigila **`src/env.spec.ts`**, que falla si el archivo y el código divergen.
- ⚠️ **`PUBLIC_API_URL` TIENE que terminar en `/api`** (`setGlobalPrefix('api')`), o todo
  da 404 — y el síntoma parece CORS.
- ⚠️ **Cloudflare ahora empuja a crear un WORKER, no un Pages.** Al "Crear", hay que
  entrar explícitamente a la pestaña **Pages → Conectar a Git**. Un Worker se reconoce
  porque su configuración muestra «Implementar comando: `npx wrangler deploy`» y **no
  tiene campo "Directorio de salida"**; falla porque espera un `wrangler.jsonc` en el
  repo, que este proyecto no tiene. Pasó el 2026-11-07: el primer intento se creó como
  Worker y se borró.
- ⚠️ **UN PROYECTO DESCONECTADO DE GIT NO DESPLIEGA, Y NO AVISA POR NINGUNA PARTE.**
  Pasó el 2026-11-07: Pages mostró el cartel *«Este proyecto está desconectado de tu
  cuenta de Git»* y el push a `main` **nunca disparó un build**. No hay despliegue en
  rojo que mirar — no hay despliegue — y «Implementaciones automáticas habilitadas»
  sigue diciendo que sí. Del lado de acá todo sale bien: el push entra, el hook de
  pre-push pasa en verde, y el sitio sigue sirviendo el build viejo con 200 en todas
  sus rutas. El síntoma es que **las rutas NUEVAS dan 404** mientras las viejas andan.
  - **Cómo distinguirlo de un build roto, sin entrar al panel**: si las rutas nuevas
    dan 404 **y** el build exacto de producción (`PUBLIC_API_URL` + `PUBLIC_SITE_URL`,
    Node 22.18) sale verde en local, el código está descartado. Y si además
    `cf-cache-status` dice `DYNAMIC` y el `.pages.dev` del proyecto da el mismo 404,
    tampoco es caché: es que el build no corrió.
  - **Reconectar NO reconstruye el push que se perdió**: el último despliegue sigue
    siendo el commit viejo. Después de reconectar hay que disparar el build a mano
    («Volver a intentar» / «Crear implementación»), o el siguiente push.
  - **Vale para los tres proyectos de Pages** (`calc3d-landing`, `calc3d-web`): el
    cartel es por proyecto, así que uno puede estar desconectado y el otro no.
- ⚠️ El build prerenderiza pegándole a la API → **la API tiene que estar arriba en el
  build**; si cae, el build falla fuerte (no publica un catálogo vacío).
- **Del lado de la API (Railway), `STORE_ORIGIN`** tiene que incluir
  `https://bananolab-3d.com` o la tienda muere en CORS.
- **Del lado de R2, la política CORS del bucket** tiene que incluir ese mismo origen: la
  tienda sube la foto que el cliente adjunta y ese `PUT` va del navegador **directo al
  bucket** (ver `calc3d-api/CLAUDE.md`, «LA POLÍTICA CORS DEL BUCKET ES OBLIGATORIA»).
- Verificar el despliegue **por CONTENIDO**, no por el ✅ de Cloudflare: que el bundle
  tenga la URL de Railway, que no quede ningún `localhost`, y que `sitemap-0.xml` y
  `robots.txt` digan `bananolab-3d.com`.
- El `Dockerfile` + `nginx.conf` son una opción de contenedor; **producción va en Pages**,
  no en el Dockerfile.

## Entorno
- Windows / PowerShell para los comandos. `pnpm-workspace.yaml` autoriza el postinstall de
  esbuild.
- `.env` reales NO se versionan ni se editan por iniciativa propia; usar `.env.example`.

## Git
- No hacer commit ni push salvo que se pida. Un push a `main` **despliega** en Pages.

## Lo que cambió el 2026-11-08 (resumen para no releer todo)

Día largo. Lo que hay que saber si venís de una versión anterior de este archivo:

- **La tienda es reactiva sobre lo horneado** (ver «El build hornea, y el navegador
  REFRESCA»). Era estática a secas.
- **Volvió el carrusel**, y hay **tres tipos de banner** (hero, franja de texto,
  categoría), todos en vivo.
- **La insignia «Nuevo» es AUTOMÁTICA**: sale de `publishedAt` (15 días desde que se
  publica, no desde que se crea la ficha). El contrato **rechaza** escribirla a mano.
- **Las insignias son OPACAS.** Las dos de color eran translúcidas y sobre una foto clara
  caían a 1,27 de contraste (el mínimo AA es 4,5). Viven en `catalogo/insignias.ts`,
  una sola definición para las dos tarjetas y la ficha.
- **Un solo botón por tarjeta** («Elegir opciones», o «Ver producto» si no hay nada que elegir:
  `tieneOpciones`), que lleva a la ficha. Antes eran dos
  y con un producto que exige opciones los dos iban al mismo lado.
- **La tarjeta dice «desde»** cuando alguna opción suma. Los tramos por cantidad NO lo
  disparan: esos bajan el precio.
- **Hay tests de PANTALLA** (jsdom + testing-library), elegidos por la extensión del
  archivo: `*.spec.ts` → node, `*.spec.tsx` → jsdom. Hasta ese día ni un test tocaba el
  JSX y se podía borrar un botón con la suite en verde.
- **El pie** lleva, en Contacto, WhatsApp, Instagram y el Canal, cada uno con su ícono
  (2026-11-26, `IconoRed.astro`); el número no se repite como texto.
