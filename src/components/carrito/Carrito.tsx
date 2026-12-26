// Cajón del carrito → WhatsApp. Isla global (montada en Base), presente en todas las
// páginas. Abre cuando se hace clic en cualquier `[data-bl="cart-open"]` (el botón del
// header), y mantiene la insignia `[data-bl="cart-count"]` al día.
//
// ⚠️ **EL PEDIDO YA NO SE REGISTRA EN LA BANDEJA** (2026-11-11, decisión del dueño).
// Antes este cajón pedía nombre y WhatsApp, hacía `POST /public/store/orders` y recién
// entonces ofrecía el botón. Ahora va DIRECTO a WhatsApp: sin formulario y sin escribir
// nada en el servidor. Lo que se gana es el paso que se saca en el momento exacto de la
// compra, que es donde se pierden las ventas. Lo que se pierde va dicho acá, para que no
// lo descubra alguien dentro de seis meses:
//  - un pedido que no se termina de mandar por WhatsApp **no deja ningún rastro**;
//  - el pedido ya no nace con `originChannel: STORE`, así que la atribución por campaña
//    hay que ponerla a mano al crearlo en el panel;
//  - el total del mensaje lo calcula ESTA pantalla y el servidor ya no lo recalcula, así
//    que una regla de precio que falte acá se le manda al cliente **por escrito**.
//
// `lib/api-escritura.ts` y los helpers del pedido (`itemsParaPedido`, `validarContacto`)
// se dejan en el repo A PROPÓSITO: el endpoint sigue vivo y la bandeja sigue en el panel,
// así que volver atrás es un import. No son código muerto por descuido.
//
// Reglas que NO hay que romper:
//  1. **El carrito NO se vacía solo.** Sin copia en el servidor, vaciarlo sobre un mensaje
//     que capaz no se envió es perder el pedido entero. Se vacía quitando renglones.
//  2. Sin el WhatsApp del negocio no hay enlace: **se dice**, no se esconde el botón. Y
//     mientras la info viaja se dice que está en camino, que no es lo mismo que faltar.
import { useEffect, useRef, useState } from 'react';
import Foto from '@/components/ui/Foto';
import { ANCHO_DE_MINIATURA } from '@/lib/foto-url';
import Cantidad from '@/components/ui/Cantidad';
import PreguntaNombres from '@/components/ficha/PreguntaNombres';
import { pideNombresLaSeleccion } from '@/lib/restricciones';
import {
  contar,
  fijarCantidad,
  fijarMismosNombres,
  leer,
  quitar,
  claveDe,
  EVENTO_ABRIR_CARRITO,
  type ItemCarrito,
} from '@/lib/carrito';
import { fetchInfo, fetchProductos, type InfoApi } from '@/lib/api';
import { revisarCampos } from '@/lib/campos';
import { irACompletar } from '@/lib/completar';
import type { ProductoVitrina } from '@/lib/producto';
import {
  describirOpciones,
  formatoMonto,
  mensajePedido,
  precioRenglon,
  problemasDelPedido,
  totalPedido,
  unidadesPorProducto,
} from '@/lib/pedido';
import { equivalenteEnMoneda, totalRenglon, tramoAplicable } from '@/lib/precio';
import { usePanelAbierto } from '@/lib/panel-abierto';
import { urlWhatsapp } from '@/lib/telefono';

/**
 * El renglón como lo ve HOY el catálogo. Lo guardado no sabe qué configuró el dueño
 * después: una nota que ahora es obligatoria, campos nuevos, un color que se quitó o la
 * foto apagada. Sin el producto (no contestó o no está) vale lo guardado.
 */
function alDia(i: ItemCarrito, p: ProductoVitrina | undefined): ItemCarrito {
  if (!p) return i;
  const hoy: ItemCarrito = { ...i, notaObligatoria: p.custom && p.customRequired };
  if (!p.customPhoto) {
    delete hoy.customImageKey;
    delete hoy.customImageUrl;
  }
  if (!p.custom || !p.customFields.length) return hoy;
  const valores = Object.fromEntries((i.campos ?? []).map((c) => [c.id, c.valor]));
  const { errores, datos } = revisarCampos(p.customFields, i.opts, valores);
  const faltan = p.customFields.filter((c) => errores[c.id]).map((c) => c.label);
  return { ...hoy, notaObligatoria: false, campos: datos, ...(faltan.length ? { faltan } : {}) };
}

// Último número pintado; null = aún no se pintó nada (la primera carga no festeja).
let ultimoConteo: number | null = null;

function sincronizarInsignia() {
  const n = contar();
  const sube = ultimoConteo !== null && n > ultimoConteo;
  ultimoConteo = n;
  document.querySelectorAll<HTMLElement>('[data-bl="cart-count"]').forEach((el) => {
    el.textContent = String(n);
    el.hidden = n === 0;
    // Se toca la clase SOLO si el número sube: un evento que no sube no corta el pulso.
    if (sube) {
      // La clase se saca al terminar la animación: dejarla puesta es estado colgado (y
      // deja a los `@keyframes` como la fuente de verdad de si está pulsando o no). El
      // listener se engancha UNA vez por elemento, no una por pulso, para no apilar
      // listeners pendientes en la insignia.
      if (!el.dataset.blPulsoLimpio) {
        el.dataset.blPulsoLimpio = '1';
        // Se filtra por nombre: sin eso, CUALQUIER animación que termine en la insignia
        // le saca la clase a mitad del pulso. Hoy no hay otra, pero la habrá.
        el.addEventListener('animationend', (e) => {
          if (e.animationName === 'cart-pulso') el.classList.remove('cart-count--pulso');
        });
      }
      el.classList.remove('cart-count--pulso');
      void el.offsetWidth; // reinicia la animación si se agrega seguido
      el.classList.add('cart-count--pulso');
    }
  });
}

export default function Carrito() {
  const [abierto, setAbierto] = useState(false);
  const [guardados, setItems] = useState<ItemCarrito[]>([]);
  // Los productos como están HOY (enlace → producto). `null` = todavía se está preguntando;
  // vacío = no contestó, y vale lo guardado.
  const [catalogo, setCatalogo] = useState<Map<string, ProductoVitrina> | null>(new Map());
  const [info, setInfo] = useState<InfoApi | null>(null);
  // Distingue "la info todavía viaja" de "la info llegó y no trae WhatsApp". Sin esto,
  // el primer render tras abrir el cajón diría que falta el teléfono del negocio.
  const [infoListo, setInfoListo] = useState(false);

  const cajon = useRef<HTMLElement>(null);
  usePanelAbierto(abierto, cajon);

  const refrescar = () => setItems(leer());

  useEffect(() => {
    refrescar();
    sincronizarInsignia();
    const onChange = () => {
      refrescar();
      sincronizarInsignia();
    };
    const onClickDoc = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (target.closest('[data-bl="cart-open"]')) {
        e.preventDefault();
        abrir();
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setAbierto(false);
    };
    window.addEventListener('cart:change', onChange);
    // Segunda puerta al cajon, para quien no tiene un `[data-bl="cart-open"]` a mano:
    // el aviso flotante de "agregado" vive en un portal, fuera del arbol de la ficha.
    window.addEventListener(EVENTO_ABRIR_CARRITO, abrir);
    document.addEventListener('click', onClickDoc);
    document.addEventListener('keydown', onKey);
    // ⚠️ La insignia es HTML ESTÁTICO del Header (`[data-bl="cart-count"]`), no parte de
    // esta isla. Con transiciones de vista el <body> se reemplaza y ese <span> vuelve a
    // llegar oculto y en cero: el pedido sigue intacto en localStorage, pero la pantalla
    // miente y el cliente cree que perdió lo que eligió. Se repinta en cada navegación.
    document.addEventListener('astro:page-load', sincronizarInsignia);
    return () => {
      window.removeEventListener('cart:change', onChange);
      window.removeEventListener(EVENTO_ABRIR_CARRITO, abrir);
      document.removeEventListener('click', onClickDoc);
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('astro:page-load', sincronizarInsignia);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const abrir = () => {
    refrescar();
    setAbierto(true);
    // La info (teléfono, tasa, nombre) arma el mensaje de WhatsApp: se trae perezosamente
    // al abrir. Si falló, se vuelve a intentar al reabrir — puede haber sido un corte.
    if (!info) {
      setInfoListo(false);
      fetchInfo()
        .then(setInfo)
        .catch(() => setInfo(null))
        .finally(() => setInfoListo(true));
    }
    // ⚠️ El carrito vive en el navegador: un renglón de ayer no sabe que el dueño marcó hoy
    // «Personalización obligatoria» o le puso campos. Se pregunta al abrir, en UNA petición
    // y solo si hay algo en el pedido. Si no contesta no se frena: sería perder una venta
    // buena por un corte.
    if (leer().length) {
      setCatalogo(null);
      fetchProductos()
        .then((ps) => setCatalogo(new Map(ps.map((p) => [p.id, p]))))
        .catch(() => setCatalogo(new Map()));
    } else {
      setCatalogo(new Map());
    }
  };

  // ⚠️ Cerrar NO vacía el carrito: ver la regla 1 del encabezado.
  const cerrar = () => setAbierto(false);

  // ⚠️ **Bajar de la cantidad mínima ya NO borra el renglón** (2026-11-11). Lo hacía
  // `bajar()`, que desapareció con el selector compartido: ahora `−` se apaga en el
  // mínimo y para sacar algo está «Quitar», que está al lado. Perder un renglón por
  // tocar `−` una vez de más era fácil y no tenía deshacer.
  const items = guardados.map((i) => alDia(i, catalogo?.get(i.id)));
  const total = totalPedido(items);
  const unidades = unidadesPorProducto(items);
  // El nombre ya no se pide: en WhatsApp el cliente llega con el suyo y pedirlo acá era
  // un campo más entre el cliente y la compra.
  // ⚠️ Se valida ANTES de armar el enlace: con un renglón roto no se manda nada y se dice
  // cuál corregir, en vez de abrir WhatsApp con un mensaje absurdo.
  const problemas = problemasDelPedido(items);
  const urlWa =
    info?.whatsappPhone && catalogo && items.length && !problemas.length
      ? urlWhatsapp(info.whatsappPhone, mensajePedido({ items, info }))
      : null;

  const mostrarPie = items.length > 0;

  return (
    <>
      <div
        className={`cart-overlay${abierto ? ' open' : ''}`}
        onClick={cerrar}
        aria-hidden="true"
      />
      {/* `inert`: cerrado sigue en el HTML, y sin esto el Tab entraba a sus botones. */}
      <aside
        ref={cajon}
        className={`cart-drawer${abierto ? ' open' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-label="Carrito"
        aria-hidden={!abierto}
        inert={!abierto}
      >
        <div className="cart-head">
          <strong className="cart-title">Tu pedido</strong>
          <button className="cart-x" type="button" onClick={cerrar} aria-label="cerrar">
            ✕
          </button>
        </div>

        <div className="cart-items">
          {items.length === 0 ? (
            <div className="cart-empty">
              <p className="dim">Todavía no has agregado nada a tu pedido.</p>
              {/* Un carrito vacío sin salida es un callejón: el visitante cierra el
                  cajón y se queda donde estaba. */}
              <a className="cart-seguir" href="/tienda/">
                Seguir comprando
              </a>
            </div>
          ) : (
            items.map((i, n) => {
              // La clave es la del renglón GUARDADO: `alDia` puede cambiar sus datos y con la
              // otra «Quitar» no encontraría nada.
              const guardado = guardados[n];
              const clave = claveDe(guardado);
              const detalle = describirOpciones(i.opts);
              const delProducto = unidades.get(i.id) ?? i.qty;
              const unitario = precioRenglon(i, delProducto);
              // El precio bajó por las unidades de OTROS renglones: se dice, o un renglón
              // de 1 a precio de 10 parece un error.
              const tramoCompartido =
                delProducto > i.qty && tramoAplicable(delProducto, i.priceTiers) !== null;
              return (
                <div className="cart-row" key={clave}>
                  {i.imagen ? (
                    <Foto className="cart-thumb" src={i.imagen.url} alt="" ancho={ANCHO_DE_MINIATURA} />
                  ) : (
                    <div className="ph cart-thumb" data-label="sin foto" />
                  )}
                  <div className="cart-row-body">
                    <div className="cart-row-name">{i.nombre ?? i.id}</div>
                    {detalle && <div className="dim cart-row-opts">{detalle}</div>}
                    {i.campos?.map((c) => (
                      <div className="dim cart-row-opts" key={c.id}>
                        {c.campo}: {c.valor}
                      </div>
                    ))}
                    {i.customNote && (
                      <div className="dim cart-row-opts">
                        {i.faltan ? 'Nota anterior' : 'Nota'}: {i.customNote}
                      </div>
                    )}
                    {i.faltan && (
                      <button
                        className="cart-completar"
                        type="button"
                        aria-label={`Completar datos de ${i.nombre ?? 'este producto'}`}
                        onClick={() => irACompletar(guardado)}
                      >
                        Completar datos
                      </button>
                    )}
                    {/* El unitario YA trae el mayoreo y los recargos; el subtotal es
                        lo que ese renglón suma al total. Antes solo estaba el unitario,
                        así que con 10 unidades no había forma de ver cuánto pesaba. */}
                    <div className="cart-row-price">
                      <strong>${formatoMonto(totalRenglon(unitario, i.qty))}</strong>
                      {/* Con una sola unidad repetiría el mismo número. */}
                      {(i.qty > 1 || tramoCompartido) && (
                        <span className="dim cart-row-unit"> · ${formatoMonto(unitario)} c/u</span>
                      )}
                    </div>
                    {tramoCompartido && (
                      <div className="dim cart-row-opts">Precio por {delProducto} unidades en total</div>
                    )}
                    {/* ⚠️ «Quitar» va FUERA del `.qty`, y no es cosmético: adentro perdía
                        por especificidad contra `.qty button` y heredaba su `width: 32px`
                        y su borde redondo, así que el recuadro amarillo del hover no
                        envolvía la palabra —la «Q» quedaba afuera— y el botón era más
                        alto que − y +. */}
                    {i.qty > 1 && i.customNote && pideNombresLaSeleccion(i.opts) && (
                      <PreguntaNombres
                        cantidad={i.qty}
                        valor={i.mismosNombres}
                        onCambiar={(mismos) => fijarMismosNombres(clave, mismos)}
                      />
                    )}
                    <div className="cart-row-qty">
                      <Cantidad
                        valor={i.qty}
                        minimo={i.minQty ?? 1}
                        onCambiar={(n) => fijarCantidad(clave, n)}
                        etiqueta={`Cantidad de ${i.nombre ?? 'este producto'}`}
                      />
                      <button className="cart-del" type="button" onClick={() => quitar(clave)}>
                        Quitar
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {mostrarPie && (
          <div className="cart-foot">
            <div className="cart-total">
              <span className="dim">Total</span>
              <span className="cart-total-val">
                ${formatoMonto(total)} BCV
                {equivalenteEnMoneda(total, info?.rate) && (
                  <span className="price-alt">
                    ≈ {equivalenteEnMoneda(total, info?.rate)} {info?.rate?.currencyCode}
                  </span>
                )}
              </span>
            </div>

            {problemas.length ? (
              <div className="cart-wa-falta" role="alert">
                {problemas.map((p) => (
                  <p key={p.renglon + p.texto}>{p.texto}</p>
                ))}
              </div>
            ) : urlWa ? (
              <a className="btn-wa" href={urlWa} target="_blank" rel="noopener noreferrer">
                Pedir por WhatsApp
              </a>
            ) : infoListo && catalogo ? (
              <p className="dim cart-wa-falta">Falta el WhatsApp del negocio para armar el enlace.</p>
            ) : (
              <p className="dim cart-wa-falta">Preparando el enlace de WhatsApp…</p>
            )}

            <p className="dim cart-foot-nota">
              Se abre WhatsApp con tu pedido escrito. Ahí coordinamos el pago y la entrega.
            </p>
          </div>
        )}
      </aside>
    </>
  );
}
