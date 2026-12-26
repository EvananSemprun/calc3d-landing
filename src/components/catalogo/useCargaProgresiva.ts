// Carga progresiva del catálogo (2026-11-30): reemplazó al paginado. La grilla muestra
// una tanda (`POR_TANDA`) y agrega otra cuando el CENTINELA —un nodo vacío al final de la
// grilla— se acerca a la pantalla. Decisión del dueño: scroll infinito puro, sin botón
// «Ver más».
//
// Los productos YA están en memoria (el refresco en vivo trae el catálogo completo de una
// vez), así que «cargar» es solo pintar más tarjetas: no hay peticiones por tanda.
//
// ⚠️ El efecto se rearma con cada tanda (depende de `mostrar`) A PROPÓSITO: un
// `IntersectionObserver` solo avisa cuando la intersección CAMBIA, y si después de
// agregar 24 tarjetas el centinela sigue a la vista (pantalla alta, tarjetas chicas) no
// volvería a avisar nunca. Observar de nuevo dispara el aviso inicial con el estado
// actual, y así sigue cargando hasta que el centinela sale de la pantalla.
import { useCallback, useEffect, useState } from 'react';
import { POR_TANDA } from '@/lib/paginacion';

/**
 * La zona que cuenta como «llegó al final»: 2400 px por DEBAJO de la pantalla (unas tres
 * pantallas: con 800, bajando rápido se llegaba al borde antes que la tanda) y TODO lo que está por ENCIMA.
 *
 * ⚠️ El margen de arriba no es decorativo. El observador solo avisa cuando la intersección
 * cambia en un cuadro pintado, y un salto (tecla Fin, un deslizamiento rápido en el
 * teléfono) lleva al centinela de «abajo, lejos» a «arriba, fuera» sin pasar por la
 * pantalla: medido el 2026-11-30, con el margen solo abajo la grilla se quedaba en 24 de
 * 26 con el visitante parado en el pie. Como el centinela está SIEMPRE al final de la
 * grilla, que esté por encima de la pantalla quiere decir que ya se pasó el final.
 */
const ANTICIPO = '100000px 0px 2400px 0px';

export function useCargaProgresiva(total: number) {
  const [mostrar, setMostrar] = useState(POR_TANDA);
  const [centinela, setCentinela] = useState<HTMLElement | null>(null);
  // Sin IntersectionObserver (navegador muy viejo) no hay cómo saber cuándo cargar: se
  // muestra todo. Peor sería dejar productos inalcanzables.
  // ⚠️ Se decide en un EFECTO, nunca en el render: en el build (node) tampoco existe, y
  // leído en el render horneaba el listado entero y el navegador hidrataba con una tanda
  // (error #418 de React en cada carga). Lo fija un test de `Catalogo.spec.tsx`.
  const [sinObservador, setSinObservador] = useState(false);
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') setSinObservador(true);
  }, []);
  const visibles = sinObservador ? total : Math.min(mostrar, total);
  const hayMas = visibles < total;

  useEffect(() => {
    if (sinObservador || !centinela || !hayMas) return;
    const observador = new IntersectionObserver(
      (entradas) => {
        if (entradas.some((e) => e.isIntersecting)) setMostrar((m) => m + POR_TANDA);
      },
      { rootMargin: ANTICIPO },
    );
    observador.observe(centinela);
    return () => observador.disconnect();
  }, [sinObservador, centinela, hayMas, mostrar]);

  /** Vuelve a la primera tanda: otra búsqueda u otro filtro es otro resultado. */
  const reiniciar = useCallback(() => setMostrar(POR_TANDA), []);

  return { visibles, hayMas, centinela: setCentinela, reiniciar };
}
