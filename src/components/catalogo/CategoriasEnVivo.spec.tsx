/** Las categorías de la portada: seis como máximo y un botón al resto. */
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import CategoriasEnVivo from './CategoriasEnVivo';

vi.mock('@/lib/api', async () => ({
  ...(await vi.importActual<typeof import('@/lib/api')>('@/lib/api')),
  fetchProductosCompletos: vi.fn().mockRejectedValue(new Error('caída')),
  fetchCategorias: vi.fn().mockRejectedValue(new Error('caída')),
}));

const montar = (n: number) =>
  render(
    <CategoriasEnVivo
      modo="raices"
      titulo="Mira por categoría"
      verTodo
      inicial={Array.from({ length: n }, (_, i) => ({ slug: `c${i}`, nombre: `Cat ${i}`, n: 1 }))}
    />,
  );

describe('CategoriasEnVivo', () => {
  it.each([[3], [6]])('con %i se ven todas, sin botón', (n) => {
    montar(n);
    expect(screen.getAllByRole('heading', { level: 3 })).toHaveLength(n);
    expect(screen.queryByRole('link', { name: /Ver las/ })).toBeNull();
    expect(screen.getByRole('link', { name: /Ver todo el catálogo/ })).toBeInTheDocument();
  });

  it.each([[7], [100]])('con %i se ven las 6 primeras y el botón lleva al catálogo', (n) => {
    montar(n);
    expect(screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual(
      Array.from({ length: 6 }, (_, i) => `Cat ${i}`),
    );
    expect(screen.getByRole('link', { name: `Ver las ${n} categorías` })).toHaveAttribute('href', '/tienda/');
    expect(screen.queryByRole('link', { name: /Ver todo el catálogo/ })).toBeNull();
  });
});
