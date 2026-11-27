/**
 * EL CARRUSEL DE LA PORTADA (2026-11-11).
 *
 * ⚠️ **En jsdom no hay layout**: `scrollWidth`, `clientWidth` y `scrollLeft` valen 0 y
 * `scrollBy` no existe. Así que acá NO se mide geometría — eso se mide en un navegador —
 * sino el CABLEADO: que las flechas existan con su nombre, que se apaguen con los números
 * que se les den, que muevan la pista, y que un arrastre no termine abriendo un producto.
 * Los valores de scroll se INYECTAN; no se leen de un layout que no existe.
 */
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import Carrusel from './Carrusel';

const pista = () => screen.getByRole('group', { name: 'Navidad' });
const izq = () => screen.getByRole('button', { name: 'Anterior de Navidad' }) as HTMLButtonElement;
const der = () => screen.getByRole('button', { name: 'Siguiente de Navidad' }) as HTMLButtonElement;

/** Le pone a la pista las medidas que jsdom no calcula, y avisa del scroll. */
function medidas(el: HTMLElement, { scrollLeft = 0, clientWidth = 400, scrollWidth = 1200 } = {}) {
  Object.defineProperty(el, 'clientWidth', { value: clientWidth, configurable: true });
  Object.defineProperty(el, 'scrollWidth', { value: scrollWidth, configurable: true });
  Object.defineProperty(el, 'scrollLeft', { value: scrollLeft, writable: true, configurable: true });
  fireEvent.scroll(el);
}

/**
 * ⚠️ El componente NO usa `behavior: 'smooth'` —medido: no mueve nada— sino una
 * animación propia con `requestAnimationFrame`. Acá se le da un rAF que responde con un
 * instante muy posterior, así la animación termina en un paso y el test mide el DESTINO,
 * que es lo que decide la lógica, sin depender de cuadros.
 */
function conRafInstantaneo(fn: () => void) {
  const rafReal = globalThis.requestAnimationFrame;
  globalThis.requestAnimationFrame = ((cb: FrameRequestCallback) => {
    cb(performance.now() + 10_000);
    return 0;
  }) as typeof requestAnimationFrame;
  try {
    fn();
  } finally {
    globalThis.requestAnimationFrame = rafReal;
  }
}

/**
 * rAF que ENCOLA los cuadros en vez de correrlos, para poder cortar una animación a mitad.
 * `terminar()` corre lo encolado con un instante muy posterior (la animación termina);
 * `cancelados` registra los ids que el componente canceló.
 */
function conCuadrosEncolados(
  fn: (h: { terminar: () => void; cola: Map<number, FrameRequestCallback>; cancelados: number[] }) => void,
) {
  const rafReal = globalThis.requestAnimationFrame;
  const cancelReal = globalThis.cancelAnimationFrame;
  const cola = new Map<number, FrameRequestCallback>();
  const cancelados: number[] = [];
  let id = 0;
  globalThis.requestAnimationFrame = ((cb: FrameRequestCallback) => {
    cola.set(++id, cb);
    return id;
  }) as typeof requestAnimationFrame;
  globalThis.cancelAnimationFrame = ((n: number) => {
    cancelados.push(n);
    cola.delete(n);
  }) as typeof cancelAnimationFrame;
  const terminar = () => {
    for (const [n, cb] of [...cola]) {
      cola.delete(n);
      cb(performance.now() + 10_000);
    }
  };
  try {
    fn({ terminar, cola, cancelados });
  } finally {
    globalThis.requestAnimationFrame = rafReal;
    globalThis.cancelAnimationFrame = cancelReal;
  }
}

/** Da a las tarjetas el ancho que jsdom no calcula y a la pista su hueco (`null` = ilegible). */
function tarjetasDe(el: HTMLElement, ancho: number, hueco: number | null) {
  for (const hijo of Array.from(el.children)) {
    (hijo as HTMLElement).getBoundingClientRect = () =>
      ({ width: ancho, height: 0, top: 0, left: 0, right: ancho, bottom: 0, x: 0, y: 0, toJSON() {} }) as DOMRect;
  }
  if (hueco !== null) el.style.columnGap = `${hueco}px`;
}

const tarjetas = (
  <>
    <a href="/producto/uno/">Uno</a>
    <a href="/producto/dos/">Dos</a>
  </>
);

describe('Carrusel', () => {
  it('las flechas tienen nombre y dicen de qué fila son', () => {
    // Con dos franjas en la portada, «Anterior» a secas no distingue una de otra.
    render(<Carrusel etiqueta="Navidad">{tarjetas}</Carrusel>);
    expect(izq()).toBeTruthy();
    expect(der()).toBeTruthy();
    expect(pista()).toBeTruthy();
  });

  it('al principio la izquierda está apagada y la derecha encendida', () => {
    render(<Carrusel etiqueta="Navidad">{tarjetas}</Carrusel>);
    medidas(pista(), { scrollLeft: 0 });
    expect(izq().disabled).toBe(true);
    expect(der().disabled).toBe(false);
  });

  it('al final se invierte', () => {
    render(<Carrusel etiqueta="Navidad">{tarjetas}</Carrusel>);
    medidas(pista(), { scrollLeft: 800, clientWidth: 400, scrollWidth: 1200 });
    expect(izq().disabled).toBe(false);
    expect(der().disabled).toBe(true);
  });

  it('tolera 1px de diferencia al final', () => {
    // Con zoom o anchos fraccionarios `scrollLeft` no llega al entero exacto, y sin la
    // tolerancia la flecha derecha se queda encendida para siempre al final.
    render(<Carrusel etiqueta="Navidad">{tarjetas}</Carrusel>);
    medidas(pista(), { scrollLeft: 799.4, clientWidth: 400, scrollWidth: 1200 });
    expect(der().disabled).toBe(true);
  });

  it('un clic en «Siguiente» avanza UNA tarjeta, no una pantalla', () => {
    // Tarjetas de 200 px + hueco 16 = paso de 216. Con el salto viejo de página
    // (clientWidth × 0,9) daría 360 y el visitante perdería de vista lo que miraba.
    conRafInstantaneo(() => {
      render(<Carrusel etiqueta="Navidad">{tarjetas}</Carrusel>);
      const el = pista();
      tarjetasDe(el, 200, 16);
      medidas(el, { scrollLeft: 0, clientWidth: 400, scrollWidth: 1200 });
      fireEvent.click(der());
      expect(Math.round(el.scrollLeft)).toBe(216);
    });
  });

  it('desde un scroll desalineado va al borde más cercano EN SU DIRECCIÓN', () => {
    // 300 / 216 = 1,39: está entre la tarjeta 1 (216) y la 2 (432). «Siguiente» va a la
    // de la derecha (432) y «Anterior» a la de la izquierda (216). Con `Math.round`,
    // «Anterior» iba a 0 y se saltaba la tarjeta que estaba asomando.
    conRafInstantaneo(() => {
      render(<Carrusel etiqueta="Navidad">{tarjetas}</Carrusel>);
      const el = pista();
      tarjetasDe(el, 200, 16);

      medidas(el, { scrollLeft: 300, clientWidth: 400, scrollWidth: 1200 });
      fireEvent.click(der());
      expect(Math.round(el.scrollLeft)).toBe(432);

      medidas(el, { scrollLeft: 300, clientWidth: 400, scrollWidth: 1200 });
      fireEvent.click(izq());
      expect(Math.round(el.scrollLeft)).toBe(216);
    });
  });

  it('desde un borde alineado (también con error de subpíxel) avanza y retrocede UNA', () => {
    // 216 exacto y 215,6 (zoom, anchos fraccionarios) son la MISMA tarjeta. Sin la
    // tolerancia, desde 215,6 «Siguiente» iría a 216: 0,4 px, un clic que no hace nada.
    conRafInstantaneo(() => {
      render(<Carrusel etiqueta="Navidad">{tarjetas}</Carrusel>);
      const el = pista();
      tarjetasDe(el, 200, 16);

      for (const desde of [216, 215.6]) {
        medidas(el, { scrollLeft: desde, clientWidth: 400, scrollWidth: 1200 });
        fireEvent.click(der());
        expect(Math.round(el.scrollLeft)).toBe(432);

        medidas(el, { scrollLeft: desde, clientWidth: 400, scrollWidth: 1200 });
        fireEvent.click(izq());
        expect(Math.round(el.scrollLeft)).toBe(0);
      }
    });
  });

  it('no se pasa del final ni del principio', () => {
    // El recorte de los dos extremos: sin él, la pista queda en un scroll imposible y
    // la flecha no se apagaría nunca.
    conRafInstantaneo(() => {
      render(<Carrusel etiqueta="Navidad">{tarjetas}</Carrusel>);
      const el = pista();
      tarjetasDe(el, 200, 16);
      // Tope = 1200 − 400 = 800. Desde 760 (3,52) Siguiente pide la tarjeta 4 = 864.
      medidas(el, { scrollLeft: 760, clientWidth: 400, scrollWidth: 1200 });
      fireEvent.click(der());
      expect(Math.round(el.scrollLeft)).toBe(800);

      medidas(el, { scrollLeft: 0, clientWidth: 400, scrollWidth: 1200 });
      fireEvent.click(izq());
      expect(Math.round(el.scrollLeft)).toBe(0);
    });
  });

  it('sin hueco legible usa solo el ancho de la tarjeta', () => {
    conRafInstantaneo(() => {
      render(<Carrusel etiqueta="Navidad">{tarjetas}</Carrusel>);
      const el = pista();
      tarjetasDe(el, 200, null);
      medidas(el, { scrollLeft: 0, clientWidth: 400, scrollWidth: 1200 });
      fireEvent.click(der());
      expect(Math.round(el.scrollLeft)).toBe(200);
    });
  });

  it('si las tarjetas no miden nada, la flecha no mueve la pista', () => {
    // Un paso de 0 daría NaN (0/0) como destino y dejaría la pista en un scroll roto.
    conRafInstantaneo(() => {
      render(<Carrusel etiqueta="Navidad">{tarjetas}</Carrusel>);
      const el = pista();
      medidas(el, { scrollLeft: 100, clientWidth: 400, scrollWidth: 1200 });
      fireEvent.click(der());
      expect(el.scrollLeft).toBe(100);
    });
  });

  it('dos clics seguidos NO dejan el scroll-snap apagado para siempre', () => {
    // El segundo clic, en medio de la animación del primero, leía el snap YA apagado y lo
    // «devolvía» apagado: medido en Chrome el 2026-11-26, la pista quedaba en
    // `scroll-snap-type: none` y dejaba de encajar.
    conCuadrosEncolados(({ terminar, cola }) => {
      render(<Carrusel etiqueta="Navidad">{tarjetas}</Carrusel>);
      const el = pista();
      tarjetasDe(el, 200, 16);
      el.style.scrollSnapType = 'x mandatory';
      medidas(el, { scrollLeft: 0, clientWidth: 400, scrollWidth: 1200 });

      fireEvent.click(der()); // arranca y queda a mitad (su cuadro está en la cola)
      expect(el.style.scrollSnapType).toBe('none');
      fireEvent.click(der()); // el segundo corta al primero
      terminar();

      expect(cola.size).toBe(0);
      expect(el.style.scrollSnapType).toBe('x mandatory');
    });
  });

  it('dos clics RÁPIDOS a «Siguiente» avanzan DOS tarjetas', () => {
    // Con la animación en vuelo el `scrollLeft` todavía está antes del destino: calcular
    // desde ahí daba el MISMO destino y el segundo clic no hacía nada. Se calcula desde el
    // destino pendiente. (`scrollLeft` queda en 0 entre clics: los cuadros no corrieron.)
    conCuadrosEncolados(({ terminar }) => {
      render(<Carrusel etiqueta="Navidad">{tarjetas}</Carrusel>);
      const el = pista();
      tarjetasDe(el, 200, 16);
      medidas(el, { scrollLeft: 0, clientWidth: 400, scrollWidth: 1200 });

      fireEvent.click(der());
      fireEvent.click(der());
      terminar();
      expect(Math.round(el.scrollLeft)).toBe(432);

      // Terminada la animación, el pendiente se limpia: un clic nuevo parte del lugar real.
      fireEvent.click(der());
      terminar();
      expect(Math.round(el.scrollLeft)).toBe(648);
    });
  });

  it('«Siguiente» y enseguida «Anterior» vuelve al principio', () => {
    conCuadrosEncolados(({ terminar }) => {
      render(<Carrusel etiqueta="Navidad">{tarjetas}</Carrusel>);
      const el = pista();
      tarjetasDe(el, 200, 16);
      medidas(el, { scrollLeft: 0, clientWidth: 400, scrollWidth: 1200 });

      fireEvent.click(der()); // pendiente: 216
      // La animación ya movió algo la pista: el evento `scroll` enciende «Anterior» (en 0
      // está `disabled` y el clic no llegaría).
      medidas(el, { scrollLeft: 100, clientWidth: 400, scrollWidth: 1200 });
      expect(izq().disabled).toBe(false);
      fireEvent.click(izq()); // un paso a la izquierda DESDE el pendiente (216)
      terminar();
      expect(Math.round(el.scrollLeft)).toBe(0);
    });
  });

  it('desmontar con una animación en curso cancela el cuadro pendiente', () => {
    // La navegación del router desmonta la isla: un cuadro vivo escribiría en una pista
    // que ya no está y haría `setState` sobre un componente desmontado.
    conCuadrosEncolados(({ cola, cancelados }) => {
      const { unmount } = render(<Carrusel etiqueta="Navidad">{tarjetas}</Carrusel>);
      const el = pista();
      tarjetasDe(el, 200, 16);
      medidas(el, { scrollLeft: 0, clientWidth: 400, scrollWidth: 1200 });

      fireEvent.click(der());
      const [pendiente] = [...cola.keys()];
      expect(pendiente).toBeDefined();
      unmount();
      expect(cancelados).toContain(pendiente);
      expect(cola.size).toBe(0);
    });
  });

  it('las flechas son íconos ocultos al lector: el nombre lo da el aria-label', () => {
    render(<Carrusel etiqueta="Navidad">{tarjetas}</Carrusel>);
    for (const b of [izq(), der()]) {
      const svg = b.querySelector('svg');
      expect(svg).toBeTruthy();
      expect(svg?.getAttribute('aria-hidden')).toBe('true');
      expect(b.textContent).toBe('');
    }
  });

  it('ARRASTRAR no abre el producto que quedó debajo', () => {
    // Es el defecto clásico de estos carruseles: deslizás la fila y se te abre una ficha.
    const alClic = vi.fn();
    render(
      <Carrusel etiqueta="Navidad">
        <a href="/producto/uno/" onClick={alClic}>
          Uno
        </a>
      </Carrusel>,
    );
    const el = pista();
    Object.defineProperty(el, 'scrollLeft', { value: 0, writable: true, configurable: true });

    fireEvent.pointerDown(el, { pointerType: 'mouse', clientX: 200 });
    fireEvent.pointerMove(el, { pointerType: 'mouse', clientX: 120 });
    fireEvent.pointerUp(el, { pointerType: 'mouse', clientX: 120 });
    fireEvent.click(screen.getByText('Uno'));

    expect(alClic).not.toHaveBeenCalled();
  });

  it('un CLIC quieto sí abre el producto', () => {
    // El hermano alcanzable: sin él, un carrusel que bloqueara todos los clics pasaría
    // el test de arriba y la fila no llevaría a ningún lado.
    const alClic = vi.fn();
    render(
      <Carrusel etiqueta="Navidad">
        <a href="/producto/uno/" onClick={alClic}>
          Uno
        </a>
      </Carrusel>,
    );
    const el = pista();
    fireEvent.pointerDown(el, { pointerType: 'mouse', clientX: 200 });
    fireEvent.pointerUp(el, { pointerType: 'mouse', clientX: 200 });
    fireEvent.click(screen.getByText('Uno'));

    expect(alClic).toHaveBeenCalled();
  });

  it('el DEDO no pasa por el arrastre del mouse', () => {
    // El scroll táctil lo hace el navegador. Si este componente lo interceptara, el
    // teléfono se sentiría peor que con un scroll normal.
    const alClic = vi.fn();
    render(
      <Carrusel etiqueta="Navidad">
        <a href="/producto/uno/" onClick={alClic}>
          Uno
        </a>
      </Carrusel>,
    );
    const el = pista();
    fireEvent.pointerDown(el, { pointerType: 'touch', clientX: 200 });
    fireEvent.pointerMove(el, { pointerType: 'touch', clientX: 120 });
    fireEvent.pointerUp(el, { pointerType: 'touch', clientX: 120 });
    fireEvent.click(screen.getByText('Uno'));

    // No se marcó como arrastre, así que el clic sigue siendo un clic.
    expect(alClic).toHaveBeenCalled();
  });
});
