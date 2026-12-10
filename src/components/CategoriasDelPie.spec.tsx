/**
 * Los enlaces de categorías del pie, EN VIVO (2026-12-10): una categoría que el dueño
 * llena en el panel aparece en el pie sin reconstruir el sitio. Arranca con lo del build y
 * lo reemplaza con lo que dice la API, con la MISMA regla del build (`raicesConProductos`).
 */
import { render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import CategoriasDelPie from './CategoriasDelPie';
import type { Categoria } from '@/lib/catalogo';
import { adapt } from '@/lib/producto';

const vivo = vi.hoisted(() => ({ categoriasEnVivo: vi.fn(), productosEnVivo: vi.fn() }));
vi.mock('@/lib/tienda-vivo', () => vivo);

const prod = (slug: string, cat: string) =>
  adapt({ slug, name: slug, priceUsd: 5, minQty: 1, category: { slug: cat, name: cat } });
const categorias: Categoria[] = [
  { slug: 'navidad', nombre: 'Navidad' },
  { slug: 'marvel', nombre: 'Marvel' },
  { slug: 'hogar', nombre: 'Hogar' },
];
const enlaces = () => screen.getAllByRole('link').map((a) => [a.textContent, a.getAttribute('href')]);

beforeEach(() => {
  vivo.categoriasEnVivo.mockResolvedValue(categorias);
  vivo.productosEnVivo.mockResolvedValue([prod('arbol', 'navidad'), prod('spider', 'marvel')]);
});

describe('CategoriasDelPie', () => {
  it('arranca con lo del build y suma la categoría nueva que trae la API; la vacía no sale', async () => {
    render(<CategoriasDelPie inicial={[{ slug: 'navidad', nombre: 'Navidad' }]} />);
    expect(enlaces()).toEqual([['Navidad', '/tienda/navidad/']]);
    await waitFor(() =>
      expect(enlaces()).toEqual([
        ['Navidad', '/tienda/navidad/'],
        ['Marvel', '/tienda/marvel/'],
      ]),
    );
  });

  it('con la API caída se quedan las del build', async () => {
    vivo.productosEnVivo.mockRejectedValue(new Error('caída'));
    render(<CategoriasDelPie inicial={[{ slug: 'navidad', nombre: 'Navidad' }]} />);
    await new Promise((r) => setTimeout(r, 0));
    expect(enlaces()).toEqual([['Navidad', '/tienda/navidad/']]);
  });
});
