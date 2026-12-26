import { describe, expect, it } from 'vitest';
import { formatoMonto, itemsParaPedido, mensajeConsulta, mensajePedido, precioRenglon, problemasDelPedido, totalPedido, unidadesPorProducto, validarContacto } from './pedido';
import type { ItemCarrito } from './carrito';
import type { InfoApi } from './api';

const info: InfoApi = {
  businessName: 'Banano Lab',
  whatsappPhone: '04121234567',
  currency: 'VES',
  rate: { rate: 40, currencyCode: 'Bs' },
  storageReady: false,
};

describe('itemsParaPedido', () => {
  it('manda slug/qty/options y la personalización, pero NUNCA el precio ni el display', () => {
    const items: ItemCarrito[] = [
      {
        id: 'taza',
        qty: 2,
        opts: { Color: 'Rojo' },
        unit: 25.5,
        customNote: 'con nombre',
        customImageKey: 'org/custom-uploads/x.png',
        nombre: 'Taza',
        priceTiers: [{ minQty: 3, discountPct: 0.1 }],
        minQty: 1,
      },
    ];
    const lineas = itemsParaPedido(items);
    expect(lineas).toEqual([
      { slug: 'taza', qty: 2, options: { Color: 'Rojo' }, customNote: 'con nombre', customImageKey: 'org/custom-uploads/x.png' },
    ]);
    // Ni el precio ni los datos de display viajan como CAMPOS (el servidor recalcula).
    // Se chequea por propiedad, no por substring: el valor de customNote puede contener
    // la palabra "nombre" sin que exista el campo `nombre`.
    expect(lineas[0]).not.toHaveProperty('unit');
    expect(lineas[0]).not.toHaveProperty('priceTiers');
    expect(lineas[0]).not.toHaveProperty('nombre');
    expect(lineas[0]).not.toHaveProperty('minQty');
    expect(lineas[0]).not.toHaveProperty('imagen');
  });

  it('omite customNote/customImageKey cuando no hay', () => {
    const lineas = itemsParaPedido([{ id: 'llavero', qty: 1, opts: {}, unit: 5 }]);
    expect(lineas).toEqual([{ slug: 'llavero', qty: 1, options: {} }]);
  });
});

describe('validarContacto', () => {
  it('nombre corto → mensaje', () => {
    expect(validarContacto({ name: 'A', phone: '04121234567' })).toBe('Escribe tu nombre.');
  });
  it('teléfono con menos de 7 dígitos → mensaje', () => {
    expect(validarContacto({ name: 'Evan', phone: '123' })).toBe('Escribe un WhatsApp válido.');
  });
  it('datos válidos → null', () => {
    expect(validarContacto({ name: 'Evan', phone: '0412 1234567' })).toBeNull();
  });
});

describe('precioRenglon / totalPedido', () => {
  it('aplica el tramo denormalizado por la cantidad ACTUAL del renglón', () => {
    // unit congelado = 10; con qty 3 aplica el tramo (−10%) → 9 c/u.
    const item: ItemCarrito = { id: 'taza', qty: 3, opts: {}, unit: 10, priceTiers: [{ minQty: 2, discountPct: 0.1 }] };
    expect(precioRenglon(item, item.qty)).toBe(9);
    expect(totalPedido([item])).toBe(27);
  });
  it('sin tramos, el unitario es el congelado', () => {
    expect(precioRenglon({ id: 'x', qty: 5, opts: {}, unit: 4 }, 5)).toBe(4);
  });
});

describe('el tramo suma TODAS las líneas del mismo producto (2026-12-26)', () => {
  // ⚠️ La MISMA tabla está en `store-requests.service.spec.ts` de calc3d-api, contra el
  // servidor y el encargo: si se toca un caso acá, va también allá.
  const ADORNO = {
    unit: 3,
    priceTiers: [
      { minQty: 5, unitPriceUsd: 2.4 },
      { minQty: 10, unitPriceUsd: 2.1 },
    ],
  };
  const IDENTIFICADOR = {
    unit: 1.5,
    priceTiers: [
      { minQty: 10, unitPriceUsd: 1.25 },
      { minQty: 20, unitPriceUsd: 1.1 },
    ],
  };
  const SIN_TRAMOS = { unit: 8 };
  const unos = (n: number) => Array<number>(n).fill(1);
  const lineas = (ficha: Pick<ItemCarrito, 'unit' | 'priceTiers'>, cantidades: number[], id = 'p'): ItemCarrito[] =>
    cantidades.map((qty, i) => ({ id, qty, opts: {}, nombre: 'P', customNote: `Nombre ${i}`, ...ficha }));

  it.each([
    ['adorno, una línea de 10', ADORNO, [10], 21],
    ['adorno, 10 nombres distintos', ADORNO, unos(10), 21],
    ['adorno, 9 + 3', ADORNO, [9, 3], 25.2],
    ['adorno, 2 + 2: no llega al tramo', ADORNO, [2, 2], 12],
    ['identificadores, una línea de 10', IDENTIFICADOR, [10], 12.5],
    ['identificadores, 20 nombres distintos', IDENTIFICADOR, unos(20), 22],
    ['sin precio por cantidad, 10 líneas', SIN_TRAMOS, unos(10), 80],
  ])('%s: el total y el WhatsApp dicen lo mismo', (_caso, ficha, cantidades, total) => {
    const items = lineas(ficha, cantidades);
    expect(totalPedido(items)).toBeCloseTo(total, 6);
    expect(mensajePedido({ items, info })).toContain(`Total: $${total.toFixed(2)} BCV`);
  });

  it('cada renglón del WhatsApp lleva el unitario del tramo compartido', () => {
    const msg = mensajePedido({ items: lineas(ADORNO, unos(10)), info });
    expect(msg.match(/— \$2\.10 c\/u/g)).toHaveLength(10);
  });

  it('NO suma las unidades de OTRO producto', () => {
    const items = [...lineas(ADORNO, [4], 'a'), ...lineas(IDENTIFICADOR, [9], 'b')];
    expect([...unidadesPorProducto(items)]).toEqual([['a', 4], ['b', 9]]);
    expect(totalPedido(items)).toBe(25.5);
  });

  it('cada línea cobra SU recargo encima del tramo compartido', () => {
    const priceTiers = [{ minQty: 10, unitPriceUsd: 20 }];
    const items: ItemCarrito[] = [
      { id: 'llavero', qty: 6, opts: { Tamaño: 'Chico' }, unit: 24, priceTiers },
      { id: 'llavero', qty: 4, opts: { Tamaño: 'Grande' }, unit: 25.5, recargo: 1.5, priceTiers },
    ];
    // 6 × 20 + 4 × 21,50
    expect(totalPedido(items)).toBe(206);
  });
});

describe('mensajePedido', () => {
  it('arma líneas con nombre, cantidad y precio, el total y el equivalente en Bs', () => {
    const items: ItemCarrito[] = [{ id: 'taza', qty: 2, opts: { Color: 'Rojo' }, unit: 10, nombre: 'Taza' }];
    const msg = mensajePedido({ items, info, nombre: 'Evan' });
    expect(msg).toContain('soy Evan');
    expect(msg).toContain('2 × Taza');
    expect(msg).toContain('Color: Rojo');
    // «BCV» y no «USD»: lo publicado esta en dolares BCV, que no es el dolar del costeo.
    expect(msg).toContain('Total: $20.00 BCV');
    expect(msg).toContain('Bs'); // equivalente a la tasa
  });
});

describe('el pedido nunca sale roto (2026-11-12)', () => {
  const rojo = (qty: number): ItemCarrito => ({ id: 'cas', qty, opts: {}, unit: 7, nombre: 'Cascanueces' });

  it('con 1e60 NO se arma el mensaje: lanza y dice qué corregir', () => {
    expect(() => mensajePedido({ items: [rojo(1e60)], info })).toThrow(/Cascanueces/);
    expect(problemasDelPedido([rojo(1e60)])[0].texto).toContain('999 unidades');
  });

  it.each([1e60, 1e21, -5, 0, 2.5, 999999, NaN, Infinity])('problemasDelPedido rechaza qty %s', (q) => {
    expect(problemasDelPedido([rojo(q)])).toHaveLength(1);
  });

  it('señala el RENGLÓN que falla', () => {
    const p = problemasDelPedido([rojo(1), rojo(5000)]);
    expect(p.map((x) => x.renglon)).toEqual([2]);
  });

  it('un precio no finito también bloquea', () => {
    const roto: ItemCarrito = { id: 'x', qty: 1, opts: {}, unit: Infinity };
    expect(problemasDelPedido([roto])).toHaveLength(1);
  });

  it('un pedido válido no tiene problemas', () => {
    expect(problemasDelPedido([rojo(1), rojo(999)])).toEqual([]);
  });

  it.each([1, 3, 999])('el mensaje con qty %s no lleva «e+», NaN ni Infinity', (q) => {
    const msg = mensajePedido({ items: [rojo(q)], info });
    expect(msg).not.toMatch(/e\+/i);
    expect(msg).not.toContain('NaN');
    expect(msg).not.toContain('Infinity');
    expect(msg).toContain('$7.00 c/u');
  });

  it('formatoMonto: 2 decimales y jamás notación científica', () => {
    expect(formatoMonto(7)).toBe('7.00');
    expect(formatoMonto(7e60)).not.toMatch(/e/i);
    expect(formatoMonto(1234.5)).toBe('1234.50');
    expect(formatoMonto(NaN)).toBe('—');
    expect(formatoMonto(Infinity)).toBe('—');
  });
});

describe('los nombres bajo su renglón (2026-11-12)', () => {
  const arbol = (extra: Partial<ItemCarrito> = {}): ItemCarrito => ({
    id: 'arbol',
    qty: 3,
    opts: { Tamaño: '15 cm', Nombres: 'Hasta 6 nombres' },
    unit: 7,
    nombre: 'Árbol de Navidad con nombres',
    customNote: 'Benedetto',
    ...extra,
  });
  const otro: ItemCarrito = { id: 'cas', qty: 1, opts: {}, unit: 7, nombre: 'Cascanueces' };

  it('«(mismos nombres para los 3)» e indentados, antes del renglón siguiente', () => {
    const msg = mensajePedido({ items: [arbol({ mismosNombres: true }), otro], info });
    expect(msg).toContain(
      '• 3 × Árbol de Navidad con nombres (Tamaño: 15 cm · Nombres: Hasta 6 nombres) — $7.00 c/u\n' +
        '   (mismos nombres para los 3)\n' +
        '   Benedetto\n' +
        '• 1 × Cascanueces',
    );
  });

  it('varios nombres: cada uno indentado', () => {
    const msg = mensajePedido({ items: [arbol({ mismosNombres: true, customNote: 'Ana\nLuis' })], info });
    expect(msg).toContain('   Ana\n   Luis');
  });

  it('con 1 unidad no lleva la aclaración', () => {
    const msg = mensajePedido({ items: [arbol({ qty: 1 })], info });
    expect(msg).not.toContain('mismos nombres');
    expect(msg).toContain('   Benedetto');
  });

  it('3 unidades con nombres SIN aclarar no se pueden mandar', () => {
    expect(problemasDelPedido([arbol()])[0].texto).toContain('Aclara los nombres');
    expect(problemasDelPedido([arbol({ mismosNombres: false })])).toHaveLength(1);
    expect(problemasDelPedido([arbol({ mismosNombres: true })])).toEqual([]);
  });

  it('una nota de un producto que NO pide nombres no se cuestiona', () => {
    const taza: ItemCarrito = { id: 'taza', qty: 3, opts: { Color: 'Rojo' }, unit: 5, customNote: 'Feliz cumple' };
    expect(problemasDelPedido([taza])).toEqual([]);
  });
});

describe('mensajeConsulta con los detalles opcionales (2026-12-18)', () => {
  const info = { businessName: 'Banano Lab' };

  it('sin ningún detalle, el mensaje es EXACTAMENTE el de siempre', () => {
    // Los chips solo completan: quien no toca ninguno manda lo mismo que antes, sin
    // líneas vacías ni rótulos colgando.
    expect(mensajeConsulta(info, 'una maceta de 20 cm', {})).toBe('Hola Banano Lab, una maceta de 20 cm');
  });

  it('cada detalle elegido suma UNA línea, en el orden de los grupos y no en el de los clics', () => {
    const mensaje = mensajeConsulta(info, 'una maceta de 20 cm', {
      plazo: 'Sin apuro',
      cantidad: '2 a 10',
      destino: 'Mi negocio',
    });
    expect(mensaje).toBe(
      'Hola Banano Lab, una maceta de 20 cm\n\nCantidad: 2 a 10\nEs para: mi negocio\nPara cuándo: sin apuro',
    );
  });

  it('un grupo sin elegir no deja su rótulo', () => {
    const mensaje = mensajeConsulta(info, 'una maceta de 20 cm', { cantidad: 'Más de 50' });
    expect(mensaje).toBe('Hola Banano Lab, una maceta de 20 cm\n\nCantidad: más de 50');
    expect(mensaje).not.toMatch(/Es para|Para cuándo/);
  });

  it('un valor que no es una opción del grupo no viaja', () => {
    // El estado del modal es un objeto suelto: lo que no esté en la lista no se manda.
    expect(mensajeConsulta(info, 'una maceta de 20 cm', { cantidad: 'mil millones' })).toBe(
      'Hola Banano Lab, una maceta de 20 cm',
    );
  });
});

describe('personalización obligatoria en el pedido', () => {
  const infinito = { id: 'nuestro-infinito', qty: 1, opts: {}, unit: 15, nombre: 'Nuestro Infinito', notaObligatoria: true };
  const info = { businessName: 'Banano Lab', rate: null };

  it.each([undefined, '', '   '])('con la nota en %j no deja mandar el pedido', (customNote) => {
    const items = [{ ...infinito, customNote }];
    expect(problemasDelPedido(items)[0].texto).toContain('Falta la personalización de «Nuestro Infinito»');
    expect(() => mensajePedido({ items, info })).toThrow(/Falta la personalización/);
  });

  it('con la nota escrita sale, y la lleva en el mensaje', () => {
    const items = [{ ...infinito, customNote: 'Y y J' }];
    expect(problemasDelPedido(items)).toEqual([]);
    expect(mensajePedido({ items, info })).toContain('Y y J');
  });

  it('un renglón opcional sin nota sigue saliendo', () => {
    expect(problemasDelPedido([{ ...infinito, notaObligatoria: undefined }])).toEqual([]);
  });
});
