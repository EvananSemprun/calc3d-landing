/**
 * La cabecera de una categoría, armada en el navegador (desde el 2026-12-10 ya no la
 * hornea el build). Lo que se fija es lo que antes vivía en `ListadoCatalogo.astro`:
 * migas, título, la salida a la madre y las subcategorías con su cuenta.
 */
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import CabeceraCategoria from './CabeceraCategoria';
import type { Listado } from '@/lib/paginacion';

vi.mock('@/lib/tienda-vivo', () => ({ bannersEnVivo: vi.fn(async () => []) }));

const raiz: Listado = {
  cat: 'navidad', sub: null, nombre: 'Navidad', nombreMadre: null, productos: [],
  hijas: [{ slug: 'arboles', nombre: 'Árboles', n: 3 }, { slug: 'renos', nombre: 'Renos', n: 1 }],
  sinCategoria: false,
};
const hija: Listado = {
  cat: 'navidad', sub: 'arboles', nombre: 'Árboles', nombreMadre: 'Navidad', productos: [],
  hijas: [], sinCategoria: false,
};

describe('CabeceraCategoria', () => {
  it('una raíz: título, migas y una insignia por hija con su cuenta, sin botón de volver', () => {
    render(<CabeceraCategoria listado={raiz} rutasDeCategoria={{}} />);
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Navidad');
    const migas = screen.getByRole('navigation', { name: 'Ruta' });
    expect(migas.textContent).toMatch(/Tienda\s*\/\s*Navidad/);
    const subs = screen.getByRole('list', { name: 'Subcategorías de Navidad' });
    const enlaces = Array.from(subs.querySelectorAll('a'));
    expect(enlaces.map((a) => [a.getAttribute('href'), a.textContent])).toEqual([
      ['/tienda/navidad/arboles/', 'Árboles · 3'],
      ['/tienda/navidad/renos/', 'Renos · 1'],
    ]);
    expect(screen.queryByRole('link', { name: /← / })).toBeNull();
  });

  it('una subcategoría: migas con la madre enlazada y el botón «← Madre»', () => {
    render(<CabeceraCategoria listado={hija} rutasDeCategoria={{}} />);
    const migas = screen.getByRole('navigation', { name: 'Ruta' });
    const madre = Array.from(migas.querySelectorAll('a')).find((a) => a.textContent === 'Navidad');
    expect(madre?.getAttribute('href')).toBe('/tienda/navidad/');
    expect(screen.getByRole('link', { name: '← Navidad' }).getAttribute('href')).toBe('/tienda/navidad/');
  });

  it('sin hijas no dibuja la lista de subcategorías', () => {
    render(<CabeceraCategoria listado={hija} rutasDeCategoria={{}} />);
    expect(screen.queryByRole('list', { name: /Subcategorías/ })).toBeNull();
  });
});
