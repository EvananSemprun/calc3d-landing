// «Completar datos»: del renglón del carrito a la ficha de su producto, y de vuelta.
//
// Qué renglón es viaja en sessionStorage y no en la dirección: su clave lleva lo que el
// cliente escribió. La marca `#completar` dice que se llegó por ese botón; sin ella, entrar
// normal a la ficha no toca el renglón viejo.
import { claveDe, leer, type ItemCarrito } from './carrito';
import { rutaFicha } from './producto';

const CLAVE = 'bl_completar';
const MARCA = '#completar';

export interface RenglonACompletar {
  clave: string;
  item: ItemCarrito;
}

export function irACompletar(item: ItemCarrito): void {
  try {
    sessionStorage.setItem(CLAVE, JSON.stringify({ id: item.id, clave: claveDe(item) }));
  } catch {
    // Bloqueado: se abre la ficha igual y el renglón se completa agregándolo de nuevo.
  }
  const ruta = rutaFicha(item.id);
  // En la misma página cambiar solo la marca no vuelve a montar la ficha: hay que recargar.
  if (location.pathname.replace(/\/+$/, '') === ruta.replace(/\/+$/, '')) {
    history.replaceState(history.state, '', ruta + MARCA);
    location.reload();
  } else {
    location.assign(ruta + MARCA);
  }
}

/** El renglón que se vino a completar en la ficha de `id`, o `null`. */
export function renglonACompletar(id: string): RenglonACompletar | null {
  try {
    if (typeof location === 'undefined' || location.hash !== MARCA) return null;
    const pedido = JSON.parse(sessionStorage.getItem(CLAVE) ?? 'null') as {
      id?: unknown;
      clave?: unknown;
    } | null;
    if (pedido?.id !== id || typeof pedido.clave !== 'string') return null;
    const { clave } = pedido;
    const item = leer().find((i) => claveDe(i) === clave);
    return item ? { clave, item } : null;
  } catch {
    return null;
  }
}

/** Ya se guardó: la próxima vez que se abra la ficha es una compra nueva. */
export function terminarDeCompletar(): void {
  try {
    sessionStorage.removeItem(CLAVE);
  } catch {
    // Sin la marca de abajo, lo guardado no se vuelve a mirar.
  }
  history.replaceState(history.state, '', location.pathname + location.search);
}
