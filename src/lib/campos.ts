// Campos de personalización de un producto: qué se pide, si lo escrito vale y cómo se
// acomoda en pantalla. Puro: sin DOM.
//
// ⚠️ Es la COPIA de `calc3d-api/packages/shared/src/calc/campos-personalizacion.ts` (la
// tienda no consume `shared`). Al tocar una regla allá, tocarla acá: el servidor decide,
// y si difieren el cliente ve un error que la ficha no le avisó.

export interface CampoApi {
  /** Estable: renombrar el campo no invalida lo que ya está en un carrito. */
  id: string;
  label: string;
  type: 'TEXT' | 'LINK' | 'LIST';
  maxLength: number | null;
  options: string[];
  /** Solo LIST: el tono de cada opción. Que venga es lo que la hace un campo de color. */
  swatches?: Record<string, string>;
  hint: string | null;
  required: boolean;
  /** Se pide solo con esta opción elegida; null = siempre. */
  onlyFor: { group: string; value: string } | null;
}

/** Un dato ya escrito, con el nombre que tenía el campo: lo que se guarda y se lee. */
export interface DatoDeCampo {
  id: string;
  campo: string;
  valor: string;
}

const LARGO_DE_ENLACE = 500;

/** Hasta cuántos colores se muestran todos; con más, la tienda usa una lista. */
export const TOPE_DE_COLORES = 4;
/** Lo que se guarda al pedir un color que no está en la lista. */
export const OTRO_COLOR = 'Otro color (por consultar)';

/** Un campo de color con más de `TOPE_DE_COLORES` acepta también «Otro color». */
export function admiteOtroColor(c: Pick<CampoApi, 'type' | 'options' | 'swatches'>): boolean {
  return c.type === 'LIST' && !!c.swatches && c.options.length > TOPE_DE_COLORES;
}

/** Hasta cuántas letras un texto es «corto» y puede compartir fila con otro. */
const LARGO_DE_INICIAL = 3;

function limpiarDato(crudo: string): string {
  return crudo.normalize('NFC').replace(/\s+/g, ' ').replace(/\p{C}/gu, '').trim();
}

function enlaceValido(texto: string): string | null {
  if (!texto || /\s/.test(texto)) return null;
  const conEsquema = /^https?:\/\//i.test(texto) ? texto : `https://${texto}`;
  if (!/^https?:\/\/[\p{L}\p{N}-]+(\.[\p{L}\p{N}-]+)+(:\d+)?([/?#]|$)/iu.test(conEsquema)) return null;
  return conEsquema.length <= LARGO_DE_ENLACE ? conEsquema : null;
}

/** Corta por letras, no por unidades internas: un acento o un emoji no se parten. */
export function limitarTexto(texto: string, maximo: number): string {
  return [...texto.normalize('NFC')].slice(0, maximo).join('');
}

/** Los campos que se piden con lo que está elegido. */
export function camposQueSePiden(
  campos: CampoApi[],
  opciones: Record<string, string | undefined>,
): CampoApi[] {
  return campos.filter((c) => !c.onlyFor || opciones[c.onlyFor.group] === c.onlyFor.value);
}

function revisarUno(c: CampoApi, crudo: string | undefined): { valor: string; error?: string } {
  const valor = limpiarDato(crudo ?? '');
  if (!valor) {
    if (!c.required) return { valor };
    return { valor, error: c.type === 'LIST' ? `Elige «${c.label}».` : `Escribe «${c.label}».` };
  }
  if (c.type === 'LIST') {
    const vale = c.options.includes(valor) || (valor === OTRO_COLOR && admiteOtroColor(c));
    return vale ? { valor } : { valor, error: `Elige «${c.label}» de la lista.` };
  }
  if (c.type === 'LINK') {
    const enlace = enlaceValido(valor);
    return enlace
      ? { valor: enlace }
      : { valor, error: `Pega el enlace completo en «${c.label}», por ejemplo https://…` };
  }
  const maximo = c.maxLength ?? 0;
  return [...valor].length <= maximo
    ? { valor }
    : { valor, error: `«${c.label}» admite hasta ${maximo} ${maximo === 1 ? 'letra' : 'letras'}.` };
}

/**
 * Lo escrito contra los campos que se piden. `errores` va por id de campo; `datos` trae lo
 * válido, en el orden de la ficha. Lo que no corresponde a lo elegido se descarta solo.
 */
export function revisarCampos(
  campos: CampoApi[],
  opciones: Record<string, string | undefined>,
  valores: Record<string, string | undefined>,
): { errores: Record<string, string>; datos: DatoDeCampo[] } {
  const errores: Record<string, string> = {};
  const datos: DatoDeCampo[] = [];
  for (const c of camposQueSePiden(campos, opciones)) {
    const { valor, error } = revisarUno(c, valores[c.id]);
    if (error) errores[c.id] = error;
    else if (valor) datos.push({ id: c.id, campo: c.label, valor });
  }
  return { errores, datos };
}

const comparteFila = (a: CampoApi, b: CampoApi) => {
  const esInicial = (c: CampoApi) => c.type === 'TEXT' && (c.maxLength ?? 0) <= LARGO_DE_INICIAL;
  const esLista = (c: CampoApi) => c.type === 'LIST' && !c.swatches;
  return (esLista(a) && esLista(b)) || (esInicial(a) && esInicial(b));
};

/** De a dos por fila cuando son dos listas (las de color ocupan la fila entera) o dos iniciales seguidas; el resto, solo. */
export function filasDeCampos(campos: CampoApi[]): CampoApi[][] {
  const filas: CampoApi[][] = [];
  for (const c of campos) {
    const ultima = filas.at(-1);
    if (ultima?.length === 1 && comparteFila(ultima[0], c)) ultima.push(c);
    else filas.push([c]);
  }
  return filas;
}
