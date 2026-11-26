# Plan — Fotos enteras, carrusel de a una, catálogo general, ficha y footer (2026-11-26)

Repo: **`calc3d-landing`** solamente (no toca API, panel ni `shared`, no hay migración).
Flujo: una tarea → un subagente → un commit en `main`. **Sin push**: un push ES un
despliegue a bananolab-3d.com. Al cerrar cada tarea se actualiza el artifact del roadmap.

## Decisiones tomadas (cuestionario del 2026-11-26)

| Tema | Decisión |
|---|---|
| `/tienda/` | Pasa a ser **el catálogo general** (todos los productos, chips de categoría, buscador y orden arriba). Se va el índice de categorías + destacados. |
| `/tienda/<cat>/` | **Sigue existiendo**: la misma página general con esa categoría ya marcada, con su `<title>` y canónica propios. Los links compartidos no se rompen. |
| Ficha en móvil | Se centra todo **menos la descripción larga**. |
| Ícono del Canal | **Megáfono**; WhatsApp e Instagram llevan su logo. |
| Orden | Destacados (por defecto) · Precio menor · Precio mayor (este último lo sumo: cuesta casi nada). |

## Diagnóstico (leído en el código, no supuesto)

- **Fotos cortadas:** todas las fotos son 1:1, pero `.product-photo` tiene `aspect-ratio: 4/5` y
  `.cat-card-foto` `4/3`, las dos con `object-fit: cover` (`src/styles/global.css` ~885 y ~817).
  El navegador recorta lo que sobra. La ficha (`.pdp-main`) ya es 1:1 y por eso se ve bien.
- **Carrusel de a página:** `Carrusel.tsx → mover()` salta `clientWidth * 0.9`, o sea una
  pantalla. Las flechas están en `top: 50%` de la tarjeta entera con `left/right: -10px`: caen
  justo sobre la unión foto/título, son de 38px, oscuras sobre fondo oscuro, con el glifo `‹`
  y al 30 % de opacidad cuando están apagadas.
- **Catálogo:** `ListadoCategoria.astro` + `Catalogo.tsx` + `Filtros.tsx` (color y precio
  máximo en columna lateral). El botón «Filtros» solo existe para abrir esa columna en
  pantallas ≤900px; con la columna fuera, el botón desaparece con ella.
- **Ficha:** el precio total sale en `.pdp-price` **y** otra vez en `.pdp-total`
  (`11 × $1.25 = $13.75`). El «−17 %» de la tabla ya sale de `descuentoDeTramo()`
  (`lib/precio.ts`). Especificaciones = bloque `p.specs` al final de `Ficha.tsx`.
- **Footer:** `Footer.astro`, columna Contacto, tres `<a>` de solo texto.

## Tareas, en este orden

Todas tocan `global.css`, así que van **en secuencia** (nada en paralelo).

### T1 — Fotos de producto siempre cuadradas
- `.product-photo` y `.product .ph` → `aspect-ratio: 1 / 1`. `.cat-card-foto` → `1 / 1`.
- Barrer **todo** lugar que pinte una foto de producto (tarjeta, `TarjetaIndice`,
  relacionados, colección, flash sale, carrito) y confirmar que ninguno recorta. Los
  **banners** (16:9) y el hero quedan fuera: son piezas de otro formato a propósito.
- Test (`src/test/css`): guardián de que esas clases declaran 1/1, validado con mutación.
- ⚠️ **Efecto visible:** las tarjetas quedan ~20 % más bajas (la foto pasa de 4:5 a 1:1 con
  el mismo ancho) y las de «Mira por categoría» más altas. Es la consecuencia de verla
  entera, no un error.

### T2 — Carrusel: de a una tarjeta y flechas legibles (todos los carruseles)
- `mover()` salta **el ancho de una tarjeta + el hueco** (medido del primer hijo, no
  calculado), manteniendo la animación a mano y el snap actual.
- Flechas: 44px (blanco táctil mínimo), ícono `ChevronLeft/Right` de lucide en vez del
  glifo, fondo claro con ícono oscuro (contrasta sobre la foto blanca y sobre el fondo
  navy), **centradas en la foto** y no en la tarjeta entera (ya no tapan el título).
  En los extremos se **ocultan con un fundido** en vez de quedar al 30 %.
- Se mantiene lo que ya funciona: arrastre con mouse, deslizamiento nativo con el dedo,
  flechas ocultas en el teléfono (ahí se desliza).
- Tests en `Carrusel.spec.tsx`: un clic avanza una tarjeta; la flecha del extremo se apaga.
- No se agrega «mantener apretado para avanzar»: con el arrastre alcanza.

### T3 — Footer con íconos
- Componente chico con los SVG oficiales de WhatsApp e Instagram en línea (sin librería
  nueva) + `Megaphone` de lucide para el Canal. Ícono `aria-hidden`; el texto se queda.

### T4 — Ficha de producto
- **Precio:** queda el grande (total). Debajo: `$1.25 c/u` + insignia **«Ahorras 17 %»**
  cuando hay un tramo aplicado. El porcentaje sale de `descuentoDeTramo()`, la MISMA
  función que la tabla, así no pueden decir números distintos. Se va el texto «Precio por
  mayor aplicado» (lo reemplaza la insignia) y la línea repetida `11 × $1.25 = $13.75`.
  Extra barato: resaltar en la tabla la fila del tramo que se está aplicando.
- **Especificaciones:** se quita el bloque y su CSS de la tienda. **El dato sigue en la
  API y el panel**: no se borra nada.
- **Móvil (≤900px):** centrar título, insignias, categoría, precio, ahorro, tabla,
  opciones, personalización, cantidad y botón. La descripción larga queda a la izquierda.
- ⚠️ La ficha tiene un esqueleto de carga que **mide** las alturas de `.pdp-price`,
  `.pdp-unit`, etc. (`esqueleto-mide.spec.ts`). Si cambia el alto de esos renglones, el
  esqueleto se ajusta en la misma tarea o la ficha salta al cargar.
- Tests de pantalla en `Ficha.spec.tsx`: precio una sola vez, insignia con el % del tramo,
  sin insignia sin tramo, sin especificaciones.

### T5 — Catálogo general (la más grande)
1. **Lógica pura (`lib/catalogo.ts`, con tests):** filtro por categoría raíz, búsqueda por
   nombre sin importar tildes ni mayúsculas (reusar la normalización de
   `lib/indice-busqueda.ts`) y orden destacados / precio ↑ / precio ↓. Se borran el filtro
   de color y el de precio máximo. URL: `?q=&orden=&p=` (la categoría es la ruta).
2. **Isla `Catalogo.tsx` reescrita:** barra superior con buscador, chips «Todas · Navidad ·
   Colegio…» y selector de orden (shadcn `Select`). Sin columna lateral. Se borran
   `Filtros.tsx`, el `slider` si queda sin uso y el CSS de `.filters*`.
   Se conservan las reglas que costaron bugs: `replaceState` con `window.history.state`,
   no sincronizar la URL antes de restaurar, catálogo reactivo sobre lo horneado.
3. **Rutas:** `/tienda/` = general («Todas»), `/tienda/<cat>/` = la misma página con la
   categoría marcada; los chips son links a esas rutas (HTML estático, Google los lee).
   Paginado estático igual que hoy, sumando `/tienda/pagina/<n>/` para la general.
   Subcategorías y `/tienda/sin-categoria/` siguen funcionando como hoy.
4. Los destacados dejan de tener sección en `/tienda/` (quedan como orden por defecto y
   siguen en el inicio).
5. Tests de pantalla: escribir en el buscador filtra; un chip filtra; el orden ordena;
   la URL refleja todo; ATRÁS sigue andando (`estado-de-historia.spec.ts` en verde).

### T6 — Verificación y cierre
- `pnpm test`, `pnpm check` (tipos: `pnpm test` NO los cubre), `pnpm build` + `pnpm test:dist`.
- En el navegador, a **1280px y a 390px**: inicio (carruseles, categorías), `/tienda/`,
  `/tienda/navidad/`, una ficha con tramos y una sin tramos. Medir que cada foto se ve
  entera (`naturalWidth/Height` 1:1 contra el cuadro que la contiene), no a ojo. Capturas.
- `/code-review` sobre el conjunto.
- Actualizar `calc3d-landing/CLAUDE.md` (estructura del catálogo nuevo) y el roadmap.
- Informar cuántos commits quedan sin pushear y qué se desplegaría.

## Riesgos y trade-offs

- **T4 revierte una decisión anterior, y está bien que así sea:** el renglón
  `N × precio = total` se agregó el 2026-11-08 porque, cuando el precio grande era el
  unitario, subir la cantidad no cambiaba nada visible. Hoy el grande YA es el total, así
  que ese motivo ya no aplica. Se actualizan su test en `Ficha.spec.tsx` y la sección
  «El precio de la ficha» del `CLAUDE.md`.
- **Fuera de alcance, pero hay que tenerlo presente:** las fotos son PNG de 1254 px
  (de 0,5 a 1,5 MB cada una). Verlas enteras no cambia su peso, y el listado ya baja
  ~13 MB (está medido en el `CLAUDE.md`). Es el mayor problema de velocidad de la tienda
  y merece su propia tarea.

- **T5 reescribe la pieza con más reglas aprendidas a golpes** (historia, URL, horneado vs
  vivo). Por eso va última y con sus guardianes existentes en verde antes de tocar nada.
- Con ~13 productos, un catálogo general alcanza y sobra. El diseño conserva el paginado
  estático para que siga aguantando si el catálogo crece.
- Tarjetas más bajas en los carruseles (T1): menos «foto grande», pero entera. Si después
  se quiere más protagonismo, se resuelve con menos tarjetas por fila, no recortando.
