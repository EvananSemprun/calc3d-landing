// Lógica pura del envío del pedido: el payload que viaja a la API, el total, el
// mensaje de WhatsApp y la validación del contacto. Sin DOM.
//
// ⚠️ El PRECIO no viaja al servidor: solo slug/qty/opciones (+ personalización). El
// total lo calcula la API leyendo la ficha; lo que muestra la tienda es informativo.
// Los precios de display salen del propio renglón (nombre/tramos denormalizados al
// agregar), así el cajón no necesita re-traer el catálogo.
import { lineasDeDetalle, type DetallesDeConsulta } from './consulta';
import type { ItemCarrito } from './carrito';
import type { InfoApi } from './api';
import { MAX_CANTIDAD, avisoDeTope, cantidadValida } from './cantidad';
import { pideNombresLaSeleccion } from './restricciones';
import { equivalenteEnMoneda, precioConTramos, totalRenglon } from './precio';

/** Un renglón tal como se manda a `/public/store/orders`. SIN precio. */
export interface LineaPedido {
  slug: string;
  qty: number;
  options: Record<string, string>;
  customNote?: string;
  /** Id del campo → valor. */
  customFields?: Record<string, string>;
  customImageKey?: string;
}

export interface Contacto {
  name: string;
  phone: string;
  note?: string;
}

/** Convierte los renglones del carrito al payload del pedido. El precio NO va. */
export function itemsParaPedido(items: ItemCarrito[]): LineaPedido[] {
  return items.map((i) => {
    const linea: LineaPedido = { slug: i.id, qty: i.qty, options: i.opts ?? {} };
    if (i.customNote) linea.customNote = i.customNote;
    if (i.campos?.length) linea.customFields = Object.fromEntries(i.campos.map((c) => [c.id, c.valor]));
    if (i.customImageKey) linea.customImageKey = i.customImageKey;
    return linea;
  });
}

/** Valida en el navegador lo mismo que exige el contrato, para no gastar un viaje
 *  (ni una de las 5 solicitudes por minuto) en un nombre vacío. null = ok. */
export function validarContacto(d: { name: string; phone: string }): string | null {
  if (!d.name || d.name.trim().length < 2) return 'Escribe tu nombre.';
  if ((d.phone.match(/\d/g) ?? []).length < 7) return 'Escribe un WhatsApp válido.';
  return null;
}

/** "Color: Rojo · Tamaño: Grande" */
export function describirOpciones(opts: Record<string, string> | undefined): string {
  return Object.entries(opts ?? {})
    .map(([k, v]) => `${k}: ${v}`)
    .join(' · ');
}

/**
 * Unidades de cada producto en TODO el pedido (enlace → cantidad). Es la cantidad que elige
 * el tramo: diez adornos con diez nombres son diez renglones, pero se piden diez adornos.
 *
 * ⚠️ Es la MISMA regla que `priceItems` y `preciosDeEncargo` en calc3d-api (2026-12-26). Si
 * se separan, el cliente lee por WhatsApp un total distinto del que carga el dueño.
 */
export function unidadesPorProducto(items: readonly ItemCarrito[]): Map<string, number> {
  const unidades = new Map<string, number>();
  for (const i of items) unidades.set(i.id, (unidades.get(i.id) ?? 0) + i.qty);
  return unidades;
}

/**
 * Precio unitario del renglón: su `unit` (base + opciones, congelado al agregar) con el tramo
 * que alcanzan las `unidades` de su producto en todo el pedido (`unidadesPorProducto`).
 * Es obligatorio a propósito: con `i.qty` por defecto, un llamador que se olvide cobraría de
 * más sin un solo error. Los tramos van denormalizados en el renglón.
 */
export function precioRenglon(i: ItemCarrito, unidades: number): number {
  return precioConTramos(i.unit, unidades, i.priceTiers ?? [], i.recargo ?? 0);
}

/** Total del pedido en USD: la suma de los renglones, cada uno redondeado a
 *  centavos por `totalRenglon`, la misma cuenta que usa la ficha. ⚠️ La ficha no mira el
 *  carrito: si ya había unidades del producto, acá puede salir MENOS, nunca más. */
export function totalPedido(items: ItemCarrito[]): number {
  const unidades = unidadesPorProducto(items);
  return items.reduce((s, i) => s + totalRenglon(precioRenglon(i, unidades.get(i.id) ?? i.qty), i.qty), 0);
}

const formatoDinero = new Intl.NumberFormat('en-US', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
  useGrouping: false,
});

/**
 * Un monto con 2 decimales y SIN notación científica. Todo monto que se escriba en un
 * mensaje o en pantalla pasa por acá: interpolar el número directo imprime «7e+60» en
 * cuanto es grande (así salió el pedido del 2026-11-12). Lo no finito no se formatea:
 * devuelve «—», que no se confunde con un precio.
 */
export function formatoMonto(n: number): string {
  return Number.isFinite(n) ? formatoDinero.format(n) : '—';
}

/** Un renglón que no se puede mandar, y por qué. */
export interface ProblemaPedido {
  /** Posición del renglón en el carrito, desde 1 (0 = el pedido entero). */
  renglon: number;
  texto: string;
}

/**
 * Qué renglones NO se pueden mandar por WhatsApp. Vacío = el pedido es enviable.
 *
 * ⚠️ Va ADEMÁS del tope del campo, no en lugar de él: el carrito viaja en localStorage y
 * se puede editar a mano, así que el campo no es la última línea de defensa. Chequea
 * cantidad entera dentro de rango, precio finito y que el total del pedido sea finito.
 */
export function problemasDelPedido(items: ItemCarrito[]): ProblemaPedido[] {
  const problemas: ProblemaPedido[] = [];
  const unidades = unidadesPorProducto(items);
  items.forEach((i, idx) => {
    const renglon = idx + 1;
    const nom = i.nombre ?? 'Producto';
    const minimo = i.minQty ?? 1;
    if (!cantidadValida(i.qty, minimo)) {
      const motivo =
        typeof i.qty === 'number' && Number.isFinite(i.qty) && i.qty > MAX_CANTIDAD
          ? avisoDeTope()
          : `La cantidad tiene que ser un número entero entre ${Math.max(1, minimo)} y ${MAX_CANTIDAD}`;
      problemas.push({ renglon, texto: `Corrige la cantidad de «${nom}»: ${motivo}.` });
      return;
    }
    if (i.faltan?.length) {
      problemas.push({
        renglon,
        texto: `A «${nom}» le faltan datos: ${i.faltan.join(', ')}. Toca «Completar datos».`,
      });
      return;
    }
    // La personalización es el dato con el que se fabrica la pieza: sin ella no se manda.
    if (i.notaObligatoria && !i.customNote?.trim() && !i.campos?.length) {
      problemas.push({
        renglon,
        texto: `Falta la personalización de «${nom}». Quítalo y agrégalo de nuevo desde su página, con el cuadro completo.`,
      });
      return;
    }
    // Nombres para varias unidades sin aclarar a cuántas valen: el pedido del 2026-11-12
    // llegó así y nadie supo si eran 3 árboles o uno. Solo si el producto PIDE nombres.
    if (i.qty > 1 && i.customNote && pideNombresLaSeleccion(i.opts) && i.mismosNombres !== true) {
      problemas.push({
        renglon,
        texto: `Aclara los nombres de «${nom}»: ¿son los mismos para las ${i.qty} unidades? Si no, agrégalas una por una.`,
      });
      return;
    }
    const unitario = precioRenglon(i, unidades.get(i.id) ?? i.qty);
    if (!Number.isFinite(unitario) || !Number.isFinite(totalRenglon(unitario, i.qty))) {
      problemas.push({ renglon, texto: `El precio de «${nom}» no es válido. Quítalo y agrégalo de nuevo.` });
    }
  });
  if (!problemas.length && !Number.isFinite(totalPedido(items))) {
    problemas.push({ renglon: 0, texto: 'El total del pedido no es válido. Revisa las cantidades.' });
  }
  return problemas;
}

/** Mensaje de WhatsApp con el detalle del pedido, el total y el equivalente a la tasa. */
export function mensajePedido({
  items,
  info,
  nombre,
}: {
  items: ItemCarrito[];
  info: Pick<InfoApi, 'businessName' | 'rate'>;
  nombre?: string;
}): string {
  // ⚠️ **LA NOTA VA EN EL MENSAJE, y hasta el 2026-11-11 no iba a ninguna parte.** Viajaba
  // al servidor en el POST a la bandeja; al sacar ese POST, lo que el cliente escribía
  // —los nombres del árbol de Navidad, entre otras cosas— se perdía entero y en silencio:
  // el carrito lo mostraba en pantalla y el mensaje no lo decía. Sin esto, el pedido llega
  // sin el dato con el que se fabrica la pieza.
  // Última barrera: quien arma el enlace valida antes con `problemasDelPedido`, pero un
  // mensaje con «1e+60» no tiene que poder salir por ningún camino.
  const problemas = problemasDelPedido(items);
  if (problemas.length) throw new Error(problemas.map((p) => p.texto).join(' '));
  const unidades = unidadesPorProducto(items);
  const lineas = items.flatMap((i) => {
    const detalle = describirOpciones(i.opts);
    const nom = i.nombre ?? 'Producto';
    const fila = `• ${i.qty} × ${nom}${detalle ? ` (${detalle})` : ''} — $${formatoMonto(precioRenglon(i, unidades.get(i.id) ?? i.qty))} c/u`;
    const extra: string[] = [];
    // Con saltos de línea adentro (los nombres van uno por renglón) se indenta cada uno,
    // o el mensaje se lee como si fueran productos sueltos del pedido.
    // Con varias unidades y nombres, dice a cuántas valen: sin esto «Benedetto» bajo un
    // «3 ×» no se sabe si es de uno o de los tres.
    if (i.customNote && i.qty > 1 && i.mismosNombres) extra.push(`   (mismos nombres para los ${i.qty})`);
    if (i.customNote) extra.push(`   ${i.customNote.split('\n').join('\n   ')}`);
    if (i.campos?.length) {
      if (i.qty > 1) extra.push(`   (los ${i.qty} con estos datos)`);
      extra.push(...i.campos.map((c) => `   ${c.campo}: ${c.valor}`));
    }
    // La foto llega como enlace. Un renglón guardado antes del 2026-12-25 solo tiene la
    // clave del bucket, que en un chat no sirve: ahí se le pide que la mande.
    if (i.customImageUrl) extra.push(`   Foto: ${i.customImageUrl}`);
    else if (i.customImageKey) extra.push('   (te mando la foto por aquí)');
    return [fila, ...extra];
  });
  const total = totalPedido(items);
  const quien = nombre ? `soy ${nombre} y ` : '';
  let msg = `Hola ${info.businessName}, ${quien}quiero hacer este pedido:\n\n${lineas.join('\n')}\n\nTotal: $${formatoMonto(total)} BCV`;
  const alt = equivalenteEnMoneda(total, info.rate);
  if (alt) msg += `\n(≈ ${alt} ${info.rate?.currencyCode} a la tasa de hoy)`;
  return msg;
}

/** Mensaje de WhatsApp para una consulta de pieza a medida.
 *
 *  ⚠️ Ya no lleva nombre (2026-11-11): el modal dejó de pedirlo, porque en WhatsApp el
 *  cliente llega con el suyo. Un parámetro opcional que nadie pasa es código muerto. */
export function mensajeConsulta(
  info: Pick<InfoApi, 'businessName'>,
  descripcion: string,
  detalles: DetallesDeConsulta,
): string {
  // `detalles` es OBLIGATORIO a propósito (quien no tiene ninguno pasa `{}`): con un
  // valor por defecto, un llamador que se olvide manda el mensaje sin lo que el cliente
  // marcó y nada falla. Sin detalles el mensaje es exactamente el de antes.
  const saludo = `Hola ${info.businessName}, ${descripcion}`;
  const lineas = lineasDeDetalle(detalles);
  return lineas.length ? `${saludo}\n\n${lineas.join('\n')}` : saludo;
}
