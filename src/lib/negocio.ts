/**
 * LOS DATOS DEL NEGOCIO, UNA SOLA VEZ (2026-12-18).
 *
 * Los dio el dueño; acá no hay ninguno inventado. El pie, la FAQ, los beneficios y los
 * datos estructurados de la portada salen de este archivo: si mañana cambia la empresa de
 * envíos o se suma un método de pago, se toca UN lugar.
 *
 * ⚠️ Lo que NO está es a propósito:
 *  - **dirección**: es tienda virtual; el retiro se coordina por WhatsApp;
 *  - **qué pasa si la pieza llega mal**: el dueño no definió la política y decidió no
 *    publicar nada hasta tenerla;
 *  - **«24/7»**: el dueño eligió no prometer respuesta inmediata de madrugada.
 */

const CIUDAD = 'Maracaibo';
const ENTREGA_LOCAL = 'Yummy';
const ENVIO_NACIONAL = 'MRW';

export const NEGOCIO = {
  nombre: 'Banano Lab',
  ciudad: CIUDAD,
  /** Estado de la ciudad: solo para los datos estructurados. */
  region: 'Zulia',
  entregaLocal: ENTREGA_LOCAL,
  envioNacional: ENVIO_NACIONAL,
  pagos: ['Pago móvil', 'Binance'],
  correo: 'bananolab3d@gmail.com',
  instagram: 'https://www.instagram.com/banano.lab/',
  canal: 'https://whatsapp.com/channel/0029VbEZ0Fl0lwgtvEJqZI03',
  textoEntregas: `Entregas en ${CIUDAD} por ${ENTREGA_LOCAL} y envíos a todo el país por ${ENVIO_NACIONAL}.`,
  textoHorario: 'Escríbenos por WhatsApp a cualquier hora; te respondemos lo antes posible.',
  /** Los tres datos del pie, cortos: cada uno va al lado de su ícono. El detalle está en la FAQ. */
  pieUbicacion: `Tienda virtual en ${CIUDAD}, Venezuela`,
  pieEntregas: `Entrega por ${ENTREGA_LOCAL} o envío por ${ENVIO_NACIONAL}`,
  pieHorario: 'Escríbenos a cualquier hora',
} as const;

/** «pago móvil o Binance»: la usan el beneficio de la portada y la FAQ. */
export const FRASE_DE_PAGOS = NEGOCIO.pagos
  .map((metodo, i) => (i === 0 ? metodo.toLowerCase() : metodo))
  .join(' o ');

/** Imagen de marca para compartir (1200×630), en `public/`. */
export const IMAGEN_DE_MARCA = '/og-banano-lab.png';

export interface Pregunta {
  pregunta: string;
  respuesta: string;
}

/**
 * Las preguntas frecuentes de la portada. Las pinta `Faq.astro` y, las MISMAS, viajan en
 * el JSON-LD (`jsonLdDeFaq`): Google exige que lo marcado sea lo que se ve.
 */
export const PREGUNTAS: Pregunta[] = [
  {
    pregunta: '¿Cuánto tarda un pedido?',
    respuesta: 'Cada producto dice sus días en su ficha. Para algo a medida, te lo confirmamos al cotizar.',
  },
  {
    pregunta: '¿Dónde están y cómo hacen los envíos?',
    respuesta: `Somos una tienda virtual en ${CIUDAD}. Dentro de la ciudad entregamos por ${ENTREGA_LOCAL} y al resto de Venezuela enviamos por ${ENVIO_NACIONAL}.`,
  },
  {
    pregunta: '¿Quién paga el envío?',
    respuesta: `El envío corre por tu cuenta, tanto en ${CIUDAD} como al resto del país. Se paga aparte del pedido.`,
  },
  {
    pregunta: '¿Puedo retirar mi pedido en persona?',
    respuesta: `Sí. Coordinamos el retiro en ${CIUDAD} por WhatsApp.`,
  },
  {
    pregunta: '¿Cómo se paga?',
    respuesta: `Por ${FRASE_DE_PAGOS}. Lo coordinamos por WhatsApp al confirmar tu pedido.`,
  },
  {
    pregunta: '¿En qué horario atienden?',
    respuesta: NEGOCIO.textoHorario,
  },
  {
    pregunta: '¿Puedo mandar mi propio archivo?',
    respuesta: 'Sí: STL, 3MF o STEP. Si no lo tienes, lo diseñamos nosotros y se cotiza aparte.',
  },
  {
    pregunta: '¿Hay cantidad mínima?',
    respuesta: 'Algunos productos sí, y lo dice su ficha. A medida no hay mínimo fijo.',
  },
];

/** Datos estructurados `FAQPage`: una entrada por pregunta, con su mismo texto. */
export function jsonLdDeFaq(preguntas: Pregunta[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: preguntas.map((p) => ({
      '@type': 'Question',
      name: p.pregunta,
      acceptedAnswer: { '@type': 'Answer', text: p.respuesta },
    })),
  };
}

/**
 * Datos estructurados del negocio.
 *
 * `OnlineStore` y no `LocalBusiness`: ese tipo es para un local con dirección abierta al
 * público, y esto es una tienda virtual. Por lo mismo lleva la ciudad pero no una calle
 * ni un horario de apertura.
 *
 * `sitio` es `Astro.site?.href` (PUBLIC_SITE_URL). Sin él se omiten `url` e `image`: una
 * URL relativa en datos estructurados no le sirve a nadie.
 */
export function jsonLdDeNegocio(sitio: string | undefined) {
  return {
    '@context': 'https://schema.org',
    '@type': 'OnlineStore',
    name: NEGOCIO.nombre,
    description: `Taller de impresión 3D a pedido. ${NEGOCIO.textoEntregas}`,
    ...(sitio ? { url: new URL('/', sitio).href, image: new URL(IMAGEN_DE_MARCA, sitio).href } : {}),
    email: NEGOCIO.correo,
    address: {
      '@type': 'PostalAddress',
      addressLocality: NEGOCIO.ciudad,
      addressRegion: NEGOCIO.region,
      addressCountry: 'VE',
    },
    areaServed: { '@type': 'Country', name: 'Venezuela' },
    sameAs: [NEGOCIO.instagram, NEGOCIO.canal],
  };
}
