// Isla del catálogo: el GENERAL (`/tienda/`, todos los productos) o el de UNA categoría
// (`/tienda/<cat>/`, `/tienda/<cat>/<sub>/`). Es la MISMA pantalla en los dos casos
// (decisión del dueño, 2026-11-26): arriba buscador por nombre, chips de categoría y
// el selector; sin columna lateral, sin botón «Filtros» y sin mínimo de productos.
//
// Desde el 2026-11-27 el selector «Ordenar y filtrar» tiene DOS grupos: «Ordenar»
// (Destacados · precio ↑ · precio ↓) y «Mostrar solo» (Personalizables · Con precio al
// mayor). Un control, una elección a la vez (`Vista` en `lib/catalogo.ts`).
//
// Recibe los productos de SU página (24, completos, ya renderizados en el HTML) y el
// ÍNDICE de todo el listado (lo mínimo de cada producto). Dos modos:
//  - SIN búsqueda y en «Destacados»: manda el paginado estático (la página 2 es un
//    archivo propio).
//  - CON búsqueda, otro orden o un filtro: la isla trabaja sobre el ÍNDICE completo y
//    pagina del lado del cliente (`?p=`), porque buscar sobre 24 productos mentiría sobre
//    el resto.
//
// Los chips son ENLACES (`<a href>`), no estado: la categoría es la ruta, y así Google y
// el visitante sin JS los siguen. En el cliente se les suman `?q`, `?orden` y `?solo`.
//
// La URL refleja la búsqueda (?q&orden&solo&p) y se restaura al cargar. Dos reglas que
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
import { fetchCategorias, fetchProductosCompletos } from '@/lib/api';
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
  conPagina,
  listadoGeneral,
  listadosDe,
  paginaDe,
  paginaDesdeUrl,
  raicesConProductos,
  rutaDeCategoria,
  rutaDePagina,
  RUTA_GENERAL,
  totalDePaginas,
  type EntradaIndice,
} from '@/lib/paginacion';
import type { ProductoVitrina } from '@/lib/producto';
import { useEnVivo } from '@/lib/vivo';
import Paginacion from './Paginacion';
import TarjetaIndice from './TarjetaIndice';
import TarjetaProducto from './TarjetaProducto';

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
  /** Los productos de ESTA página (completos), ya en orden «Destacados». */
  productos: ProductoVitrina[];
  /** Lo mínimo de TODOS los productos del listado (el general o la categoría). */
  indice: EntradaIndice[];
  /** Las categorías raíz con productos: los chips. */
  raices: Raiz[];
  info: InfoApi;
  /** null = el catálogo general. */
  cat: string | null;
  sub: string | null;
  pagina: number;
  paginas: number;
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
export default function Catalogo({ productos, indice, raices, info, cat, sub, pagina, paginas }: Props) {
  const horneado = useMemo(
    () => ({ productos, indice, paginas, raices }),
    [productos, indice, paginas, raices],
  );
  const { datos: vivo } = useEnVivo(horneado, async () => {
    const [todos, categorias] = await Promise.all([fetchProductosCompletos(), fetchCategorias()]);
    const raicesVivas = raicesConProductos(categorias, todos).map(({ slug, nombre }) => ({ slug, nombre }));
    const listado =
      cat === null ? listadoGeneral(todos) : listadosDe(categorias, todos).find((l) => l.cat === cat && l.sub === sub);
    // ⚠️ Sin listado, la categoría se quedó SIN productos (listadosDe no devuelve las
    // vacías). Se muestra vacía, NO lo horneado: conservarlo seguiría mostrando un
    // producto que el dueño acaba de apagar, que es justo lo que esto viene a arreglar.
    // Una caída de la API es otra cosa: ahí el fetch lanza y se conserva lo horneado.
    if (!listado) return { productos: [], indice: [], paginas: 1, raices: raicesVivas };
    return { ...vistaDeListado(listado.productos, pagina), paginas: listado.paginas, raices: raicesVivas };
  });

  // El primer render (servidor Y cliente) usa el estado por defecto: así el HTML hidrata
  // sin discrepancias. La URL se aplica justo después, en el efecto.
  const [estado, setEstado] = useState<EstadoCatalogo>(ESTADO_INICIAL);
  const [pag, setPag] = useState(1);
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
    setPag(hayBusqueda(restaurado) ? paginaDesdeUrl(window.location.search) : 1);
    setListo(true);
  }, []);

  // La búsqueda se aplica mientras se escribe: el índice ya está en memoria.
  const resultados = useMemo(() => (activo ? aplicar(vivo.indice, estado) : []), [activo, vivo.indice, estado]);
  const totalResultados = totalDePaginas(resultados.length);
  // Si la página guardada en el enlace ya no existe (el catálogo cambió), se acota.
  const pagCliente = Math.min(pag, totalResultados);

  // La URL refleja SIEMPRE lo que se ve. Solo después de restaurar (regla 1).
  useEffect(() => {
    if (!listo) return;
    const nueva = conPagina(sincronizarUrl(window.location.href, estado), activo ? pagCliente : 1);
    // ⚠️ Se REUSA `window.history.state`, nunca `null`. En esa entrada vive el estado del
    // router de `astro:transitions` (`{index, scrollX, scrollY}`), y su `onPopState`
    // arranca con `if (ev.state === null) return`: pisarlo con `null` deja la entrada
    // muda, así que al tocar ATRÁS la barra de direcciones cambia y la pantalla NO.
    if (nueva !== window.location.href) window.history.replaceState(window.history.state, '', nueva);
  }, [estado, listo, activo, pagCliente]);

  const buscar = useCallback((q: string) => {
    setEstado((e) => ({ ...e, q }));
    setPag(1); // otra búsqueda, otro resultado: se vuelve a la primera
  }, []);
  const cambiarVista = useCallback((vista: string) => {
    setEstado((e) => ({ ...e, vista: vista as Vista }));
    setPag(1);
  }, []);
  const limpiarBusqueda = useCallback(() => buscar(''), [buscar]);
  const verTodos = useCallback(() => cambiarVista('destacados'), [cambiarVista]);
  const irAPagina = useCallback((n: number) => {
    setPag(n);
    document.getElementById('shopGrid')?.scrollIntoView({ block: 'start' });
  }, []);

  const total = activo ? resultados.length : vivo.indice.length;
  const visiblesCliente = activo ? paginaDe(resultados, pagCliente) : [];
  // Sin resultados con un filtro puesto: ¿lo vacía el FILTRO o la búsqueda? Si el filtro
  // solo ya no encuentra nada, se dice eso y «Ver todos» lo quita; si el filtro sí tiene
  // productos y lo que no aparece es lo escrito, se ofrece limpiar la búsqueda (quitar el
  // filtro no la arreglaría).
  const filtroVacio = esFiltro(estado.vista) && filtrarPorAtributo(vivo.indice, estado.vista).length === 0;
  // En una subcategoría el chip activo es su madre (`cat`). En «Sin categoría» no hay
  // chip propio (no es una categoría del negocio), así que no se marca ninguno.
  // ⚠️ `aria-current="page"` solo cuando el chip lleva a ESTA misma página (la 1 de la
  // categoría raíz o del general). En `/…/pagina/2/` o en una subcategoría el chip apunta a
  // otra URL: ahí es `"true"` («el actual del conjunto»), no «esta página».
  const marca = pagina === 1 && sub === null ? 'page' : 'true';
  const chips = [{ ruta: RUTA_GENERAL, nombre: 'Todas', activo: cat === null }].concat(
    vivo.raices.map((r) => ({ ruta: rutaDeCategoria(r.slug), nombre: r.nombre, activo: r.slug === cat })),
  );
  // El refresco puede dejar la página estática sin nada: el listado quedó vacío, o esta
  // página N ya no existe porque el catálogo se achicó. Una grilla vacía muda no dice nada.
  const sinProductos = vivo.indice.length === 0;
  const paginaQueNoExiste = !sinProductos && vivo.productos.length === 0;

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

        <div className="shop-categorias">
          <span className="shop-rotulo" id="rotulo-categorias">
            Elige tu categoría
          </span>
          {/* En ≤560px la fila NO salta de línea: se desliza, sin barra, como el carrusel.
              `aria-labelledby` hace que el lector de pantalla anuncie el rótulo visible. */}
          <nav className="chip-row" aria-labelledby="rotulo-categorias">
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

      {/* El contador y el selector en UNA fila (2026-11-27). Antes el selector era un
          bloque a ancho completo en la barra y el contador, otra fila debajo. */}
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
      ) : !activo && paginaQueNoExiste ? (
        <div className="shop-state" id="shopGrid">
          <strong>Esta página del catálogo ya no existe.</strong>
          <Button asChild className="mt-3.5 h-10 px-[18px]">
            <a href={rutaDePagina(cat, sub, 1)}>Ir a la página 1</a>
          </Button>
        </div>
      ) : !activo ? (
        <>
          <div
            ref={marcarSalida}
            className={`grid shop-grid${yaEntro.current ? '' : ' entrada-grid'}`}
            id="shopGrid"
          >
            {vivo.productos.map((p, i) => (
              <TarjetaProducto key={p.id} producto={p} tasa={info.rate} prioridad={i < COLUMNAS_PRIMERA_FILA} />
            ))}
          </div>
          <Paginacion actual={pagina} total={vivo.paginas} cat={cat} sub={sub} />
        </>
      ) : resultados.length > 0 ? (
        <>
          <div className="grid shop-grid" id="shopGrid">
            {visiblesCliente.map((e) => (
              <TarjetaIndice key={e.id} entrada={e} tasa={info.rate} />
            ))}
          </div>
          <Paginacion actual={pagCliente} total={totalResultados} cat={cat} sub={sub} onIr={irAPagina} />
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
