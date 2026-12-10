/**
 * Un pedido a la API compartido entre todas las islas de la página.
 *
 * Desde el 2026-12-10 la tienda arma categorías, fichas y colecciones en el navegador, y
 * varias islas piden lo mismo a la vez (el catálogo, el pie, el buscador). El tope público
 * es 120 peticiones por minuto: cada isla con su propio `fetch` lo multiplicaría.
 *
 * ⚠️ **Vence a los `VIGENCIA_MS`.** El `<ClientRouter />` NO recarga el módulo al navegar,
 * así que un pedido guardado para siempre dejaría al visitante viendo el catálogo de
 * cuando abrió la tienda: justo lo que esto vino a cerrar (lo nuevo no aparecía).
 *
 * ⚠️ **Una carga que falla se olvida en el acto**: si quedara guardada, el botón
 * «Reintentar» devolvería el mismo error sin volver a preguntar.
 */
export const VIGENCIA_MS = 10_000;

const guardados = new Map<string, { promesa: Promise<unknown>; desde: number }>();

export function pedirUnaVez<T>(
  clave: string,
  cargar: () => Promise<T>,
  ahora: () => number = Date.now,
): Promise<T> {
  const t = ahora();
  const previo = guardados.get(clave);
  if (previo && t - previo.desde < VIGENCIA_MS) return previo.promesa as Promise<T>;
  const promesa = cargar();
  guardados.set(clave, { promesa, desde: t });
  promesa.catch(() => {
    if (guardados.get(clave)?.promesa === promesa) guardados.delete(clave);
  });
  return promesa;
}

/** Solo para los tests. */
export function olvidarTodo(): void {
  guardados.clear();
}
