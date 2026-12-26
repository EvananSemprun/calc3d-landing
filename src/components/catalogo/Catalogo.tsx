// Isla del catálogo: el GENERAL (`/tienda/`, todos los productos) o el de UNA categoría
// (`/tienda/<cat>/`, `/tienda/<cat>/<sub>/`). Es la MISMA pantalla en los dos casos
// (decisión del dueño, 2026-11-26): arriba buscador por nombre, chips de categoría y
// el selector; sin columna lateral, sin botón «Filtros» y sin mínimo de productos.
//
// Desde el 2026-11-27 el selector «Ordenar y filtrar» tiene DOS grupos: «Ordenar»
// (Destacados · precio ↑ · precio ↓) y «Mostrar solo» (Personalizables · Con precio al
// mayor). Un control, una elección a la vez (`Vista` en `lib/catalogo.ts`).
//
// Recibe la primera tanda (24, completos, ya renderizados en el HTML) y el ÍNDICE de todo
// el listado (lo mínimo de cada producto). Dos modos, los dos de a tandas al bajar
// (`useCargaProgresiva`, desde el 2026-11-30; antes era un paginado con `/pagina/<n>/`):
//  - SIN búsqueda y en «Destacados»: las tarjetas completas del listado. Lo que todavía
//    no llegó completo (API caída, solo hay lo horneado) sale del índice con `TarjetaIndice`.
//  - CON búsqueda, otro orden o un filtro: la isla trabaja sobre el ÍNDICE completo,
//    porque buscar sobre 24 productos mentiría sobre el resto.
//
// Los chips son ENLACES (`<a href>`), no estado: la categoría es la ruta, y así Google y
// el visitante sin JS los siguen. En el cliente se les suman `?q`, `?orden` y `?solo`.
//
// La URL refleja la búsqueda (?q&orden&solo) y se restaura al cargar. Dos reglas que
// costaron bugs en el sitio viejo, no reintroducir:
//  1. NO sincronizar la URL antes de haber restaurado: con el estado aún vacío borraría
//     los parámetros antes de leerlos. (`listo` lo impide.)
//  2. Sincronizar SIEMPRE, también cuando no hay resultados: una búsqueda que no devuelve
//     nada igual tiene que quedar en el link. (No hay `return` temprano entre medio.)
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Search, SlidersHorizontal } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import type { InfoApi } from '@/lib/api';
import { categoriasEnVivo, completosEnVivo } from '@/lib/tienda-vivo';
import {
  aplicar,
  esFiltro,
  ESTADO_INICIAL,
  estadoDesdeUrl,
  etiquetaDeVista,
  filtrarPorAtributo,
  GRUPOS_DE_VISTA,
  hayBusqueda,
  hrefConBusqueda,
  sincronizarUrl,
  vistaDeListado,
  type EstadoCatalogo,
  type Solo,
  type Vista,
} from '@/lib/catalogo';
import {
  listadoGeneral,
  listadosDe,
  raicesConProductos,
  rutaDeCategoria,
  RUTA_GENERAL,
  type EntradaIndice,
} from '@/lib/paginacion';
import type { ProductoVitrina } from '@/lib/producto';
import { useEnVivo } from '@/lib/vivo';
import TarjetaIndice from './TarjetaIndice';
import TarjetaProducto from './TarjetaProducto';
import { useCargaProgresiva } from './useCargaProgresiva';

/**
 * Cuántas tarjetas de la grilla estática NO funden su foto.
 *
 * Es el ancho máximo de `.shop-grid` (3 columnas en escritorio; 2 a ≤900px y 1 a ≤560px,
 * así que en pantallas angostas sobra y no falta). Son las que pueden ser la candidata a
 * LCP de la pantalla: medido el 2026-11-09, el LCP del listado es el `h1` en 4 de 5
 * corridas de escritorio, pero en la corrida lenta FUE `product-photo` — o sea que
 * cuando la red se degrada la foto pasa a ser candidata, que es justo el caso que hay
 * que cuidar. Cuesta poco y cubre el caso malo.
 *
 * ⚠️ Solo aplica a la grilla ESTÁTICA (la del HTML del build, sin búsqueda). La de
 * resultados (`TarjetaIndice`) solo existe después de que el visitante escriba u ordene:
 * nunca es el primer pintado, así que ahí funden todas.
 */
const COLUMNAS_PRIMERA_FILA = 3;

/** Una categoría raíz para los chips. */
export interface Raiz {
  slug: string;
  nombre: string;
}

interface Props {
  /** La primera tanda del listado (completos), ya en orden «Destacados». */
  productos: ProductoVitrina[];
  /** Lo mínimo de TODOS los productos del listado (el general o la categoría). */
  indice: EntradaIndice[];
  /** Las categorías raíz con productos: los chips. */
  raices: Raiz[];
  info: InfoApi;
  /** null = el catálogo general. */
  cat: string | null;
  sub: string | null;
}

// El select de la marca (2026-11-27): píldora del MISMO alto, radio, borde y letra que los
// chips (`.chip` en global.css; el alto sale de `--alto-filtro`, la misma variable), ancho
// según su texto —no un bloque a ancho completo— y lista navy con el elegido en amarillo.
// ⚠️ Van como utilidades y no en una clase de global.css: el `SelectTrigger` trae `h-9`,
// `rounded-md` y `border` como utilidades, y `@layer components` pierde contra ellas.
const DISPARADOR =
  'shop-vista max-w-full rounded-full border-[1.5px] border-border bg-transparent px-3.5 text-[13.5px] font-semibold ' +
  'text-foreground shadow-none data-[size=default]:h-(--alto-filtro) hover:border-(--card-line-strong) ' +
  'dark:bg-transparent dark:hover:bg-transparent';
const LISTA = 'z-[200] rounded-xl border-border bg-ink-700';
const ITEM = 'rounded-lg focus:bg-ink-600 data-[state=checked]:font-semibold data-[state=checked]:text-primary';
/** El rótulo de cada grupo de la lista: chico y en mayúsculas espaciadas, como `.shop-rotulo`. */
const ROTULO_GRUPO = 'px-2 pt-2 pb-1 text-[11px] font-semibold uppercase tracking-[.12em] text-muted-foreground';

/** El texto del estado vacío de un filtro, en la categoría o en todo el catálogo. */
function sinResultadosDe(solo: Solo, enCategoria: boolean): string {
  const donde = enCategoria ? 'en esta categoría' : 'en el catálogo';
  return solo === 'personalizables'
    ? `No hay productos personalizables ${donde}.`
    : `No hay productos con precio al mayor ${donde}.`;
}

/**
 * ⚠️ **El catálogo es REACTIVO sobre lo horneado** (2026-11-08, decisión del dueño).
 *
 * El HTML trae el catálogo del último build —por eso Google y WhatsApp lo leen— y al
 * montar el navegador vuelve a preguntarle a la API y rederiva el listado con las MISMAS
 * funciones puras que usó el build (`listadoGeneral`, `listadosDe`, `vistaDeListado`,
 * `raicesConProductos`). Prender, apagar o repreciar un producto se ve sin reconstruir.
 *
 * ⚠️ Rederivar con las mismas funciones no es prolijidad: si el navegador listara por su
 * cuenta, el día que cambie la regla de qué entra en una categoría, el sitio mostraría
 * una cosa recién construido y otra un minuto después.
 *
 * ⚠️ Si la API no contesta, se queda lo horneado. No se vacía la pantalla.
 */
export default function Catalogo({ productos, indice, raices, info, cat, sub }: Props) {
  const horneado = useMemo(() => ({ productos, indice, raices }), [productos, indice, raices]);
  const { datos: vivo } = useEnVivo(horneado, async () => {
    const [todos, categorias] = await Promise.all([completosEnVivo(), categoriasEnVivo()]);
    const raicesVivas = raicesConProductos(categorias, todos).map(({ slug, nombre }) => ({ slug, nombre }));
    const listado =
      cat === null ? listadoGeneral(todos) : listadosDe(categorias, todos).find((l) => l.cat === cat && l.sub === sub);
    // ⚠️ Sin listado, la categoría se quedó SIN productos (listadosDe no devuelve las
    // vacías). Se muestra vacía, NO lo horneado: conservarlo seguiría mostrando un
    // producto que el dueño acaba de apagar, que es justo lo que esto viene a arreglar.
    // Una caída de la API es otra cosa: ahí el fetch lanza y se conserva lo horneado.
    if (!listado) return { productos: [], indice: [], raices: raicesVivas };
    // En vivo llegan TODOS completos: la carga progresiva solo decide cuántos se pintan.
    return { ...vistaDeListado(listado.productos, Infinity), raices: raicesVivas };
  });

  // El primer render (servidor Y cliente) usa el estado por defecto: así el HTML hidrata
  // sin discrepancias. La URL se aplica justo después, en el efecto.
  const [estado, setEstado] = useState<EstadoCatalogo>(ESTADO_INICIAL);
  const [listo, setListo] = useState(false);
  // La entrada escalonada es UN momento por página: solo la primera grilla estática la
  // lleva. Al buscar ese <div> se desmonta (el ref recibe null) y, si se limpia, vuelve a
  // montarse SIN la clase. Mientras viva el primero la conserva, para no cortar la
  // animación en un re-render.
  const yaEntro = useRef(false);
  const marcarSalida = useCallback((nodo: HTMLDivElement | null) => {
    if (nodo === null) yaEntro.current = true;
  }, []);

  const activo = hayBusqueda(estado);

  // Restaurar desde la URL (vista compartible). Un `orden` o un `solo` que no existen se
  // ignoran; si vienen los dos, gana `solo` (`estadoDesdeUrl`).
  useEffect(() => {
    const restaurado = estadoDesdeUrl(window.location.search);
    setEstado(restaurado);
    setListo(true);
  }, []);

  // La búsqueda se aplica mientras se escribe: el índice ya está en memoria.
  const resultados = useMemo(() => (activo ? aplicar(vivo.indice, estado) : []), [activo, vivo.indice, estado]);
  const total = activo ? resultados.length : vivo.indice.length;
  const { visibles, hayMas, centinela, reiniciar } = useCargaProgresiva(total);

  // La URL refleja SIEMPRE lo que se ve. Solo después de restaurar (regla 1).
  useEffect(() => {
    if (!listo) return;
    const nueva = sincronizarUrl(window.location.href, estado);
    // ⚠️ Se REUSA `window.history.state`, nunca `null`. En esa entrada vive el estado del
    // router de `astro:transitions` (`{index, scrollX, scrollY}`), y su `onPopState`
    // arranca con `if (ev.state === null) return`: pisarlo con `null` deja la entrada
    // muda, así que al tocar ATRÁS la barra de direcciones cambia y la pantalla NO.
    if (nueva !== window.location.href) window.history.replaceState(window.history.state, '', nueva);
  }, [estado, listo]);

  const buscar = useCallback((q: string) => {
    setEstado((e) => ({ ...e, q }));
    reiniciar(); // otra búsqueda, otro resultado: se vuelve a la primera tanda
  }, [reiniciar]);
  const cambiarVista = useCallback((vista: string) => {
    setEstado((e) => ({ ...e, vista: vista as Vista }));
    reiniciar();
  }, [reiniciar]);
  const limpiarBusqueda = useCallback(() => buscar(''), [buscar]);
  const verTodos = useCallback(() => cambiarVista('destacados'), [cambiarVista]);
  const visiblesCliente = activo ? resultados.slice(0, visibles) : [];
  // Sin búsqueda se recorre el ÍNDICE (que es de todo el listado) y cada entrada se pinta
  // con su producto completo si ya llegó: horneados los primeros 24, todos con el refresco
  // en vivo. Si la API cae, lo que no vino horneado sale con `TarjetaIndice`, que dibuja lo
  // mismo, en vez de quedar inalcanzable.
  const completos = useMemo(() => new Map(vivo.productos.map((p) => [p.id, p])), [vivo.productos]);
  const visiblesEstaticos = activo ? [] : vivo.indice.slice(0, visibles);
  // Sin resultados con un filtro puesto: ¿lo vacía el FILTRO o la búsqueda? Si el filtro
  // solo ya no encuentra nada, se dice eso y «Ver todos» lo quita; si el filtro sí tiene
  // productos y lo que no aparece es lo escrito, se ofrece limpiar la búsqueda (quitar el
  // filtro no la arreglaría).
  const filtroVacio = esFiltro(estado.vista) && filtrarPorAtributo(vivo.indice, estado.vista).length === 0;
  // En una subcategoría el chip activo es su madre (`cat`). En «Sin categoría» no hay
  // chip propio (no es una categoría del negocio), así que no se marca ninguno.
  // ⚠️ `aria-current="page"` solo cuando el chip lleva a ESTA misma página (la categoría
  // raíz o el general). En una subcategoría el chip apunta a otra URL (la de su madre): ahí
  // es `"true"` («el actual del conjunto»), no «esta página».
  const marca = sub === null ? 'page' : 'true';
  const chips = [{ ruta: RUTA_GENERAL, nombre: 'Todas', activo: cat === null }].concat(
    vivo.raices.map((r) => ({ ruta: rutaDeCategoria(r.slug), nombre: r.nombre, activo: r.slug === cat })),
  );
  // En el teléfono los chips van en una fila que se desliza: el activo podía quedar afuera y
  // no se sabía en qué categoría se estaba. ⚠️ Se mueve la FILA, no `scrollIntoView`, que
  // también movería la página. Se repite si el refresco en vivo cambia los chips.
  const filaDeChips = useRef<HTMLElement>(null);
  const nombresDeChips = chips.map((c) => c.nombre).join('|');
  useEffect(() => {
    const fila = filaDeChips.current;
    const chip = fila?.querySelector('[aria-current]');
    if (!fila || !chip) return;
    const [f, c] = [fila.getBoundingClientRect(), chip.getBoundingClientRect()];
    fila.scrollLeft += c.left + c.width / 2 - (f.left + f.width / 2);
  }, [cat, nombresDeChips]);
  // El refresco puede dejar el listado sin nada. Una grilla vacía muda no dice nada.
  const sinProductos = vivo.indice.length === 0;
  // Nodo vacío al final de la grilla: cuando se acerca a la pantalla, llega otra tanda.
  const centinelaDeTanda = hayMas ? <div ref={centinela} aria-hidden="true" /> : null;

  return (
    <div className="container">
      <div className="shop-toolbar">
        <div className="shop-buscar">
          <Search className="shop-buscar-icono" aria-hidden="true" size={18} />
          <Input
            type="search"
            aria-label="Buscar en el catálogo"
            placeholder="Buscar por nombre…"
            autoComplete="off"
            value={estado.q}
            onChange={(ev) => buscar(ev.target.value)}
            className="h-11 rounded-xl border-border bg-ink-900/60 pl-10 dark:bg-ink-900/60"
          />
        </div>

        {/* El contador y el selector, en la MISMA barra que el buscador (2026-12-22). Van antes que
            los chips en el DOM porque así se ven en escritorio: el Tab sigue lo que se lee. En
            ≤900px la barra se apila y el CSS los baja debajo de los chips. */}
        <div className="shop-resumen">
          <p className="result-count mono dim" role="status" aria-live="polite">
            {total} producto{total === 1 ? '' : 's'}
          </p>
          <Select value={estado.vista} onValueChange={cambiarVista}>
            <SelectTrigger className={DISPARADOR} aria-label="Ordenar y filtrar">
              <SlidersHorizontal aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
              <SelectValue>{etiquetaDeVista(estado.vista)}</SelectValue>
            </SelectTrigger>
            <SelectContent position="popper" align="end" className={LISTA}>
              {GRUPOS_DE_VISTA.map((g) => (
                <SelectGroup key={g.rotulo}>
                  <SelectLabel className={ROTULO_GRUPO}>{g.rotulo}</SelectLabel>
                  {g.opciones.map((o) => (
                    <SelectItem key={o.valor} value={o.valor} className={ITEM}>
                      {o.etiqueta}
                    </SelectItem>
                  ))}
                </SelectGroup>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="shop-categorias">
          <span className="shop-rotulo" id="rotulo-categorias">
            Elige tu categoría
          </span>
          {/* En ≤560px la fila NO salta de línea: se desliza, sin barra, como el carrusel.
              `aria-labelledby` hace que el lector de pantalla anuncie el rótulo visible. */}
          <nav ref={filaDeChips} className="chip-row" aria-labelledby="rotulo-categorias">
            {chips.map((c) => (
              <a
                key={c.ruta}
                className="chip"
                href={hrefConBusqueda(c.ruta, estado)}
                aria-current={c.activo ? marca : undefined}
              >
                {c.nombre}
              </a>
            ))}
          </nav>
        </div>
      </div>

      {sinProductos ? (
        // ⚠️ Vale también con un orden elegido (`activo`): con el listado vacío no hay nada
        // que buscar, y «Limpiar búsqueda» no podía arreglar nada.
        cat !== null ? (
          <div className="shop-state" id="shopGrid">
            <strong>Por ahora no hay productos en esta categoría.</strong>
            <Button asChild className="mt-3.5 h-10 px-[18px]">
              <a href={RUTA_GENERAL}>Ver todo el catálogo</a>
            </Button>
          </div>
        ) : (
          <div className="shop-state" id="shopGrid">
            <strong>Todavía no hay productos publicados.</strong>
            <p className="dim">Estamos preparando el catálogo. Mientras tanto, escríbenos y cotizamos tu pieza.</p>
          </div>
        )
      ) : !activo ? (
        <>
          <div
            ref={marcarSalida}
            className={`grid shop-grid${yaEntro.current ? '' : ' entrada-grid'}`}
            id="shopGrid"
          >
            {visiblesEstaticos.map((e, i) => {
              const p = completos.get(e.id);
              return p ? (
                <TarjetaProducto key={e.id} producto={p} tasa={info.rate} prioridad={i < COLUMNAS_PRIMERA_FILA} />
              ) : (
                <TarjetaIndice key={e.id} entrada={e} tasa={info.rate} />
              );
            })}
          </div>
          {centinelaDeTanda}
        </>
      ) : resultados.length > 0 ? (
        <>
          <div className="grid shop-grid" id="shopGrid">
            {visiblesCliente.map((e) => (
              <TarjetaIndice key={e.id} entrada={e} tasa={info.rate} />
            ))}
          </div>
          {centinelaDeTanda}
        </>
      ) : esFiltro(estado.vista) && filtroVacio ? (
        <div className="shop-state" id="shopGrid">
          <strong>{sinResultadosDe(estado.vista, cat !== null)}</strong>
          <Button type="button" className="mt-3.5 h-10 px-[18px]" onClick={verTodos}>
            Ver todos
          </Button>
        </div>
      ) : (
        <div className="shop-state" id="shopGrid">
          <strong>No encontramos productos con esa búsqueda.</strong>
          <Button type="button" className="mt-3.5 h-10 px-[18px]" onClick={limpiarBusqueda}>
            Limpiar búsqueda
          </Button>
        </div>
      )}
    </div>
  );
}
