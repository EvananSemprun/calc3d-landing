// Ficha de producto (isla). Astro la renderiza en el build (su estado inicial queda
// en el HTML, para SEO) y la hidrata para lo interactivo: elegir opciones, cambiar la
// foto por color, ajustar la cantidad y agregar al pedido (con personalización).
//
// El unitario que se guarda en el carrito es base + recargos de opción, SIN el tramo
// por cantidad: el carrito aplica el tramo con la cantidad actual del renglón. Guardarlo
// ya con descuento lo aplicaría dos veces.
import { useEffect, useMemo, useRef, useState } from 'react';
import Galeria from './Galeria';
import Opciones from './Opciones';
import Cantidad from '@/components/ui/Cantidad';
import PreguntaNombres from './PreguntaNombres';
import CamposDePersonalizacion from './CamposDePersonalizacion';
import Personalizacion from './Personalizacion';
import { Badge } from '@/components/ui/badge';
import { useCruce } from '@/components/ui/Cruce';
import { INSIGNIA_AHORRO, INSIGNIA_NUEVO } from '@/components/catalogo/insignias';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import { camposQueSePiden, revisarCampos } from '@/lib/campos';
import { abrirCarrito, agregar as agregarAlCarrito, reemplazar, type EntradaCarrito } from '@/lib/carrito';
import { renglonACompletar, terminarDeCompletar } from '@/lib/completar';
import { hechosDeFicha, precioBaseConOpciones, seleccionInicial } from '@/lib/ficha';
import {
  cantidadDeNombres,
  corregirSeleccion,
  nombresPedidos,
  problemaDeNombres,
  restriccionDeMedida,
} from '@/lib/restricciones';
import { fotosDeOpcion } from '@/lib/galeria';
import {
  descuentoDeTramo,
  equivalenteEnMoneda,
  precioConTramos,
  totalRenglon,
  tramoAplicable,
} from '@/lib/precio';
import { diasDeEntrega, textoDeEntregaElegida } from '@/lib/entrega';
import { textoDeMinimo } from '@/lib/producto';
import { pedirUrlDeFoto } from '@/lib/subir-foto';
import type { InfoApi } from '@/lib/api';
import type { ProductoVitrina } from '@/lib/producto';

interface Props {
  producto: ProductoVitrina;
  info: InfoApi;
}

type Tramo = { minQty: number; discountPct?: number; unitPriceUsd?: number };

/** El ahorro de un tramo en puntos enteros (17), o `null` si no se puede derivar o no
 *  descuenta: mejor no decir nada que mostrar un porcentaje inventado.
 *
 *  ⚠️ Lo usan la TABLA («−17%») y la INSIGNIA del unitario («Ahorras 17 %»). Un solo
 *  cálculo para las dos, o el día que cambie la regla dirían números distintos. */
function puntosDeAhorro(precioLista: number, tramo: Tramo): number | null {
  const d = descuentoDeTramo(precioLista, tramo);
  return d == null || d <= 0 ? null : Math.round(d * 100);
}

/** "−17%" al lado del tramo. */
function textoDeDescuento(precioLista: number, tramo: Tramo) {
  const n = puntosDeAhorro(precioLista, tramo);
  return n == null ? '' : `−${n}%`;
}

export default function Ficha({ producto: p, info }: Props) {
  // Se llegó desde «Completar datos» del carrito: arranca con lo que ese renglón ya tenía
  // y, al guardar, lo reemplaza.
  const [completando, setCompletando] = useState(() => renglonACompletar(p.id));
  const avisoDeCompletar = useRef<HTMLDivElement>(null);
  useEffect(() => avisoDeCompletar.current?.scrollIntoView?.({ block: 'start' }), []);
  const [elegido, setElegido] = useState<Record<string, string | undefined>>(() => {
    const inicial: Record<string, string | undefined> = seleccionInicial(p);
    for (const g of p.optionGroups) {
      const previa = completando?.item.opts[g.name];
      if (previa && g.options.some((o) => o.value === previa)) inicial[g.name] = previa;
    }
    return inicial;
  });
  const [cantidad, setCantidad] = useState(() =>
    Math.max(completando?.item.qty ?? 1, p.minQty || 1),
  );
  const [fotoActiva, setFotoActiva] = useState(0);
  const [nota, setNota] = useState('');
  // ¿Los mismos nombres para todas las unidades? Solo se pregunta con cantidad > 1.
  const [mismosNombres, setMismosNombres] = useState<boolean | undefined>(undefined);
  const [foto, setFoto] = useState<File | null>(null);
  const [subiendo, setSubiendo] = useState(false);
  const [agregado, setAgregado] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Se intentó agregar con la personalización obligatoria sin escribir. El aviso sale al
  // intentar y no antes: un cuadro que regaña recién abierto se lee como un error.
  const [intentoSinNota, setIntentoSinNota] = useState(false);
  // Campos propios del producto (en lugar del cuadro). Con ellos no cuentan ni la nota
  // obligatoria ni los nombres: cada campo dice lo suyo.
  const conCampos = p.custom && p.customFields.length > 0;
  const [valores, setValores] = useState<Record<string, string>>(() =>
    Object.fromEntries((completando?.item.campos ?? []).map((c) => [c.id, c.valor])),
  );
  const [intentoSinDatos, setIntentoSinDatos] = useState(false);
  const cajaDeCampos = useRef<HTMLDivElement>(null);
  const preguntaMismos = useRef<HTMLDivElement>(null);
  const camposPedidos = conCampos ? camposQueSePiden(p.customFields, elegido) : [];
  const revision = revisarCampos(camposPedidos, elegido, valores);
  const primeroConError = camposPedidos.findIndex((c) => revision.errores[c.id]);
  const conFoto = info.storageReady && p.customPhoto;
  const cuadroNota = useRef<HTMLTextAreaElement>(null);
  const temporizador = useRef<ReturnType<typeof setTimeout>>(undefined);

  const grupoFoto = useMemo(() => p.optionGroups.find((g) => g.drivesPhoto), [p.optionGroups]);
  const fotos = useMemo(() => fotosDeOpcion(p, elegido), [p, elegido]);

  // Opciones que exigen una medida mínima de otro grupo (ver `lib/restricciones.ts`).
  // Con `null` —todo el resto del catálogo— acá no cambia nada.
  const restriccion = useMemo(
    () => restriccionDeMedida(p.optionGroups, elegido),
    [p.optionGroups, elegido],
  );
  // ⚠️ El aviso se guarda al ELEGIR, no se deriva del estado: una vez corregido el tamaño,
  // la restricción ya está satisfecha y un aviso derivado desaparecería en el mismo
  // instante en que el precio sube. Justo cuando hay que explicarlo.
  const [avisoMedida, setAvisoMedida] = useState<string | null>(null);

  // ¿Este producto pide nombres? Sale de la etiqueta de lo elegido, no de su slug.
  // `undefined` = no pide (todo el resto del catálogo); `null` = pide, sin tope declarado.
  const pideNombres = useMemo(
    () =>
      !conCampos &&
      p.optionGroups.some((g) => g.options.some((o) => cantidadDeNombres(o.value) !== null)),
    [p.optionGroups, conCampos],
  );
  const maximoDeNombres = pideNombres ? nombresPedidos(p.optionGroups, elegido) : undefined;
  const problemaNombres =
    maximoDeNombres === undefined ? null : problemaDeNombres(nota, maximoDeNombres);

  // La casilla «Personalización obligatoria» del panel. Si el producto pide NOMBRES manda
  // esa regla, que ya es obligatoria y además controla cuántos.
  const exigeNota = p.custom && p.customRequired && !conCampos;
  const faltaNota = exigeNota && !pideNombres && !nota.trim();

  // Pide nombres y más de una unidad: hay que aclarar a cuántas valen. Sin respuesta, o con
  // «No» (que se resuelve pidiendo de a una), no se agrega.
  const preguntarMismos = pideNombres && cantidad > 1;
  const faltaAclararNombres = preguntarMismos && mismosNombres !== true;

  const precioBase = precioBaseConOpciones(p, elegido);
  // Lo que aportan las opciones elegidas. Va APARTE porque un tramo por precio fijo
  // reemplaza al precio de lista y el recargo se cobra encima: sin esto, la ficha
  // mostraría menos de lo que el servidor cobra.
  const recargo = precioBase - p.price;
  const precioUnit = precioConTramos(precioBase, cantidad, p.priceTiers, recargo);
  const equivalente = equivalenteEnMoneda(precioUnit, info.rate);
  // Lo que va a pagar por lo que tiene elegido AHORA: es el precio grande.
  const total = totalRenglon(precioUnit, cantidad);
  const equivalenteTotal = equivalenteEnMoneda(total, info.rate);

  // El cruce del refresco en vivo (ver `ui/Cruce.tsx`).
  // ⚠️ **El valor que lo dispara es `p.price`, NO el número que se pinta.** Lo de
  // pantalla es el total de lo que se está por pedir y se mueve cada vez que el visitante
  // toca `+` o elige otra opción: fundirlo ahí convertiría el contador en un parpadeo, y
  // cinco clics seguidos en un tartamudeo. Lo que cruza es lo que cambió SIN que el
  // visitante lo pidiera, o sea el precio que el dueño corrigió desde el panel.
  const crucePrecio = useCruce(p.price);
  const cruceInsignia = useCruce(p.badge);

  const elegir = (grupo: string, valor: string) => {
    setAvisoMedida(null);
    setElegido((prev) => {
      const pedido = { ...prev, [grupo]: valor };
      // Una opción puede exigir una medida mínima de otro grupo («7 nombres · desde
      // 18 cm»). Si lo elegido deja de alcanzar, se sube a la permitida más barata.
      const corregido = corregirSeleccion(p.optionGroups, pedido);
      if (corregido !== pedido) {
        const r = restriccionDeMedida(p.optionGroups, pedido);
        // ⚠️ Esa corrección SUBE el precio sin que el visitante lo haya pedido, así que
        // se dice. Un número que cambia solo es el mismo bug al revés.
        if (r) {
          setAvisoMedida(
            `${r.porque}: cambiamos el ${r.grupo.toLowerCase()} a ${corregido[r.grupo]}.`,
          );
        }
      }
      return corregido;
    });
    // Si cambió el color del grupo que define la foto, se vuelve a la primera foto
    // para no quedar en una miniatura que la nueva opción no tiene.
    if (grupoFoto && grupoFoto.name === grupo) setFotoActiva(0);
  };

  const agregar = async () => {
    if (subiendo) return;
    setError(null);
    // Antes de subir la foto: una foto no reemplaza lo escrito.
    if (faltaNota) {
      setIntentoSinNota(true);
      cuadroNota.current?.focus();
      return;
    }
    // Sin los nombres la pieza no se puede fabricar. El botón está prendido y lo dice al
    // tocarlo (2026-12-26): apagado de entrada, obligaba a regañar a quien recién llegaba.
    if (problemaNombres !== null) {
      setIntentoSinNota(true);
      cuadroNota.current?.focus();
      return;
    }
    if (faltaAclararNombres) {
      setError(
        mismosNombres === false
          ? 'Para nombres distintos, deja la cantidad en 1 y agrégalas una por una.'
          : 'Dinos si los nombres son los mismos para todas las unidades.',
      );
      preguntaMismos.current?.querySelector('input')?.focus();
      return;
    }
    if (primeroConError !== -1) {
      setIntentoSinDatos(true);
      cajaDeCampos.current
        ?.querySelectorAll('.pdp-campo')
        [primeroConError]?.querySelector<HTMLElement>('input, select, [role="combobox"]')
        ?.focus();
      return;
    }
    const extra: Pick<
      EntradaCarrito,
      'customNote' | 'campos' | 'customImageKey' | 'customImageUrl'
    > = conCampos ? { campos: revision.datos } : { customNote: nota.trim() || undefined };
    try {
      if (foto && conFoto) {
        setSubiendo(true);
        const subida = await pedirUrlDeFoto(foto, p.id);
        extra.customImageKey = subida.key;
        extra.customImageUrl = subida.url;
      } else if (completando && conFoto) {
        extra.customImageKey = completando.item.customImageKey;
        extra.customImageUrl = completando.item.customImageUrl;
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo subir la foto.');
      setSubiendo(false);
      return;
    }
    setSubiendo(false);

    // Solo las opciones realmente elegidas (sin undefined) definen el renglón.
    const opts: Record<string, string> = {};
    for (const [k, v] of Object.entries(elegido)) if (v) opts[k] = v;

    const entrada: EntradaCarrito = {
      id: p.id,
      qty: cantidad,
      opts,
      unit: precioBase,
      recargo,
      nombre: p.name,
      // La foto de la VARIANTE, no la del producto: el carrito mostraba el verde
      // aunque el visitante hubiera elegido el rojo. Misma función que la galería, para
      // que no haya dos reglas de qué foto corresponde.
      imagen: fotosDeOpcion(p, elegido)[0] ?? p.image,
      priceTiers: p.priceTiers,
      minQty: p.minQty,
      ...extra,
      ...(exigeNota ? { notaObligatoria: true } : {}),
      ...(preguntarMismos && nota.trim() ? { mismosNombres: true } : {}),
    };
    if (completando) {
      reemplazar(completando.clave, entrada);
      terminarDeCompletar();
      setCompletando(null);
      setCantidad(p.minQty || 1);
    } else {
      agregarAlCarrito(entrada);
    }

    // Agregado: se limpia la personalización para el próximo renglón.
    setNota('');
    setIntentoSinNota(false);
    setValores({});
    setIntentoSinDatos(false);
    setMismosNombres(undefined);
    setFoto(null);
    setAgregado(true);
    clearTimeout(temporizador.current);
    temporizador.current = setTimeout(() => setAgregado(false), 1800);

    // El aviso es flotante (sonner) y lleva el camino al pedido. NO se abre el cajón
    // solo: el visitante que está armando un pedido de varias piezas tendría que
    // cerrarlo en cada una.
    toast.success(completando ? 'Pedido actualizado' : 'Agregado a tu pedido', {
      description: `${cantidad} × ${p.name}`,
      action: { label: 'Ver pedido', onClick: abrirCarrito },
    });
  };

  // La barra de compra del teléfono sale cuando el botón de la ficha NO está a la vista.
  const compra = useRef<HTMLDivElement>(null);
  const [compraALaVista, setCompraALaVista] = useState(true);
  useEffect(() => {
    if (!compra.current || typeof IntersectionObserver === 'undefined') return;
    const o = new IntersectionObserver((e) => setCompraALaVista(e.at(-1)?.isIntersecting ?? true));
    o.observe(compra.current);
    return () => o.disconnect();
  }, []);
  // Un solo botón, en la ficha y en la barra: dicen y hacen lo mismo.
  const botonDeAgregar = (
    <Button
      type="button"
      className="h-11 px-6"
      onClick={agregar}
      disabled={subiendo}
    >
      {subiendo ? 'Subiendo foto…' : agregado ? 'Agregado ✓' : completando ? 'Guardar en el pedido' : 'Agregar al pedido'}
    </Button>
  );

  const insignias = [
    p.badge && (
      <Badge key="badge" {...cruceInsignia}>
        {p.badge}
      </Badge>
    ),
    // La automatica va junto a la del dueno, con SU color: las dos pueden salir a la vez
    // y con el mismo tono no se distinguiria cual dice el y cual dice el sistema.
    p.nuevo && (
      <Badge key="nuevo" className={INSIGNIA_NUEVO}>
        Nuevo
      </Badge>
    ),
    p.custom && (
      <Badge key="custom" variant="secondary">
        Personalizable
      </Badge>
    ),
    p.kind === 'SERVICE' && (
      <Badge key="service" variant="secondary">
        Servicio
      </Badge>
    ),
  ].filter(Boolean);

  // El plazo SIGUE a lo elegido: una opción puede traer sus propios días. Por eso los
  // hechos se arman acá y no con `hechosDeFicha`, que es para el HTML horneado y no
  // sabe qué eligió el visitante.
  const dias = diasDeEntrega(p, elegido);
  const hechos = [p.catLabel || '', textoDeEntregaElegida(dias) ?? '', textoDeMinimo(p) ?? ''].filter(
    Boolean,
  );
  const tramo = tramoAplicable(cantidad, p.priceTiers);
  // Con precio por cantidad el unitario se muestra siempre; sin él, con una sola unidad
  // repetiría el precio grande.
  const conTramos = p.priceTiers.length > 0;
  const ahorro = tramo ? puntosDeAhorro(p.price, tramo) : null;

  return (
    <div className="pdp">
      <Galeria fotos={fotos} activa={fotoActiva} onElegir={setFotoActiva} nombre={p.name} />

      <div className="pdp-info">
        {insignias.length > 0 && <div className="pdp-badges">{insignias}</div>}
        <h1 className="h2">{p.name}</h1>
        {hechos.length > 0 && (
          <div className="pdp-facts">
            {hechos.map((h, i) => (
              <span key={h}>
                {i > 0 && <span className="dim">·</span>} {h}
              </span>
            ))}
          </div>
        )}

        {/*
          El precio grande es el TOTAL de lo que se está por pedir: cantidad, recargos de
          las opciones y tramo de mayoreo, ya aplicados. Debajo, en chico, el unitario.
          Antes el grande era el unitario y el total aparecía recién al pasar de 1, así
          que el visitante no veía lo que iba a pagar hasta sumar.

          «$ BCV» y no «USD»: lo publicado está en dólares BCV, que no es el dólar del
          costeo (ver CLAUDE.md de la API, «el margen en USDT»).
        */}
        {/* Los dos renglones del precio llevan la MISMA marca: son el mismo dato (el
            unitario y el total salen de `p.price`), así que fundir uno y no el otro
            dejaría media cifra cruzando y la otra media cambiando de golpe. */}
        <div className="pdp-price" {...crucePrecio}>
          ${total.toFixed(2)}
          {/* «BCV» a secas: el signo ya esta en el numero, y «$1.50 $ BCV» se lee mal. */}
          <small> BCV</small>
          {/* Al lado y no debajo: si apareciera un renglón al pasar a 2, el botón «+» se
              correría justo cuando lo están tocando. */}
          {!conTramos && cantidad > 1 && <small> · ${precioUnit.toFixed(2)} c/u</small>}
          {equivalenteTotal && (
            <span className="price-alt">
              ≈ {equivalenteTotal} {info.rate?.currencyCode}
            </span>
          )}
        </div>
        {conTramos && <p className="pdp-unit dim" {...crucePrecio}>
          ${precioUnit.toFixed(2)} c/u
          {equivalente && (
            <span className="price-alt-inline">
              {' '}
              (≈ {equivalente} {info.rate?.currencyCode})
            </span>
          )}
          {/* Reemplaza al viejo «· Precio por mayor aplicado». Solo con un tramo que de
              verdad descuenta: un precio fijo igual al de lista no ahorra nada. */}
          {ahorro != null && (
            // Sin su propio cruce: el `<p class="pdp-unit">` padre ya cruza con `crucePrecio`
            // y la insignia funde con él. Con las dos marcas, cruzaba dos veces anidadas.
            <Badge className={INSIGNIA_AHORRO}>
              Ahorras {ahorro} %
            </Badge>
          )}
        </p>}

        {p.priceTiers.length > 0 && (
          <table className="pdp-tiers">
            <tbody>
              {p.priceTiers.map((t) => (
                // La fila del tramo que se está cobrando se resalta: así se ve de dónde sale
                // el «Ahorras N %» de arriba.
                <tr
                  key={t.minQty}
                  className={tramo?.minQty === t.minQty ? 'on' : undefined}
                  aria-current={tramo?.minQty === t.minQty ? 'true' : undefined}
                >
                  <th scope="row">Desde {t.minQty} u</th>
                  {/* Sobre el precio de LISTA (recargo 0): es el «desde N u, $X c/u»
                      del producto, no el de la combinación que el visitante tenga
                      elegida ahora. */}
                  <td>${precioConTramos(p.price, t.minQty, p.priceTiers, 0).toFixed(2)} c/u</td>
                  <td className="dim">{textoDeDescuento(p.price, t)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {/* El pedido suma las unidades del producto aunque sean distintas entre sí. Sin
            decirlo, «Desde 10 u» se lee como diez iguales. */}
        {p.priceTiers.length > 0 && (p.custom || p.optionGroups.length > 0) && (
          <p className="pdp-combinar dim">
            {p.custom ? 'Puedes combinar diseños y nombres.' : 'Puedes combinar opciones distintas.'}
          </p>
        )}

        {p.desc && <p className="lead pdp-lead">{p.desc}</p>}

        <Opciones
          grupos={p.optionGroups}
          elegido={elegido}
          onElegir={elegir}
          bloqueadas={
            restriccion
              ? {
                  grupo: restriccion.grupo,
                  valores: restriccion.bloqueadas,
                  motivo: `${restriccion.porque}: no entran en menos de ${restriccion.minimo} cm.`,
                }
              : undefined
          }
        />
        {avisoMedida && (
          <p className="pdp-aviso-medida" role="status">
            {avisoMedida}
          </p>
        )}

        {completando && (
          <div className="pdp-completar" role="status" ref={avisoDeCompletar}>
            <strong>Completa los datos de este producto.</strong>
            {completando.item.customNote && (
              <p className="dim">Nota anterior: {completando.item.customNote}</p>
            )}
            {conFoto && completando.item.customImageKey && !foto && (
              <p className="dim">La foto que agregaste se conserva.</p>
            )}
          </div>
        )}

        {p.custom && (
          <Personalizacion
            conFoto={conFoto}
            campos={
              conCampos ? (
                <CamposDePersonalizacion
                  campos={camposPedidos}
                  valores={valores}
                  onCambiar={(id, valor) => setValores((prev) => ({ ...prev, [id]: valor }))}
                  errores={intentoSinDatos ? revision.errores : {}}
                  contenedor={cajaDeCampos}
                />
              ) : undefined
            }
            nota={nota}
            onNota={setNota}
            foto={foto}
            onElegirFoto={setFoto}
            obligatoria={exigeNota}
            aviso={
              intentoSinNota && faltaNota
                ? 'Escribe la personalización para agregarlo al pedido.'
                : null
            }
            ayuda={p.customHint}
            cuadroRef={cuadroNota}
            nombres={
              maximoDeNombres !== undefined
                ? {
                    maximo: maximoDeNombres,
                    problema: intentoSinNota || nota.trim() ? problemaNombres : null,
                  }
                : undefined
            }
          />
        )}

        {preguntarMismos && (
          <div ref={preguntaMismos}>
            <PreguntaNombres
              cantidad={cantidad}
              valor={mismosNombres}
              onCambiar={(v) => {
                setMismosNombres(v);
                setError(null);
              }}
              onDejarEnUno={() => {
                setCantidad(p.minQty || 1);
                setError(null);
              }}
            />
          </div>
        )}

        <div className="pdp-buy" ref={compra}>
          <Cantidad valor={cantidad} minimo={p.minQty || 1} onCambiar={setCantidad} />
          {botonDeAgregar}
        </div>
        {error && (
          <p className="pdp-custom-error" role="alert">
            {error}
          </p>
        )}

        {p.description && <div className="pdp-desc">{p.description}</div>}
        {/* Las especificaciones (`p.specs`) ya NO se muestran (2026-11-26, decisión del
            dueño). El dato sigue llegando de la API y sigue en el tipo: solo no se pinta. */}
      </div>

      {!compraALaVista && (
        <div className="pdp-barra" role="region" aria-label="Comprar">
          <strong>
            ${total.toFixed(2)} <small>BCV</small>
          </strong>
          {botonDeAgregar}
        </div>
      )}
    </div>
  );
}
