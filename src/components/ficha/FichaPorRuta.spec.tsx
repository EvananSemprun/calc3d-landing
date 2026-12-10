/**
 * La ficha armada en el navegador (2026-12-10): una sola página fija atiende toda
 * dirección `/producto/<slug>/`. Se fija que encuentre el producto en el catálogo con sus
 * migas y relacionados, que uno ausente caiga en el «no existe» de `FichaEnVivo` y que
 * con la API caída se ofrezca reintentar.
 */
import { render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import FichaPorRuta from './FichaPorRuta';
import { NoExiste, type InfoApi } from '@/lib/api';
import type { Categoria } from '@/lib/catalogo';
import { adapt } from '@/lib/producto';

const fetchProducto = vi.hoisted(() => vi.fn());
vi.mock('@/lib/api', async () => {
  const real = await vi.importActual<typeof import('@/lib/api')>('@/lib/api');
  return { ...real, fetchProducto };
});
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
  adapt({ slug, name: `Pieza ${slug}`, priceUsd: 10, minQty: 1, category: { slug: cat, name: 'Árboles' } });
const categorias: Categoria[] = [
  { slug: 'navidad', nombre: 'Navidad' },
  { slug: 'arboles', nombre: 'Árboles', parentSlug: 'navidad' },
];
const lista = [prod('arbol', 'arboles'), prod('pino', 'arboles'), prod('abeto', 'arboles')];
const ir = (ruta: string) => window.history.replaceState(window.history.state, '', ruta);

beforeEach(() => {
  vivo.completosEnVivo.mockResolvedValue(lista);
  vivo.categoriasEnVivo.mockResolvedValue(categorias);
  vivo.infoEnVivo.mockResolvedValue(info);
  fetchProducto.mockImplementation(async (slug: string) => {
    const p = lista.find((x) => x.id === slug);
    if (!p) throw new NoExiste('no');
    return p;
  });
});
afterEach(() => ir('/'));

describe('FichaPorRuta', () => {
  it('un producto del catálogo: migas hasta su categoría, la ficha y sus relacionados', async () => {
    // El refresco de los relacionados no contesta: lo que se ve tiene que salir de la
    // lista que ya trajo la página, no de un segundo pedido.
    vivo.completosEnVivo.mockResolvedValueOnce(lista).mockReturnValue(new Promise(() => {}));
    ir('/producto/arbol/');
    render(<FichaPorRuta />);
    await waitFor(() => expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Pieza arbol'));
    const migas = screen.getByRole('navigation', { name: 'Ruta' });
    const cat = Array.from(migas.querySelectorAll('a')).find((a) => a.textContent === 'Árboles');
    expect(cat?.getAttribute('href')).toBe('/tienda/navidad/arboles/');
    await waitFor(() => expect(screen.getByText('Pieza pino')).toBeInTheDocument());
    expect(screen.getByText('Pieza abeto')).toBeInTheDocument();
  });

  it('un producto que no está en el catálogo cae en el «no existe» de la ficha', async () => {
    ir('/producto/inventado/');
    render(<FichaPorRuta />);
    await waitFor(() => expect(screen.getByText('Este producto ya no está disponible.')).toBeInTheDocument());
  });

  it('con la API caída avisa y ofrece reintentar', async () => {
    vivo.completosEnVivo.mockRejectedValue(new Error('caída'));
    ir('/producto/arbol/');
    render(<FichaPorRuta />);
    await waitFor(() => expect(screen.getByText('No pudimos cargar este producto.')).toBeInTheDocument());
    expect(screen.getByRole('button', { name: 'Reintentar' })).toBeInTheDocument();
  });
});
