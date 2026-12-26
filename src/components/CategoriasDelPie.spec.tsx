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
const TODAS = ['Ver todas las categorías', '/tienda/'];
const varias = (n: number) => Array.from({ length: n }, (_, i) => ({ slug: `c${i}`, nombre: `Cat ${i}` }));

beforeEach(() => {
  vivo.categoriasEnVivo.mockResolvedValue(categorias);
  vivo.productosEnVivo.mockResolvedValue([prod('arbol', 'navidad'), prod('spider', 'marvel')]);
});

describe('CategoriasDelPie', () => {
  it('arranca con lo del build y suma la categoría nueva que trae la API; la vacía no sale', async () => {
    render(<CategoriasDelPie inicial={[{ slug: 'navidad', nombre: 'Navidad' }]} />);
    expect(enlaces()).toEqual([['Navidad', '/tienda/navidad/'], TODAS]);
    await waitFor(() =>
      expect(enlaces()).toEqual([
        ['Navidad', '/tienda/navidad/'],
        ['Marvel', '/tienda/marvel/'],
        TODAS,
      ]),
    );
  });

  it('con la API caída se quedan las del build', async () => {
    vivo.productosEnVivo.mockRejectedValue(new Error('caída'));
    render(<CategoriasDelPie inicial={[{ slug: 'navidad', nombre: 'Navidad' }]} />);
    await new Promise((r) => setTimeout(r, 0));
    expect(enlaces()).toEqual([['Navidad', '/tienda/navidad/'], TODAS]);
  });

  it.each([
    [3, 3, 'Ver todas las categorías'],
    [6, 6, 'Ver todas las categorías'],
    [7, 6, 'Ver todas las categorías (7)'],
    [100, 6, 'Ver todas las categorías (100)'],
  ])('con %i categorías se ven %i, en su orden, y «%s»', (n, seVen, final) => {
    vivo.productosEnVivo.mockRejectedValue(new Error('caída'));
    render(<CategoriasDelPie inicial={varias(n)} />);
    const todos = enlaces();
    expect(todos.slice(0, -1).map(([t]) => t)).toEqual(varias(seVen).map((c) => c.nombre));
    expect(todos.at(-1)).toEqual([final, '/tienda/']);
  });
});
