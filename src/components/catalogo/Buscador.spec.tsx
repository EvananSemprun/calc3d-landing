/**
 * El buscador de la portada. Desde el 2026-12-10 arma su índice desde la API y no desde
 * un `/indice-busqueda.json` del build: un producto recién cargado en el panel se
 * encuentra sin reconstruir el sitio.
 */
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import Buscador from './Buscador';
import { adapt } from '@/lib/producto';

vi.mock('astro:transitions/client', () => ({ navigate: vi.fn() }));
const vivo = vi.hoisted(() => ({ productosEnVivo: vi.fn(), infoEnVivo: vi.fn(() => Promise.reject(new Error('sin info'))) }));
vi.mock('@/lib/tienda-vivo', () => vivo);

const prod = (slug: string, name: string) => adapt({ slug, name, priceUsd: 5, minQty: 1 });
const campo = () => screen.getByRole('combobox', { name: 'Buscar productos' });

beforeEach(() => {
  vivo.productosEnVivo.mockReset();
  vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new Error('no debería pedir archivos'))));
});

describe('Buscador', () => {
  it('al enfocar pide el catálogo a la API y encuentra un producto por su nombre', async () => {
    vivo.productosEnVivo.mockResolvedValue([prod('reno', 'Reno de Navidad'), prod('lapiz', 'Lápiz')]);
    render(<Buscador />);
    fireEvent.focus(campo());
    fireEvent.change(campo(), { target: { value: 'reno' } });
    await waitFor(() => expect(screen.getByRole('option', { name: /Reno de Navidad/ })).toBeInTheDocument());
    expect(screen.queryByRole('option', { name: /Lápiz/ })).toBeNull();
    expect(vivo.productosEnVivo).toHaveBeenCalledTimes(1);
    expect(fetch).not.toHaveBeenCalled();
  });

  it('si la API falla lo dice, y vuelve a intentar al enfocar otra vez', async () => {
    vivo.productosEnVivo.mockRejectedValueOnce(new Error('caída')).mockResolvedValue([prod('reno', 'Reno')]);
    render(<Buscador />);
    fireEvent.focus(campo());
    fireEvent.change(campo(), { target: { value: 'reno' } });
    await waitFor(() => expect(screen.getByText(/No pudimos cargar la búsqueda/)).toBeInTheDocument());
    fireEvent.blur(campo());
    fireEvent.focus(campo());
    await waitFor(() => expect(screen.getByRole('option', { name: /Reno/ })).toBeInTheDocument());
    expect(vivo.productosEnVivo).toHaveBeenCalledTimes(2);
  });
});
