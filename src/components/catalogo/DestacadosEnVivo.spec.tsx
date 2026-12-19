/**
 * Destacados y la colección de la portada: cableado en pantalla (2026-12-19).
 *
 * Lo que se fija: en la portada, un producto que ya está en la colección NO se repite en
 * destacados; y si la colección no se puede leer, destacados sale completo (no vacío).
 */
import { render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import DestacadosEnVivo from './DestacadosEnVivo';
import ColeccionEnVivo from './ColeccionEnVivo';
import type { ColeccionPortada } from '@/lib/portada';
import { adapt } from '@/lib/producto';
import { olvidarTodo } from '@/lib/una-vez';

const mocks = vi.hoisted(() => ({ fetchColeccion: vi.fn(), fetchProductosCompletos: vi.fn() }));
vi.mock('@/lib/api', async () => {
  const real = await vi.importActual<typeof import('@/lib/api')>('@/lib/api');
  return { ...real, ...mocks };
});

const prod = (id: string, conRecargo = false) =>
  adapt({
    slug: id,
    name: `Pieza ${id}`,
    priceUsd: 8,
    minQty: 1,
    optionGroups: conRecargo
      ? [{ name: 'Tamaño', required: true, options: [{ value: 'Grande', priceDeltaUsd: 22 }] }]
      : [],
  });
const coleccion = (ids: string[]): ColeccionPortada => ({
  slug: 'navidad',
  titulo: 'Colección Navidad',
  subtitulo: null,
  verTodo: { tipo: 'NONE', valor: null },
  productos: ids.map((id) => prod(id)),
});
const nombres = () => screen.queryAllByRole('heading', { level: 3 }).map((h) => h.textContent);

beforeEach(() => {
  olvidarTodo();
  mocks.fetchColeccion.mockReset();
  mocks.fetchProductosCompletos.mockReset();
});

describe('DestacadosEnVivo en la portada', () => {
  it('con `sinLosDeLaColeccion` no repite los productos de la colección', async () => {
    mocks.fetchProductosCompletos.mockResolvedValue(['a', 'b', 'c'].map((id) => prod(id)));
    mocks.fetchColeccion.mockResolvedValue(coleccion(['b']));
    render(<DestacadosEnVivo inicial={[]} tope={8} tasa={null} sinLosDeLaColeccion />);
    await waitFor(() => expect(nombres()).toEqual(['Pieza a', 'Pieza c']));
  });

  it('sin esa marca (una franja de categoría) no se excluye nada ni se pide la colección', async () => {
    mocks.fetchProductosCompletos.mockResolvedValue(['a', 'b'].map((id) => prod(id)));
    mocks.fetchColeccion.mockResolvedValue(coleccion(['b']));
    render(<DestacadosEnVivo inicial={[]} tope={8} tasa={null} />);
    await waitFor(() => expect(nombres()).toEqual(['Pieza a', 'Pieza b']));
    expect(mocks.fetchColeccion).not.toHaveBeenCalled();
  });

  it('si la colección falla, destacados sale completo', async () => {
    mocks.fetchProductosCompletos.mockResolvedValue(['a', 'b'].map((id) => prod(id)));
    mocks.fetchColeccion.mockRejectedValue(new Error('500'));
    render(<DestacadosEnVivo inicial={[]} tope={8} tasa={null} sinLosDeLaColeccion />);
    await waitFor(() => expect(nombres()).toEqual(['Pieza a', 'Pieza b']));
  });
});

describe('ColeccionEnVivo dice «desde» igual que destacados', () => {
  it('un producto con recargos dice «desde» aunque la colección lo mande sin ellos', async () => {
    mocks.fetchColeccion.mockResolvedValue(coleccion(['arbol']));
    mocks.fetchProductosCompletos.mockResolvedValue([prod('arbol', true)]);
    render(<ColeccionEnVivo inicial={null} tope={8} tasa={null} />);
    expect(await screen.findByText(/desde/)).toBeInTheDocument();
  });

  it('si el catálogo completo falla, la colección se dibuja igual', async () => {
    mocks.fetchColeccion.mockResolvedValue(coleccion(['arbol']));
    mocks.fetchProductosCompletos.mockRejectedValue(new Error('500'));
    render(<ColeccionEnVivo inicial={null} tope={8} tasa={null} />);
    expect(await screen.findByText('Pieza arbol')).toBeInTheDocument();
    expect(screen.queryByText(/desde/)).toBeNull();
  });
});
