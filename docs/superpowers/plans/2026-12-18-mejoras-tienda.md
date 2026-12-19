# Plan de mejoras de la tienda (bananolab-3d.com) — 2026-12-18

Sale de la revisión del sitio y de la comparación con Crealive 3D, GMESTUDIO 3D, Filaven,
LayerLab y Strato, contrastada después con el código de `calc3d-landing` y su `CLAUDE.md`.

Fuera de alcance: cargar más productos (se hace a mano en el panel).

---

## 1. Lo que cambió al leer el código

Cuatro puntos de la revisión no son trabajo de código, o no eran un problema:

| Hallazgo de la revisión | Qué hay en realidad | Qué toca hacer |
|---|---|---|
| «El catálogo muestra 24 de 41» | Es la carga progresiva (`useCargaProgresiva.ts`, tandas de 24 con centinela). Mi prueba corrió con el navegador en segundo plano, donde el observador no dispara. | Solo confirmar en un navegador visible que bajando llegan los 41. |
| «Falta el precio en bolívares» | Ya está programado: `TarjetaProducto` y el mensaje del pedido usan `equivalenteEnMoneda`. En producción `GET /public/store/info` devuelve `rate: null`. | Publicar la tasa en el panel. Sin código. |
| «WhatsApp no lleva el producto escrito» | El carrito ya arma el mensaje con el detalle, el total y el equivalente (`lib/pedido.ts`). | Nada. |
| «No hay formulario de cotización» | Existe el modal `PiezaAMedida`, con un solo campo por decisión tuya del 2026-11-11. | Mejora opcional (fase 2). |

Y dos puntos eran pérdidas ya aceptadas, no descuidos:

- **Las fichas no tienen título, descripción, `og:image` ni JSON-LD en el HTML** desde el
  2026-12-10 (la tienda se arma en el navegador). Se puede recuperar sin volver al build
  (fase 4), pero reabre esa decisión.
- **Las fotos pesan demasiado** (PNG de 1254 px, 12,9 MB por listado). Está medido y
  pendiente en el `CLAUDE.md` desde el 10/11 (fase 5).

---

## 2. Decisiones y datos que necesito de ti antes de empezar

**Datos del negocio** (van escritos en el sitio; no se inventa ninguno):

1. Ciudad del taller y si hay retiro en persona.
2. Zonas de entrega, empresas de envío que usas y quién paga el envío.
3. Horario de atención.
4. Correo de contacto (o confirmar que no se publica).
5. Métodos de pago concretos (pago móvil, Zelle, efectivo, etc.).
6. Para la página de servicio: tamaño máximo de pieza, precio «desde» de un trabajo a
   medida, tiempo típico y si haces diseño desde cero con costo aparte.
7. Fotos reales de trabajos entregados y, si tienes, comentarios de clientes con su permiso.

**Decisiones:**

| # | Decisión | Opciones | Recomendación |
|---|---|---|---|
| D1 | De dónde salen los trabajos reales y testimonios | **A.** Archivo de datos en el repo (cada cambio es un push). **B.** Se cargan en el panel (endpoint nuevo en `calc3d-api`, pantalla en `calc3d-web`, isla en la tienda). | A para salir ya; B si los vas a actualizar seguido, porque es coherente con «lo del panel se ve sin reconstruir». |
| D2 | Recuperar la vista previa al compartir fichas | **A.** Pages Function que inyecta título, descripción, `og:image` y JSON-LD por producto. **B.** Dejarlo como está. | A. Vendes por WhatsApp e Instagram: el enlace sin foto es lo que más se nota. |
| D3 | Cómo bajar el peso de las fotos | **A.** Transformaciones de imagen de Cloudflare sobre `fotos.bananolab-3d.com`. **B.** Generar variantes WebP al subir, en `calc3d-api`, más un script para las ya subidas. | A si tu plan de Cloudflare lo cubre (menos código); si no, B. |
| D4 | Modal de pieza a medida | **A.** Dejar un solo campo. **B.** Sumar chips opcionales (cantidad, para qué es, para cuándo) que solo completan el mensaje. | B, mientras ningún chip sea obligatorio. |

---

## 3. Fases

Orden pensado para que lo barato y visible salga primero. Cada fase es un commit (o varios)
independiente y desplegable por separado.

### Fase 0 — Verificar y configurar (sin código)
- Publicar la tasa en el panel y comprobar que tarjetas, ficha y mensaje muestran «≈ Bs».
- Confirmar en un navegador visible que `/tienda/` llega a los 41 productos.
- Responder la sección 2.

### Fase 1 — Información del negocio y base de confianza (solo `calc3d-landing`, tamaño S)
- `Footer.astro`: ciudad, horario, zonas de entrega y correo.
- `pages/index.astro`: ampliar `preguntas` (envíos y zonas, quién paga el envío, métodos de
  pago concretos, cambios si la pieza llega mal, retiro en persona).
- `Beneficios`: revisar que digan lo mismo que la FAQ.
- JSON-LD en la portada: `LocalBusiness` (o `Organization`) y `FAQPage`, por la prop
  `jsonLd` de `Base.astro`.
- `og:image` de marca (1200×630) en `public/` y pasarla por la prop `image` en las tres
  páginas horneadas (`/`, `/tienda/`, `/impresion-3d/`). Hoy ninguna la manda.
- Textos alternativos de las imágenes de categoría y de marca que no son decorativas.

### Fase 2 — Página de servicio concreta (solo `calc3d-landing`, tamaño S)
- `pages/impresion-3d/index.astro`: bloque «En números» con tamaño máximo, precio «desde»,
  tiempo típico y formatos de archivo (STL, 3MF, STEP).
- Ejemplos reales por uso (cuando exista la fase 3, enlazar a esos trabajos).
- Si D4 = B: chips opcionales en `PiezaAMedida.tsx` y `mensajeConsulta` (`lib/pedido.ts`).

### Fase 3 — Trabajos reales y testimonios (tamaño M con D1 = A; L con D1 = B)
- Sección «Trabajos entregados» en la portada y en `/impresion-3d/`: foto real, qué era,
  para quién (negocio o persona, sin datos personales) y, si hay, una frase del cliente.
- Solo contenido verdadero. El comentario de `index.astro` que dice «NO hay contadores
  inventados, reseñas ni portafolio» se actualiza a «solo los reales».
- Las fotos van a R2 (`fotos.bananolab-3d.com`), no al repo.
- D1 = B suma: modelo y endpoint público en `calc3d-api`, pantalla en `calc3d-web`, isla
  `TrabajosEnVivo` en la tienda. **Primero la API, después el panel, después la tienda.**

### Fase 4 — Vista previa al compartir y SEO de fichas (tamaño M, solo si D2 = A)
- Pages Function para `/producto/:slug`, `/tienda/:cat[/:sub]` y `/coleccion/:slug`: pide el
  dato a la API pública, toma la cáscara ya construida y con `HTMLRewriter` reescribe
  `<title>`, `description`, canónica, `og:*` y, en fichas, JSON-LD `Product`.
- Si la API falla o tarda, sirve la cáscara tal cual. Nunca un error.
- Caché corta en el borde para no gastar el límite público de la API (120 por minuto).
- Revisar si las cáscaras dejan de ser `noindex` y si entran al sitemap.
- ⚠️ Riesgo: las Functions corren antes que `_redirects`, y `astro preview` no ejecuta
  ninguna de las dos. Se prueba en un despliegue de vista previa de Pages, y
  `redirects.spec.ts` tiene que seguir en verde.

### Fase 5 — Peso de las fotos (tamaño M, según D3)
- D3 = A: `lib/foto.ts` arma la URL con ancho y formato; `Foto.tsx` suma `srcset`/`sizes`.
- D3 = B: variantes WebP al subir (en `calc3d-api`), script para las existentes, y la
  tienda elige variante.
- Medir antes y después con el mismo arnés del 10/11 (150 ms, 1,6 Mbps): listado y ficha.

### Fase 6 — Detalles (solo `calc3d-landing`, tamaño S)
- Precio «desde» inconsistente: el mismo producto sale «$8.00» en la colección y «desde
  $8.00» en destacados. Revisar qué campo `desde` recibe cada franja (`lib/portada.ts`).
- Productos repetidos entre la colección y destacados: excluir de destacados los que ya
  están en la colección vigente.
- Enlaces de WhatsApp sin JavaScript: el build ya trae `info` (`cargarTienda`); hornear el
  `href` con el teléfono y dejar que `WhatsappCotizar` lo refresque.

---

## 4. Prompt para Claude Code

Abre Claude Code **dentro de `calc3d-landing`** y pega esto. Rellena antes los corchetes.

```text
Vas a aplicar el plan `plan-mejoras-tienda-2026-12-18.md` (te lo pego abajo o está en
docs/superpowers/plans/). Lee primero el CLAUDE.md de este repo completo: manda sobre
cualquier cosa que diga este prompt.

CONTEXTO
- Esto es la tienda pública de Banano Lab (Astro + islas React + Tailwind 4 + shadcn),
  desplegada en Cloudflare Pages. Un push a main ES un despliegue.
- Desde el 2026-12-10 categorías, fichas y colecciones se arman en el navegador con
  páginas fijas en src/pages/cascaras/ y public/_redirects. Solo están horneadas /,
  /tienda/, /impresion-3d/ y la 404.
- El pedido y la pieza a medida van directo a WhatsApp; la tienda no escribe en el servidor.
- En producción /public/store/info devuelve rate: null: el equivalente en bolívares ya
  está programado y NO hay que tocarlo.
- La carga progresiva del catálogo funciona como está: NO reintroducir paginado.

DATOS DEL NEGOCIO (no inventes ninguno; si falta uno, deja el bloque sin publicar y avísame)
- Ciudad y retiro en persona: [ ]
- Zonas de entrega, empresas de envío y quién paga: [ ]
- Horario: [ ]
- Correo: [ ]
- Métodos de pago: [ ]
- Servicio: tamaño máximo [ ], precio desde [ ], tiempo típico [ ], diseño desde cero [ ]

DECISIONES TOMADAS
- D1 trabajos y testimonios: [A archivo en el repo | B desde el panel]
- D2 vista previa de fichas: [A Pages Function | B no tocar]
- D3 fotos: [A transformaciones de Cloudflare | B variantes en la API]
- D4 modal de pieza a medida: [A un campo | B chips opcionales]

CÓMO TRABAJAR
1. Una fase por vez, en el orden del plan (1, 2, 3, 4, 5, 6). Antes de cada fase escribe
   un plan corto con los archivos que vas a tocar y espera mi OK.
2. Antes de proponer la fase 4, verifica en la documentación actual de Cloudflare Pages
   cómo conviven Functions, _redirects y los archivos estáticos, y cómo se lee un archivo
   construido desde una Function. No lo des por sabido.
3. Tests en las tres capas que pide el CLAUDE.md. Cada test nuevo se valida rompiendo el
   código a propósito; la mutación tiene que compilar. Restaura con cp, nunca con
   git checkout --.
4. No hagas commit ni push sin que te lo pida. Nada de --no-verify.
5. Al terminar cada fase, actualiza el CLAUDE.md con lo que cambió y el porqué.

REGLAS QUE NO SE ROMPEN
- Texto visible en «tú», nunca voseo. La moneda visible es «BCV», nunca «USD».
- Nada de reseñas, cifras ni trabajos inventados. Si no hay contenido real, la sección
  no se dibuja.
- TarjetaProducto y TarjetaIndice tienen que dibujar lo mismo; todo test de insignia o
  precio cubre las dos.
- El índice del catálogo no gana campos (su test exige las claves exactas).
- Ninguna regla de _redirects ni ninguna Function puede atrapar /, /tienda/,
  /impresion-3d/ ni la 404. src/redirects.spec.ts tiene que quedar en verde.
- El carrito no se vacía solo.
- Sin sharp en este repo: las imágenes van como <img src>, no con astro:assets.
- Variables de entorno con prefijo PUBLIC_, y no edites los .env reales.
- Si una fase necesita tocar calc3d-api o calc3d-web, detente y dímelo: esos cambios se
  hacen dentro de su repo, primero la API y después el panel, con respaldo antes del push.
- Entorno Windows / PowerShell.

ENTREGA DE CADA FASE
- Lista de archivos tocados y por qué.
- Tests agregados y qué mutación los puso en rojo.
- Cómo verificarlo en producción por contenido, no por el check verde de Cloudflare.
- Lo que quedó pendiente o necesita una decisión mía.
```

---

## 5. Cómo saber que quedó bien

- Portada: ciudad, horario y zonas visibles; la FAQ responde envíos y pagos.
- Pegar la URL de la portada y de una ficha en WhatsApp: sale foto, título y descripción.
- Validador de resultados enriquecidos de Google: `LocalBusiness` y `FAQPage` en la
  portada; `Product` en una ficha (si se hizo la fase 4).
- Listado con red frenada: LCP por debajo del 9,9 s (móvil) medido el 10/11.
- Ningún texto visible dice «USD» ni usa voseo; `pnpm -r test` en verde.
