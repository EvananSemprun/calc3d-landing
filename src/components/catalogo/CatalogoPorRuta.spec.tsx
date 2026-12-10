/**
 * La página de categoría armada en el navegador (2026-12-10). Una sola página fija
 * atiende todas las direcciones `/tienda/<cat>/…`, así que lo que se fija acá son sus
 * cinco estados: cargando, con productos, vacía, no existe y la API caída.
 */
import { render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import CatalogoPorRuta from './CatalogoPorRuta';
import type { InfoApi } from '@/lib/api';
import type { Categoria } from '@/lib/catalogo';
import { adapt } from '@/lib/producto';

const vivo = vi.hoisted(() => ({
  completosEnVivo: vi.fn(),
  categoriasEnVivo: vi.fn(),
  infoEnVivo: vi.fn(),
  bannersEnVivo: vi.fn(async () => []),
  productosEnVivo: vi.fn(),
}));
vi.mock('@/lib/tienda-vivo', () => vivo);

const info: InfoApi = { businessName: 'Banano Lab', whatsappPhone: null, currency: 'USD', rate: null, storageReady: false };
const prod = (slug: string, cat: string) =>
  adapt({ slug, name: `Pieza ${slug}`, priceUsd: 10, minQty: 1, category: { slug: cat, name: cat } });
const categorias: Categoria[] = [
  { slug: 'navidad', nombre: 'Navidad' },
  { slug: 'arboles', nombre: 'Árboles', parentSlug: 'navidad' },
  { slug: 'hogar', nombre: 'Hogar' },
];
const productos = [prod('arbol', 'arboles'), prod('estrella', 'navidad')];

const ir = (ruta: string) => window.history.replaceState(window.history.state, '', ruta);

beforeEach(() => {
  vivo.completosEnVivo.mockResolvedValue(productos);
  vivo.categoriasEnVivo.mockResolvedValue(categorias);
  vivo.infoEnVivo.mockResolvedValue(info);
  document.title = 'Banano Lab';
});
afterEach(() => ir('/'));

describe('CatalogoPorRuta', () => {
  it('mientras carga muestra el esqueleto y la pestaña dice solo la marca', () => {
    vivo.completosEnVivo.mockReturnValue(new Promise(() => {}));
    ir('/tienda/navidad/');
    render(<CatalogoPorRuta />);
    expect(screen.getByRole('status')).toHaveTextContent('Cargando el catálogo…');
    expect(document.title).toBe('Banano Lab');
  });

  it('una categoría con productos los muestra, con su título en la pestaña', async () => {
    ir('/tienda/navidad/');
    render(<CatalogoPorRuta />);
    await waitFor(() => expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Navidad'));
    expect(screen.getByText('Pieza arbol')).toBeInTheDocument();
    expect(screen.getByText('Pieza estrella')).toBeInTheDocument();
    expect(document.title).toBe('Navidad — Banano Lab');
  });

  it('una subcategoría muestra SOLO lo suyo', async () => {
    ir('/tienda/navidad/arboles/');
    render(<CatalogoPorRuta />);
    await waitFor(() => expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Árboles'));
    expect(screen.getByText('Pieza arbol')).toBeInTheDocument();
    expect(screen.queryByText('Pieza estrella')).toBeNull();
    expect(document.title).toBe('Árboles · Navidad — Banano Lab');
  });

  it('una categoría sin productos publicados lo dice y ofrece el catálogo', async () => {
    ir('/tienda/hogar/');
    render(<CatalogoPorRuta />);
    await waitFor(() => expect(screen.getByText('Por ahora no hay productos en esta categoría.')).toBeInTheDocument());
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Hogar');
    expect(screen.getByRole('link', { name: 'Ver el catálogo' }).getAttribute('href')).toBe('/tienda/');
  });

  it('un slug inventado dice que no existe', async () => {
    ir('/tienda/inventada/');
    render(<CatalogoPorRuta />);
    await waitFor(() =>
      expect(screen.getByText('Esta categoría no existe o ya no está publicada.')).toBeInTheDocument(),
    );
    expect(screen.getByRole('link', { name: 'Ver el catálogo' })).toBeInTheDocument();
  });

  it('con la API caída avisa y ofrece reintentar, sin esqueleto eterno', async () => {
    vivo.completosEnVivo.mockRejectedValue(new Error('caída'));
    ir('/tienda/navidad/');
    render(<CatalogoPorRuta />);
    await waitFor(() => expect(screen.getByText('No pudimos cargar el catálogo.')).toBeInTheDocument());
    expect(screen.getByRole('button', { name: 'Reintentar' })).toBeInTheDocument();
    expect(screen.queryByRole('status')).toBeNull();
  });
});
