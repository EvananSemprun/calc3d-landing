// Los campos en el carrito y en el mensaje: identidad de renglón, saneo y reemplazo.
import { describe, expect, it } from 'vitest';
import { CLAVE_CARRITO, agregar, claveDe, leer, reemplazar, type Almacen } from './carrito';
import { itemsParaPedido, mensajePedido, problemasDelPedido } from './pedido';

const almacen = (inicial: unknown[] = []): Almacen => {
  const m = new Map([[CLAVE_CARRITO, JSON.stringify(inicial)]]);
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k) };
};
const dato = (valor: string, id = 'izq', campo = 'Inicial izquierda') => ({ id, campo, valor });
const infinito = (valor: string) => ({ id: 'inf', qty: 1, unit: 15, nombre: 'Nuestro Infinito', campos: [dato(valor)] });
const info = { businessName: 'Banano Lab', rate: null };

describe('campos en el carrito', () => {
  it('datos distintos son dos líneas; los mismos datos suman', () => {
    const a = almacen();
    agregar(infinito('Y'), a);
    agregar(infinito('J'), a);
    agregar(infinito('Y'), a);
    expect(leer(a).map((i) => [i.campos?.[0].valor, i.qty])).toEqual([['Y', 2], ['J', 1]]);
  });

  it('una clave no se puede fingir con el contenido de un dato', () => {
    const a = almacen();
    agregar({ ...infinito('Y'), campos: [dato('Y|campo:der=J')] }, a);
    agregar({ ...infinito('Y'), campos: [dato('Y'), dato('J', 'der')] }, a);
    expect(leer(a)).toHaveLength(2);
  });

  it('lo guardado a mano se sanea y un carrito viejo se lee igual', () => {
    const a = almacen([
      { id: 'inf', qty: 1, unit: 15, campos: [dato('Y'), { id: 1 }, null, 'x'], customImageUrl: 'javascript:alert(1)' },
      { id: 'inf', qty: 1, unit: 15, campos: 'roto' },
      { id: 'taza', qty: 1, unit: 5, customNote: 'hola' },
    ]);
    const [x, y, z] = leer(a);
    expect(x.campos).toEqual([dato('Y')]);
    expect(x).not.toHaveProperty('customImageUrl');
    expect(y).not.toHaveProperty('campos');
    expect(z.customNote).toBe('hola');
  });

  it('reemplazar cambia ESA línea en su lugar, no agrega otra', () => {
    const a = almacen([{ id: 'inf', qty: 2, unit: 15, customNote: 'Y y J' }, { id: 'taza', qty: 1, unit: 5 }]);
    reemplazar(claveDe(leer(a)[0]), { ...infinito('Y'), qty: 2 }, a);
    expect(leer(a).map((i) => [i.id, i.qty, i.customNote])).toEqual([['inf', 2, undefined], ['taza', 1, undefined]]);
  });

  it('si al reemplazar queda igual a otra línea, se juntan', () => {
    const a = almacen([{ id: 'inf', qty: 1, unit: 15, customNote: 'vieja' }, infinito('Y')]);
    reemplazar(claveDe(leer(a)[0]), infinito('Y'), a);
    expect(leer(a).map((i) => i.qty)).toEqual([2]);
  });

  it('si la línea ya no está (se quitó en otra pestaña), se agrega: no se pierde lo escrito', () => {
    const a = almacen();
    reemplazar('no-existe', infinito('Y'), a);
    expect(leer(a)).toHaveLength(1);
  });
});

describe('campos en el pedido', () => {
  const item = { id: 'inf', qty: 1, opts: { Tamaño: 'Normal' }, unit: 15, nombre: 'Nuestro Infinito', campos: [dato('Y'), dato('Rojo', 'c', 'Color')] };

  it('cada dato en su línea, con su nombre', () => {
    expect(mensajePedido({ items: [item], info })).toContain(
      '• 1 × Nuestro Infinito (Tamaño: Normal) — $15.00 c/u\n   Inicial izquierda: Y\n   Color: Rojo\n',
    );
  });

  it('con varias unidades dice que los datos valen para todas', () => {
    expect(mensajePedido({ items: [{ ...item, qty: 2 }], info })).toContain('(los 2 con estos datos)');
    expect(mensajePedido({ items: [item], info })).not.toContain('con estos datos');
  });

  it('la foto llega como enlace; un renglón viejo sin enlace conserva la frase', () => {
    const url = 'https://fotos.bananolab-3d.com/x.png';
    expect(mensajePedido({ items: [{ ...item, customImageKey: 'k', customImageUrl: url }], info })).toContain(`   Foto: ${url}`);
    expect(mensajePedido({ items: [{ ...item, customImageKey: 'k' }], info })).toContain('(te mando la foto por aquí)');
  });

  it('con datos faltantes no se puede mandar, y dice cuáles', () => {
    const roto = { ...item, faltan: ['Inicial derecha', 'Color'] };
    expect(problemasDelPedido([roto])[0].texto).toBe(
      'A «Nuestro Infinito» le faltan datos: Inicial derecha, Color. Toca «Completar datos».',
    );
    expect(() => mensajePedido({ items: [roto], info })).toThrow();
  });

  it('al servidor viajan por id', () => {
    expect(itemsParaPedido([item])[0].customFields).toEqual({ izq: 'Y', c: 'Rojo' });
  });
});
