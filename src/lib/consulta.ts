/**
 * LOS DETALLES OPCIONALES DE UNA CONSULTA A MEDIDA (2026-12-18).
 *
 * Son los chips del modal `PiezaAMedida`: tres preguntas que el taller hace siempre en la
 * primera respuesta (cuántas, para qué, para cuándo), ofrecidas como botones.
 *
 * ⚠️ **NINGUNO ES OBLIGATORIO, Y ESO NO SE CAMBIA** (decisión del dueño, D4 = B con esa
 * condición). El modal se redujo a un campo el 2026-11-11 porque cada cosa que se exige en
 * el momento de escribir es una consulta que no llega. Los chips solo COMPLETAN el mensaje;
 * el botón sigue dependiendo únicamente del texto.
 *
 * «Para cuándo» es lo que PIDE el cliente, no un plazo que el taller promete: por eso no
 * hay una opción «esta semana».
 */
export const GRUPOS_DE_CONSULTA = [
  { id: 'cantidad', rotulo: 'Cantidad', opciones: ['1', '2 a 10', '11 a 50', 'Más de 50'] },
  { id: 'destino', rotulo: 'Es para', opciones: ['Mí', 'Regalar', 'Mi negocio'] },
  { id: 'plazo', rotulo: 'Para cuándo', opciones: ['Sin apuro', 'En 1 o 2 semanas', 'Lo antes posible'] },
] as const;

export type GrupoDeConsulta = (typeof GRUPOS_DE_CONSULTA)[number]['id'];

/** Lo elegido en cada grupo. Un grupo ausente = no se eligió nada. */
export type DetallesDeConsulta = Partial<Record<GrupoDeConsulta, string>>;

/** «Mi negocio» → «mi negocio»: en el mensaje va detrás de «Es para: ». */
const enMinuscula = (texto: string) => texto.charAt(0).toLowerCase() + texto.slice(1);

/**
 * Una línea «Rótulo: opción» por cada grupo elegido, en el ORDEN DE LOS GRUPOS (no en el
 * de los clics). Un valor que no es una opción de su grupo no viaja.
 */
export function lineasDeDetalle(detalles: DetallesDeConsulta): string[] {
  return GRUPOS_DE_CONSULTA.flatMap((grupo) => {
    const elegido = detalles[grupo.id];
    const valido = (grupo.opciones as readonly string[]).includes(elegido ?? '');
    return elegido && valido ? [`${grupo.rotulo}: ${enMinuscula(elegido)}`] : [];
  });
}
