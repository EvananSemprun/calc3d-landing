/**
 * El contador de la ficha y lo que muestra al moverlo.
 *
 * ⚠️ **Lo que se fija acá es el CABLEADO, no la cuenta.** `totalRenglon` y
 * `precioConTramos` ya tienen sus tests de función pura y seguirían verdes si alguien
 * borrara el total del JSX o dejara de pasarle `cantidad`. Eso es
 * exactamente lo que pasó antes del 2026-11-08: subir la cantidad no cambiaba un solo
 * número en pantalla, y los 190 tests del repo no se enteraron.
 *
 * El producto de prueba es el real que lo destapó (los identificadores para lápices):
 * tramos que BAJAN el precio a partir de 10 unidades, así el test cubre el caso tibio
 * —sumar dentro del mismo tramo— y el que cruza al siguiente.
 */
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Toaster, toast } from 'sonner';
import Ficha from './Ficha';
import type { InfoApi } from '@/lib/api';
import type { CampoApi } from '@/lib/campos';
import { claveDe, leer } from '@/lib/carrito';
import { pedirUrlDeFoto } from '@/lib/subir-foto';
import type { ProductoVitrina } from '@/lib/producto';

vi.mock('@/lib/subir-foto', async () => ({
  ...(await vi.importActual<typeof import('@/lib/subir-foto')>('@/lib/subir-foto')),
  pedirUrlDeFoto: vi.fn(),
}));

const info: InfoApi = {
  businessName: 'Banano Lab',
  whatsappPhone: null,
  currency: 'USD',
  rate: null,
  storageReady: false,
};

// Los avisos viven en un store GLOBAL del módulo (no en el árbol de React): sin esto,
// el aviso de un test sigue en pie en el siguiente.
afterEach(() => toast.dismiss());

const producto = (extra: Partial<ProductoVitrina> = {}): ProductoVitrina => ({
  id: 'identificadores-para-lapices',
  name: 'Identificadores para lápices',
  cat: 'colegio',
  catLabel: 'Colegio',
  price: 1.5,
  compareAt: null,
  priceTiers: [
    { minQty: 10, discountPct: 0.17 },
    { minQty: 20, discountPct: 0.27 },
  ],
  desc: 'Con el nombre y el color que elijas.',
  kind: 'PHYSICAL',
  minQty: 1,
  material: 'PLA',
  badge: null,
  nuevo: false,
  custom: false,
  customRequired: false,
  customHint: null,
  customFields: [],
  customPhoto: true,
  requiresOptions: false,
  specs: [],
  ship: '2 días',
  image: null,
  images: null,
  description: null,
  optionGroups: [],
  colorList: [],
  colors: [],
  ...extra,
});

const mas = () => screen.getByLabelText('más');
const menos = () => screen.getByLabelText('menos');
/** El precio grande: es el TOTAL de lo que se está por pedir. */
const grande = () => document.querySelector('.pdp-price')?.textContent ?? '';
/** El unitario, debajo del grande. */
const unitario = () => document.querySelector('.pdp-unit')?.textContent ?? '';
/** La insignia de ahorro, que vive dentro de `.pdp-unit`. */
const ahorro = () => screen.queryByText(/^Ahorras \d+ %$/);

describe('Ficha — el total se mueve con la cantidad', () => {
  beforeEach(() => localStorage.clear());

  it('el precio aparece UNA sola vez: no hay renglón «N × precio» (2026-11-26)', () => {
    // El renglón `.pdp-total` se agregó el 2026-11-08, cuando el grande era el UNITARIO.
    // Desde que el grande es el total, el renglón repetía la misma cifra debajo del botón.
    render(<Ficha producto={producto()} info={info} />);
    fireEvent.click(mas());
    fireEvent.click(mas());
    expect(document.querySelector('.pdp-total')).toBeNull();
    // El total ($4.50) se escribe en un solo lugar de toda la ficha.
    const ficha = document.querySelector('.pdp')?.textContent ?? '';
    expect(ficha.split('$4.50').length - 1).toBe(1);
    expect(grande()).toContain('$4.50');
  });

  it('al sumar, el precio grande cambia en cada clic', () => {
    render(<Ficha producto={producto()} info={info} />);
    expect(grande()).toContain('$1.50');

    fireEvent.click(mas());
    expect(grande()).toContain('$3.00');

    fireEvent.click(mas());
    expect(grande()).toContain('$4.50');
  });

  it('al cruzar un tramo baja el unitario Y el total lo refleja', () => {
    render(<Ficha producto={producto({ minQty: 9 })} info={info} />);

    // 9 unidades: todavía al precio de lista
    expect(unitario()).toContain('$1.50 c/u');
    expect(grande()).toContain('$13.50');

    // La décima entra en el tramo: 1.50 − 17 % = 1.2450
    fireEvent.click(mas());
    expect(unitario()).toContain('$1.25 c/u');
    expect(grande()).toContain('$12.45');
  });

  it('el precio grande es el TOTAL, y el unitario va debajo (2026-11-09)', () => {
    // Antes el grande era el unitario y el total aparecía recién al pasar de 1, así que
    // el visitante no veía lo que iba a pagar hasta sumar.
    render(<Ficha producto={producto()} info={info} />);

    expect(grande()).toContain('$1.50');
    expect(unitario()).toContain('$1.50 c/u');

    fireEvent.click(mas());
    expect(grande()).toContain('$3.00');
    expect(grande()).not.toContain('c/u');
    expect(unitario()).toContain('$1.50 c/u');
  });

  it('sin precio por cantidad, el unitario sale recién con más de una unidad', () => {
    render(<Ficha producto={producto({ priceTiers: [] })} info={info} />);
    expect(document.querySelector('.pdp-info')?.textContent).not.toContain('c/u');
    fireEvent.click(mas());
    expect(grande()).toContain('$3.00 BCV · $1.50 c/u');
  });

  it('el precio dice «$ BCV», que es la moneda publicada, y no «USD»', () => {
    render(<Ficha producto={producto()} info={info} />);
    expect(document.querySelector('.pdp-price')?.textContent).toContain('BCV');
    expect(document.querySelector('.pdp-price')?.textContent).not.toContain('USD');
  });

  it('sin tramo aplicado NO hay insignia de ahorro', () => {
    render(<Ficha producto={producto({ minQty: 9 })} info={info} />);
    expect(ahorro()).toBeNull();
    expect(unitario()).not.toContain('Ahorras');
  });

  it('con tramo aplicado dice «Ahorras 17 %», el MISMO número que la tabla (2026-11-26)', () => {
    render(<Ficha producto={producto({ minQty: 9 })} info={info} />);
    fireEvent.click(mas()); // la décima entra en el tramo de 10

    const insignia = ahorro();
    expect(insignia?.textContent).toBe('Ahorras 17 %');
    // Vive en la línea del unitario y reemplaza al viejo «Precio por mayor aplicado».
    expect(document.querySelector('.pdp-unit')?.contains(insignia)).toBe(true);
    expect(unitario()).not.toContain('Precio por mayor aplicado');

    // Y su número sale del mismo cálculo que la fila del tramo, en el MISMO render.
    const fila = document.querySelector('.pdp-tiers tr[aria-current="true"]');
    const deLaTabla = fila?.textContent?.match(/−(\d+)%/)?.[1];
    const deLaInsignia = insignia?.textContent?.match(/(\d+)/)?.[1];
    expect(deLaTabla).toBe('17');
    expect(deLaInsignia).toBe(deLaTabla);
  });

  it('al refrescarse el precio, la insignia cruza UNA vez: con su padre, no por su cuenta', () => {
    const { rerender } = render(<Ficha producto={producto({ minQty: 10 })} info={info} />);
    rerender(<Ficha producto={producto({ minQty: 10, price: 2 })} info={info} />);
    const linea = document.querySelector('.pdp-unit');
    expect(linea).toHaveAttribute('data-cruce');
    // Anidar la marca en la insignia la hacía fundirse dos veces, una dentro de la otra.
    expect(ahorro()).not.toHaveAttribute('data-cruce');
    expect(linea?.querySelectorAll('[data-cruce]')).toHaveLength(0);
  });

  it('al pasar al tramo siguiente la insignia sigue a la tabla (−27 %)', () => {
    render(<Ficha producto={producto({ minQty: 20 })} info={info} />);
    expect(ahorro()?.textContent).toBe('Ahorras 27 %');
    const fila = document.querySelector('.pdp-tiers tr[aria-current="true"]');
    expect(fila?.textContent).toContain('−27%');
  });

  it('un tramo por precio fijo que no descuenta NO dice «Ahorras 0 %»', () => {
    render(
      <Ficha
        producto={producto({ minQty: 10, priceTiers: [{ minQty: 10, unitPriceUsd: 1.5 }] })}
        info={info}
      />,
    );
    expect(ahorro()).toBeNull();
    expect(unitario()).not.toContain('Ahorras');
  });

  it('la fila del tramo aplicado lleva `aria-current` y las otras no', () => {
    render(<Ficha producto={producto({ minQty: 9 })} info={info} />);
    const filas = () => [...document.querySelectorAll('.pdp-tiers tbody tr')];
    // 9 unidades: ningún tramo aplica todavía.
    expect(filas().filter((f) => f.getAttribute('aria-current') === 'true')).toHaveLength(0);

    fireEvent.click(mas()); // 10: el primer tramo
    const [diez, veinte] = filas();
    expect(diez.getAttribute('aria-current')).toBe('true');
    expect(diez.classList.contains('on')).toBe(true);
    expect(veinte.hasAttribute('aria-current')).toBe(false);
    expect(veinte.classList.contains('on')).toBe(false);
  });

  it('no muestra «Especificaciones» aunque el producto tenga specs (2026-11-26)', () => {
    // El dato sigue en la API y en el tipo; la ficha simplemente ya no lo pinta.
    render(
      <Ficha
        producto={producto({ specs: [{ label: 'Material', value: 'PLA mate' }] })}
        info={info}
      />,
    );
    expect(screen.queryByText('Especificaciones')).toBeNull();
    expect(screen.queryByText('PLA mate')).toBeNull();
    expect(document.querySelector('.pdp-specs')).toBeNull();
  });

  it('bajar no perfora el mínimo del producto', () => {
    render(<Ficha producto={producto({ minQty: 6 })} info={info} />);
    expect(grande()).toContain('$9.00');

    fireEvent.click(menos());
    fireEvent.click(menos());
    fireEvent.click(menos());
    expect(grande()).toContain('$9.00');
    expect((screen.getByLabelText('Cantidad') as HTMLInputElement).value).toBe('6');
  });

  it('el equivalente en bolívares acompaña al TOTAL grande', () => {
    render(
      <Ficha
        producto={producto()}
        info={{ ...info, rate: { rate: 200, currencyCode: 'Bs' } }}
      />,
    );
    fireEvent.click(mas());
    // 2 × 1.50 = 3.00 -> 600 Bs
    expect(document.querySelector('.pdp-price')?.textContent).toContain('600');
  });

  it('el plazo cambia al elegir una opción que tarda más (2026-11-09)', () => {
    // La cuenta vive en `diasDeEntrega` y ya tiene sus tests; lo que se fija acá es que
    // la PANTALLA use la elección. Volver a `hechosDeFicha(p)` deja los 8 de función
    // pura en verde y la ficha prometiendo el plazo del producto.
    render(
      <Ficha
        producto={producto({
          ship: '2 días',
          leadTimeDays: 2,
          optionGroups: [
            {
              name: 'Tamaño',
              required: true,
              options: [{ value: '15 cm' }, { value: '30 cm', leadTimeDays: 5 }],
            },
          ],
        } as Partial<ProductoVitrina>)}
        info={info}
      />,
    );
    expect(screen.getByText(/Listo en 2 días/)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: '30 cm' }));
    expect(screen.getByText(/Listo en 5 días/)).toBeTruthy();
    expect(screen.queryByText(/Listo en 2 días/)).toBeNull();
  });

  it('al agregar SE VE un aviso flotante con el camino al pedido (2026-11-09)', async () => {
    // ⚠️ Se monta el `<Toaster />` a propósito y se busca el TEXTO EN PANTALLA, no
    // una llamada espiada: `toast()` sin Toaster montado es un no-op silencioso (no
    // hay error, no falla el build, no pasa nada). Un test con `vi.mock('sonner')`
    // quedaría verde justo con ese defecto puesto.
    render(
      <>
        <Ficha producto={producto()} info={info} />
        <Toaster />
      </>,
    );
    expect(screen.queryByText('Agregado a tu pedido')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: /Agregar al pedido/ }));

    expect(await screen.findByText('Agregado a tu pedido')).toBeTruthy();
    // Dice QUÉ entró: el aviso aparece lejos del botón y sin esto no se sabe de
    // cuál pieza habla.
    expect(screen.getByText('1 × Identificadores para lápices')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Ver pedido' })).toBeTruthy();
  });

  it('«Ver pedido» del aviso pide abrir el cajón', async () => {
    // El aviso vive en un portal, fuera del árbol de la ficha: no le sirve el
    // `[data-bl="cart-open"]` del encabezado, usa el evento global.
    const visto = vi.fn();
    window.addEventListener('cart:open', visto);
    try {
      render(
        <>
          <Ficha producto={producto()} info={info} />
          <Toaster />
        </>,
      );
      fireEvent.click(screen.getByRole('button', { name: /Agregar al pedido/ }));
      fireEvent.click(await screen.findByRole('button', { name: 'Ver pedido' }));
      expect(visto).toHaveBeenCalled();
    } finally {
      window.removeEventListener('cart:open', visto);
    }
  });

  it('el botón confirma solo un rato: el aviso no depende de él', () => {
    vi.useFakeTimers();
    try {
      render(<Ficha producto={producto()} info={info} />);
      fireEvent.click(screen.getByRole('button', { name: /Agregar al pedido/ }));
      expect(screen.getByRole('button', { name: 'Agregado ✓' })).toBeTruthy();
      act(() => {
        vi.advanceTimersByTime(2000);
      });
      expect(screen.getByRole('button', { name: /Agregar al pedido/ })).toBeTruthy();
    } finally {
      vi.useRealTimers();
    }
  });

  it('sin tasa configurada NO muestra un bolívar inventado', () => {
    // ⚠️ Hoy la API devuelve `rate: null` en producción. Un «≈ 0 Bs» sería peor que
    // no decir nada.
    render(<Ficha producto={producto()} info={{ ...info, rate: null }} />);
    const grande = document.querySelector('.pdp-price')?.textContent ?? '';
    expect(grande).not.toContain('≈');
    expect(grande).toContain('$1.50');
  });
});

/**
 * EL ÁRBOL QUE COBRABA DE MENOS (2026-11-11).
 *
 * Con «7 nombres» elegido se podía dejar 12 cm, que no entran, y la ficha cotizaba
 * **$9,50** cuando con los 18 cm que hacen falta son **$16,50**: $7 regalados por pedido.
 * Los recargos son los reales del catálogo de producción.
 *
 * ⚠️ Lo que se fija acá es el CABLEADO. `restricciones.ts` tiene sus 22 tests de función
 * pura y seguiría verde con la ficha ignorándola: el bug vivía justo ahí, en que nadie
 * leía la regla que el dueño ya había escrito en la etiqueta.
 */
const arbol = () =>
  producto({
    id: 'arbol-de-navidad-con-nombres',
    name: 'Árbol de Navidad con nombres',
    price: 8,
    priceTiers: [],
    custom: true,
    minQty: 1,
    optionGroups: [
      {
        name: 'Tamaño',
        required: true,
        options: [
          { value: '12 cm', priceDeltaUsd: 0 },
          { value: '18 cm', priceDeltaUsd: 7 },
          { value: '26 cm', priceDeltaUsd: 22 },
        ],
      },
      {
        name: 'Nombres',
        required: true,
        options: [
          { value: 'Hasta 6 nombres', priceDeltaUsd: 0 },
          { value: '7 nombres · desde 18 cm', priceDeltaUsd: 1.5 },
        ],
      },
    ],
  });

const precioGrande = () => document.querySelector('.pdp-price')?.textContent ?? '';
const botonOpcion = (texto: string | RegExp) => screen.getByRole('button', { name: texto });

describe('Ficha — 7 nombres no entran en 12 cm', () => {
  beforeEach(() => localStorage.clear());

  it('al elegir 7 nombres, 12 cm queda bloqueado y el tamaño sube a 18 cm', () => {
    render(<Ficha producto={arbol()} info={info} />);
    // Arranca en la primera de cada grupo: 12 cm + hasta 6 nombres = $8,00.
    expect(precioGrande()).toContain('$8.00');

    fireEvent.click(botonOpcion(/7 nombres/));

    // 8 + 7 (18 cm) + 1,50 = 16,50. Antes de esto daba 9,50.
    expect(precioGrande()).toContain('$16.50');
    expect((botonOpcion(/12 cm/) as HTMLButtonElement).disabled).toBe(true);
    expect((botonOpcion(/^18 cm/) as HTMLButtonElement).getAttribute('aria-pressed')).toBe('true');
  });

  it('DICE que cambió el tamaño, porque el precio subió sin que nadie lo pidiera', () => {
    render(<Ficha producto={arbol()} info={info} />);
    fireEvent.click(botonOpcion(/7 nombres/));
    expect(screen.getByRole('status').textContent).toContain('18 cm');
  });

  it('con hasta 6 nombres los tres tamaños siguen disponibles', () => {
    // El hermano alcanzable: sin él, una ficha que bloqueara 12 cm SIEMPRE pasaría el
    // primer test.
    render(<Ficha producto={arbol()} info={info} />);
    expect((botonOpcion(/12 cm/) as HTMLButtonElement).disabled).toBe(false);
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('pide los nombres recién al intentar agregar, y no agrega sin ellos', () => {
    render(<Ficha producto={arbol()} info={info} />);
    const cuadro = screen.getByLabelText('Escribe los nombres, uno por línea');
    expect(document.querySelector('.pdp-custom-error')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: /agregar/i }));
    expect(screen.getByRole('alert')).toHaveTextContent('Escribe los nombres, uno por línea.');
    expect(cuadro).toHaveFocus();
    expect(leer()).toHaveLength(0);

    fireEvent.change(cuadro, { target: { value: 'Ana\nLuis' } });
    expect(screen.queryByRole('alert')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /agregar/i }));
    expect(leer()).toHaveLength(1);
  });

  it('pasarse de los nombres pagados lo dice al escribir y no deja agregar', () => {
    render(<Ficha producto={arbol()} info={info} />);
    fireEvent.change(screen.getByLabelText('Escribe los nombres, uno por línea'), {
      target: { value: 'A\nB\nC\nD\nE\nF\nG' },
    });
    expect(screen.getByText(/Escribiste 7 y elegiste 6/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /agregar/i }));
    expect(leer()).toHaveLength(0);
  });
});

/**
 * «3 × ÁRBOL» CON UN SOLO NOMBRE (2026-11-12). El primer pedido real traía tres árboles y
 * «Benedetto»: no se entendía si el nombre era de los tres ni si de verdad quería tres.
 */
describe('Ficha — nombres con más de una unidad', () => {
  beforeEach(() => localStorage.clear());

  const NOMBRES = 'Escribe los nombres, uno por línea';
  const agregarBtn = () => screen.getByRole('button', { name: /agregar/i }) as HTMLButtonElement;
  const subirA3 = () => {
    fireEvent.click(screen.getByLabelText('más'));
    fireEvent.click(screen.getByLabelText('más'));
  };

  it('con 1 unidad NO pregunta nada', () => {
    render(<Ficha producto={arbol()} info={info} />);
    expect(screen.queryByText(/mismos nombres/)).toBeNull();
  });

  it('con 3 unidades pregunta, y sin respuesta no deja agregar aunque haya nombres', () => {
    render(<Ficha producto={arbol()} info={info} />);
    fireEvent.change(screen.getByLabelText(NOMBRES), { target: { value: 'Benedetto' } });
    subirA3();
    expect(screen.getByText('¿Los mismos nombres para las 3 unidades?')).toBeTruthy();
    fireEvent.click(agregarBtn());
    expect(leer()).toHaveLength(0);
    expect(screen.getByRole('alert')).toHaveTextContent('Dinos si los nombres son los mismos');
    expect(screen.getByLabelText('Sí')).toHaveFocus();
    fireEvent.click(screen.getByLabelText('Sí'));
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('«Sí» deja agregar y el renglón guarda que son los mismos para todas', () => {
    render(<Ficha producto={arbol()} info={info} />);
    fireEvent.change(screen.getByLabelText(NOMBRES), { target: { value: 'Benedetto' } });
    subirA3();
    fireEvent.click(screen.getByLabelText('Sí'));
    fireEvent.click(agregarBtn());
    const guardado = JSON.parse(localStorage.getItem('bl_cart_v1') ?? '[]');
    expect(guardado[0].qty).toBe(3);
    expect(guardado[0].mismosNombres).toBe(true);
  });

  it('«No» explica cómo pedirlas por separado, sigue bloqueado, y «Dejar en 1» lo resuelve', () => {
    render(<Ficha producto={arbol()} info={info} />);
    fireEvent.change(screen.getByLabelText(NOMBRES), { target: { value: 'Benedetto' } });
    subirA3();
    fireEvent.click(screen.getByLabelText('No'));
    expect(screen.getByText(/agrégalas una por una/)).toBeTruthy();
    fireEvent.click(agregarBtn());
    expect(leer()).toHaveLength(0);
    fireEvent.click(screen.getByRole('button', { name: 'Dejar en 1' }));
    expect((screen.getByLabelText('Cantidad') as HTMLInputElement).value).toBe('1');
    expect(screen.queryByText(/mismos nombres/)).toBeNull();
    fireEvent.click(agregarBtn());
    expect(leer()).toHaveLength(1);
  });
});

/**
 * PERSONALIZACIÓN OBLIGATORIA (2026-12-25). «Nuestro Infinito» se agregaba con el cuadro
 * vacío, o sea sin el dato con el que se fabrica. La casilla la marca el dueño en el panel.
 */
describe('Ficha — personalización obligatoria', () => {
  beforeEach(() => localStorage.clear());

  const AYUDA = 'Ej.: iniciales Y y J, texto 31/01/2026, rojo con blanco';
  const AVISO = 'Escribe la personalización para agregarlo al pedido.';
  const infinito = (extra: Partial<ProductoVitrina> = {}) =>
    producto({
      id: 'nuestro-infinito',
      name: 'Nuestro Infinito',
      priceTiers: [],
      custom: true,
      customRequired: true,
      customHint: AYUDA,
      ...extra,
    });
  const cuadro = () => screen.getByLabelText('Personalización') as HTMLTextAreaElement;
  const agregarBtn = () => screen.getByRole('button', { name: /Agregar al pedido/ });
  const guardado = () => JSON.parse(localStorage.getItem('bl_cart_v1') ?? '[]');

  it('el título no dice «(opcional)» y el cuadro muestra la ayuda del producto', () => {
    render(<Ficha producto={infinito()} info={info} />);
    expect(document.querySelector('.pdp-custom h4')?.textContent).toBe('Personalización');
    expect(cuadro().placeholder).toBe(AYUDA);
    // El aviso no regaña antes de tiempo: sale al intentar.
    expect(screen.queryByText(AVISO)).toBeNull();
  });

  it.each(['', '   ', ' \n '])('con el cuadro en %j no agrega, avisa y lleva el foco al cuadro', (texto) => {
    render(<Ficha producto={infinito()} info={info} />);
    fireEvent.change(cuadro(), { target: { value: texto } });
    fireEvent.click(agregarBtn());
    expect(guardado()).toEqual([]);
    const aviso = screen.getByRole('alert');
    expect(aviso.textContent).toBe(AVISO);
    expect(document.querySelector('.pdp-custom')?.contains(aviso)).toBe(true);
    expect(cuadro()).toHaveAttribute('aria-invalid', 'true');
    expect(document.activeElement).toBe(cuadro());
  });

  it('al escribir se va el aviso, y ahora sí agrega con la nota', () => {
    render(<Ficha producto={infinito()} info={info} />);
    fireEvent.click(agregarBtn());
    fireEvent.change(cuadro(), { target: { value: ' Y y J ' } });
    expect(screen.queryByText(AVISO)).toBeNull();
    fireEvent.click(agregarBtn());
    expect(guardado()[0]).toMatchObject({ customNote: 'Y y J', notaObligatoria: true });
    // Tras agregar, el cuadro se limpia: no es un error nuevo.
    expect(screen.queryByText(AVISO)).toBeNull();
  });

  it('opcional: dice «(opcional)», conserva el texto de siempre y agrega vacío', () => {
    render(<Ficha producto={infinito({ customRequired: false, customHint: null })} info={info} />);
    expect(document.querySelector('.pdp-custom h4')?.textContent).toBe('Personalización (opcional)');
    expect(cuadro().placeholder).toBe('Cuéntanos qué quieres (nombre, logo, color…).');
    fireEvent.click(agregarBtn());
    expect(guardado()).toHaveLength(1);
    expect(guardado()[0]).not.toHaveProperty('notaObligatoria');
  });

  it('el árbol con nombres conserva su pantalla aunque se le marque la casilla', () => {
    render(<Ficha producto={{ ...arbol(), customRequired: true, customHint: AYUDA }} info={info} />);
    expect(screen.getByLabelText('Escribe los nombres, uno por línea')).toBeTruthy();
    expect(screen.queryByLabelText('Personalización')).toBeNull();
    fireEvent.click(agregarBtn());
    expect(guardado()).toHaveLength(0);
  });
});

describe('Ficha — campos de personalización y foto', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    history.replaceState(history.state, '', '/');
    vi.mocked(pedirUrlDeFoto).mockReset().mockResolvedValue({ key: 'k', url: 'https://fotos/x.png' });
  });

  const c = (over: Partial<CampoApi> & { id: string; label: string }): CampoApi => ({
    type: 'TEXT', maxLength: 24, options: [], hint: null, required: true, onlyFor: null, ...over,
  });
  const LLAVEROS = producto({
    id: 'par',
    name: 'Par de llaveros',
    price: 3,
    priceTiers: [],
    custom: true,
    customRequired: true,
    optionGroups: [
      { name: 'Modelo', required: true, options: [{ value: 'Gatitos' }, { value: 'Canción', priceDeltaUsd: 2 }] },
    ],
    customFields: [
      c({ id: 'ini', label: 'Inicial', maxLength: 1, hint: 'Ej.: Y' }),
      c({ id: 'c1', label: 'Color 1', type: 'LIST', maxLength: null, options: ['Rojo', 'Blanco'] }),
      c({ id: 'url', label: 'Enlace de la canción', type: 'LINK', maxLength: null, onlyFor: { group: 'Modelo', value: 'Canción' } }),
    ],
  });
  const conFotos = { ...info, storageReady: true };
  const montar = (p = LLAVEROS, i: InfoApi = info) => render(<Ficha producto={p} info={i} />);
  const escribir = (etiqueta: string, value: string) =>
    fireEvent.change(screen.getByLabelText(etiqueta), { target: { value } });
  const enviar = () => fireEvent.click(screen.getByRole('button', { name: /Agregar al pedido|Guardar en el pedido/ }));
  const guardado = () => JSON.parse(localStorage.getItem('bl_cart_v1') ?? '[]');

  it('muestra los campos EN LUGAR del cuadro único', () => {
    montar();
    expect(screen.queryByLabelText('Personalización')).toBeNull();
    expect((screen.getByLabelText('Inicial') as HTMLInputElement).placeholder).toBe('Ej.: Y');
    expect(screen.queryByText(/^(Falta|Escribe|Elige «)/)).toBeNull();
  });

  it('si faltan, no agrega: avisa junto a cada campo y lleva el foco al primero', () => {
    montar();
    enviar();
    expect(guardado()).toEqual([]);
    for (const etiqueta of ['Inicial', 'Color 1']) {
      const campo = screen.getByLabelText(etiqueta);
      expect(campo).toHaveAttribute('aria-invalid', 'true');
      expect(document.getElementById(campo.getAttribute('aria-describedby') ?? '')?.textContent).toContain(etiqueta);
    }
    expect(document.activeElement).toBe(screen.getByLabelText('Inicial'));
    escribir('Inicial', 'Y');
    expect(screen.getByLabelText('Inicial')).not.toHaveAttribute('aria-invalid');
  });

  it('completo, agrega cada dato con su nombre y deja los campos limpios', () => {
    montar();
    escribir('Inicial', 'YJ');
    expect((screen.getByLabelText('Inicial') as HTMLInputElement).value).toBe('Y');
    escribir('Color 1', 'Rojo');
    enviar();
    expect(guardado()[0].campos).toEqual([
      { id: 'ini', campo: 'Inicial', valor: 'Y' },
      { id: 'c1', campo: 'Color 1', valor: 'Rojo' },
    ]);
    expect(guardado()[0]).not.toHaveProperty('customNote');
    expect((screen.getByLabelText('Inicial') as HTMLInputElement).value).toBe('');
  });

  it('el enlace se pide solo con «Canción», y al cambiar de modelo no se cuela', () => {
    montar();
    escribir('Inicial', 'Y');
    escribir('Color 1', 'Rojo');
    expect(screen.queryByLabelText('Enlace de la canción')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Canción/ }));
    enviar();
    expect(guardado()).toEqual([]);
    escribir('Enlace de la canción', 'open.spotify.com/track/1');
    fireEvent.click(screen.getByRole('button', { name: /Gatitos/ }));
    enviar();
    expect(guardado()[0].campos.map((d: { id: string }) => d.id)).toEqual(['ini', 'c1']);
  });

  it('un producto que pide nombres y tiene campos usa los campos, y no queda bloqueado', () => {
    montar({ ...LLAVEROS, optionGroups: [{ name: 'Nombres', required: true, options: [{ value: 'Hasta 6 nombres' }] }] });
    escribir('Inicial', 'Y');
    escribir('Color 1', 'Rojo');
    enviar();
    expect(guardado()).toHaveLength(1);
  });

  describe('campos de color', () => {
    const VARIOS = ['Rojo', 'Azul', 'Verde', 'Gris', 'Rosado', 'Dorado', 'Negro', 'Blanco', 'Galaxia'];
    const conColor = (options: string[], over: Partial<CampoApi> = {}) => ({
      ...LLAVEROS,
      customFields: [
        c({ id: 'c1', label: 'Color 1', type: 'LIST', maxLength: null, options, swatches: { Rojo: '#c62828' }, ...over }),
      ],
    });

    it('se elige por la muestra y guarda LO MISMO que la lista', () => {
      montar(conColor(['Rojo', 'Blanco']));
      fireEvent.click(screen.getByRole('radio', { name: 'Rojo' }));
      expect(screen.getByRole('radio', { name: 'Rojo' })).toBeChecked();
      expect(screen.getByText(': Rojo')).toBeInTheDocument();
      enviar();
      expect(guardado()[0].campos).toEqual([{ id: 'c1', campo: 'Color 1', valor: 'Rojo' }]);
    });

    // Radix abre con el teclado en jsdom; el puntero necesita APIs que no tiene.
    const lista = () => screen.getByRole('combobox', { name: 'Color 1' });
    const elegir = (nombre: string) => {
      Element.prototype.hasPointerCapture ??= () => false;
      Element.prototype.scrollIntoView ??= () => {};
      fireEvent.keyDown(lista(), { key: 'ArrowDown' });
      fireEvent.keyDown(screen.getByRole('option', { name: nombre }), { key: 'Enter' });
    };

    it('con 4 se ven todos; con 5 pasa a una lista', () => {
      const { unmount } = montar(conColor(VARIOS.slice(0, 4)));
      expect(screen.getAllByRole('radio')).toHaveLength(4);
      unmount();
      montar(conColor(VARIOS.slice(0, 5)));
      expect(screen.queryByRole('radio')).toBeNull();
      expect(lista()).toHaveTextContent('Elige un color');
    });

    it('la lista trae la bolita y el nombre de cada color, «Otro color» al final, y guarda lo mismo', () => {
      montar(conColor(VARIOS));
      fireEvent.keyDown(lista(), { key: 'ArrowDown' });
      const opciones = screen.getAllByRole('option');
      expect(opciones.map((o) => o.textContent)).toEqual([...VARIOS, 'Otro color (por consultar)']);
      expect(opciones[0].querySelector('i')).toHaveStyle({ background: '#c62828' });
      fireEvent.keyDown(opciones[0], { key: 'Enter' });
      expect(lista()).toHaveTextContent('Rojo');
      expect(lista().querySelector('i')).toHaveStyle({ background: '#c62828' });
      enviar();
      expect(guardado()[0].campos).toEqual([{ id: 'c1', campo: 'Color 1', valor: 'Rojo' }]);
    });

    it('«Otro color» avisa que se consulta y entra al pedido', () => {
      montar(conColor(VARIOS));
      expect(screen.queryByText(/qué color buscas/)).toBeNull();
      elegir('Otro color (por consultar)');
      expect(screen.getByText(/Dinos por WhatsApp qué color buscas/)).toBeInTheDocument();
      enviar();
      expect(guardado()[0].campos[0].valor).toBe('Otro color (por consultar)');
    });

    it('la lista sin elegir avisa y se lleva el foco', () => {
      montar(conColor(VARIOS));
      enviar();
      expect(guardado()).toEqual([]);
      expect(lista()).toHaveAttribute('aria-invalid', 'true');
      expect(lista()).toHaveFocus();
    });

    it('la lista opcional se puede volver a dejar vacía', () => {
      montar(conColor(VARIOS, { required: false }));
      elegir('Rojo');
      elegir('Sin elegir');
      expect(lista()).toHaveTextContent('Elige un color');
    });

    it('sin elegir avisa y lleva el foco a ESE campo, aunque antes haya otro de color', () => {
      const p = conColor(['Rojo', 'Blanco']);
      p.customFields.push({ ...p.customFields[0], id: 'c2', label: 'Color 2' });
      montar(p);
      fireEvent.click(screen.getAllByRole('radio', { name: 'Rojo' })[0]);
      enviar();
      expect(guardado()).toEqual([]);
      const segundo = screen.getByRole('radiogroup', { name: 'Color 2' });
      expect(segundo).toHaveAttribute('aria-invalid', 'true');
      expect(segundo).toContainElement(document.activeElement as HTMLElement);
      expect(screen.getByText('Elige «Color 2».')).toBeInTheDocument();
    });

    it('uno opcional se puede volver a dejar vacío', () => {
      montar(conColor(['Rojo', 'Blanco'], { required: false }));
      const rojo = screen.getByRole('radio', { name: 'Rojo' });
      fireEvent.click(rojo);
      fireEvent.click(rojo);
      expect(rojo).not.toBeChecked();
    });
  });

  describe('foto', () => {
    const boton = () => screen.queryByText('Agregar una foto');
    it('encendida se ofrece, con campos y sin campos; apagada no', () => {
      const { unmount } = montar(LLAVEROS, conFotos);
      expect(boton()).toBeTruthy();
      unmount();
      const otra = montar({ ...LLAVEROS, customFields: [] }, conFotos);
      expect(boton()).toBeTruthy();
      otra.unmount();
      montar({ ...LLAVEROS, customPhoto: false }, conFotos);
      expect(boton()).toBeNull();
    });

    it('se sube diciendo de qué producto es, y el enlace queda en el pedido', async () => {
      URL.createObjectURL = vi.fn(() => 'blob:x');
      URL.revokeObjectURL = vi.fn();
      montar({ ...LLAVEROS, customFields: [], customRequired: false }, conFotos);
      const archivo = new File(['x'], 'x.png', { type: 'image/png' });
      fireEvent.change(document.querySelector('input[type=file]')!, { target: { files: [archivo] } });
      enviar();
      await waitFor(() => expect(guardado()).toHaveLength(1));
      expect(pedirUrlDeFoto).toHaveBeenCalledWith(archivo, 'par');
      expect(guardado()[0]).toMatchObject({ customImageKey: 'k', customImageUrl: 'https://fotos/x.png' });
    });
  });

  describe('completar una línea del carrito', () => {
    const VIEJA = { id: 'par', qty: 2, opts: { Modelo: 'Canción' }, unit: 5, customNote: 'rojo, Perfect', nombre: 'Par' };
    const abrirPara = (item: Record<string, unknown>) => {
      localStorage.setItem('bl_cart_v1', JSON.stringify([item]));
      sessionStorage.setItem('bl_completar', JSON.stringify({ id: 'par', clave: claveDe(leer()[0]) }));
      history.replaceState(history.state, '', '/producto/par/#completar');
    };

    it('abre con lo elegido y la nota anterior a la vista, y al guardar reemplaza la línea', () => {
      abrirPara(VIEJA);
      montar();
      expect(screen.getByText(/rojo, Perfect/)).toBeTruthy();
      expect(screen.getByRole('button', { name: /Canción/ })).toHaveAttribute('aria-pressed', 'true');
      escribir('Inicial', 'Y');
      escribir('Color 1', 'Rojo');
      escribir('Enlace de la canción', 'https://youtu.be/x');
      enviar();
      expect(guardado()).toHaveLength(1);
      expect(guardado()[0]).toMatchObject({ qty: 2, opts: { Modelo: 'Canción' } });
      expect(guardado()[0]).not.toHaveProperty('customNote');
      expect(location.hash).toBe('');
      expect(screen.queryByText(/rojo, Perfect/)).toBeNull();
    });

    it('baja sola hasta los datos: arriba de todo está la foto y en el teléfono no se ven', () => {
      const bajar = vi.fn();
      Element.prototype.scrollIntoView = bajar;
      abrirPara(VIEJA);
      montar();
      expect(bajar.mock.contexts[0]).toHaveClass('pdp-completar');
    });

    it('conserva los datos que siguen valiendo', () => {
      abrirPara({ ...VIEJA, customNote: undefined, campos: [{ id: 'ini', campo: 'Inicial', valor: 'Y' }, { id: 'c1', campo: 'Color 1', valor: 'Verde' }] });
      montar();
      expect((screen.getByLabelText('Inicial') as HTMLInputElement).value).toBe('Y');
      expect((screen.getByLabelText('Color 1') as HTMLSelectElement).value).toBe('');
    });

    it('entrar normal a la ficha no toca el carrito viejo', () => {
      abrirPara(VIEJA);
      history.replaceState(history.state, '', '/producto/par/');
      montar();
      expect(screen.queryByText(/rojo, Perfect/)).toBeNull();
    });
  });
});

describe('la ficha dice que el precio por cantidad se puede combinar (2026-12-26)', () => {
  const diseno = {
    name: 'Diseño',
    required: true,
    options: ['Estrella', 'Árbol'].map((value) => ({ value })),
  };

  it('personalizable: diseños y nombres', () => {
    render(<Ficha producto={producto({ custom: true })} info={info} />);
    expect(screen.getByText('Puedes combinar diseños y nombres.')).toBeTruthy();
  });

  it('solo con opciones: opciones distintas', () => {
    render(<Ficha producto={producto({ optionGroups: [diseno] })} info={info} />);
    expect(screen.getByText('Puedes combinar opciones distintas.')).toBeTruthy();
  });

  it('sin nada que combinar, o sin precio por cantidad, no dice nada', () => {
    const { unmount } = render(<Ficha producto={producto()} info={info} />);
    expect(screen.queryByText(/Puedes combinar/)).toBeNull();
    unmount();
    render(<Ficha producto={producto({ custom: true, priceTiers: [] })} info={info} />);
    expect(screen.queryByText(/Puedes combinar/)).toBeNull();
  });
});

describe('La barra de compra del teléfono', () => {
  let avisar: (aLaVista: boolean) => void = () => {};
  beforeEach(() => {
    localStorage.clear();
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        constructor(cb: IntersectionObserverCallback) {
          avisar = (isIntersecting) =>
            act(() => cb([{ isIntersecting } as IntersectionObserverEntry], {} as IntersectionObserver));
        }
        observe() {}
        disconnect() {}
      },
    );
  });
  afterEach(() => vi.unstubAllGlobals());
  const barra = () => screen.queryByRole('region', { name: 'Comprar' });

  it('sale solo cuando el botón de la ficha no está a la vista', () => {
    render(<Ficha producto={producto()} info={info} />);
    expect(barra()).toBeNull();
    avisar(false);
    expect(barra()).toBeInTheDocument();
    avisar(true);
    expect(barra()).toBeNull();
  });

  it('muestra el total de la cantidad elegida y agrega lo mismo que el botón de la ficha', () => {
    render(<Ficha producto={producto()} info={info} />);
    fireEvent.click(mas());
    avisar(false);
    const b = barra() as HTMLElement;
    expect(b).toHaveTextContent('$3.00');
    fireEvent.click(b.querySelector('button') as HTMLButtonElement);
    expect(leer().map((i) => [i.id, i.qty])).toEqual([['identificadores-para-lapices', 2]]);
  });
});
