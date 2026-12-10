import { afterEach, describe, expect, it, vi } from 'vitest';
import { olvidarTodo, pedirUnaVez, VIGENCIA_MS } from './una-vez';

afterEach(() => olvidarTodo());

describe('pedirUnaVez', () => {
  it('dos pedidos seguidos de la misma clave hacen UNA sola carga', async () => {
    const cargar = vi.fn(async () => ({ n: 1 }));
    const [a, b] = await Promise.all([pedirUnaVez('x', cargar), pedirUnaVez('x', cargar)]);
    expect(cargar).toHaveBeenCalledTimes(1);
    expect(a).toBe(b);
  });

  it('claves distintas no se mezclan', async () => {
    const a = await pedirUnaVez('a', async () => 'A');
    const b = await pedirUnaVez('b', async () => 'B');
    expect([a, b]).toEqual(['A', 'B']);
  });

  // El ClientRouter conserva este módulo entre navegaciones: sin vencimiento, una
  // categoría recién creada no aparecería hasta recargar la página a mano.
  it('pasada la vigencia se vuelve a cargar', async () => {
    const cargar = vi.fn(async () => 1);
    let ahora = 0;
    await pedirUnaVez('x', cargar, () => ahora);
    ahora = VIGENCIA_MS - 1;
    await pedirUnaVez('x', cargar, () => ahora);
    expect(cargar).toHaveBeenCalledTimes(1);
    ahora = VIGENCIA_MS + 1;
    await pedirUnaVez('x', cargar, () => ahora);
    expect(cargar).toHaveBeenCalledTimes(2);
  });

  it('una carga que falla no queda guardada', async () => {
    const cargar = vi.fn().mockRejectedValueOnce(new Error('caída')).mockResolvedValueOnce('ok');
    await expect(pedirUnaVez('x', cargar)).rejects.toThrow('caída');
    await expect(pedirUnaVez('x', cargar)).resolves.toBe('ok');
    expect(cargar).toHaveBeenCalledTimes(2);
  });
});
