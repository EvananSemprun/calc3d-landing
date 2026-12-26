// Lo que comparten los paneles que tapan la página (el pedido y el modal de cotizar): la
// página de atrás no se mueve y el foco entra al panel, no se escapa y vuelve a su lugar.
import { useEffect, type RefObject } from 'react';

const ENFOCABLES = 'a[href], button:not([disabled]), input:not([disabled]), select, textarea, [tabindex="0"]';

/** Cuántos paneles hay abiertos: el fondo se suelta recién al cerrar el último. */
let abiertos = 0;

/**
 * ⚠️ Se frena con `overflow` en el <body>, NO en <html>: el body ya lleva
 * `overflow-x: hidden`, y si <html> deja de ser `visible` el body pasa a ser su propio
 * contenedor de scroll y el encabezado `sticky` se va de la pantalla al abrir.
 */
function frenarFondo(): () => void {
  if (abiertos++ === 0) {
    const barra = window.innerWidth - document.documentElement.clientWidth;
    document.body.style.overflow = 'hidden';
    // Sin esto, al irse la barra de desplazamiento la página salta hacia la derecha.
    if (barra > 0) document.body.style.paddingRight = `${barra}px`;
  }
  return () => {
    if (--abiertos > 0) return;
    document.body.style.overflow = '';
    document.body.style.paddingRight = '';
  };
}

export function usePanelAbierto(abierto: boolean, panel: RefObject<HTMLElement | null>) {
  useEffect(() => {
    if (!abierto) return;
    const antes = document.activeElement as HTMLElement | null;
    const soltarFondo = frenarFondo();
    panel.current?.querySelector<HTMLElement>(ENFOCABLES)?.focus();

    const alTabular = (e: KeyboardEvent) => {
      if (e.key !== 'Tab' || !panel.current) return;
      const todos = [...panel.current.querySelectorAll<HTMLElement>(ENFOCABLES)];
      const primero = todos[0];
      const ultimo = todos.at(-1);
      const afuera = !panel.current.contains(document.activeElement);
      if (e.shiftKey ? document.activeElement === primero || afuera : document.activeElement === ultimo || afuera) {
        e.preventDefault();
        (e.shiftKey ? ultimo : primero)?.focus();
      }
    };
    document.addEventListener('keydown', alTabular);
    return () => {
      document.removeEventListener('keydown', alTabular);
      soltarFondo();
      antes?.focus();
    };
  }, [abierto, panel]);
}
