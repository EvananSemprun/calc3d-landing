/** La lupa del encabezado: abre el buscador de siempre, con el cursor puesto. */
import { fireEvent, render, screen } from '@testing-library/react';
import { navigate } from 'astro:transitions/client';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { adapt } from '@/lib/producto';
import Lupa from './Lupa';

vi.mock('astro:transitions/client', () => ({ navigate: vi.fn() }));
vi.mock('@/lib/tienda-vivo', () => ({
  productosEnVivo: vi.fn(async () => [adapt({ slug: 'reno', name: 'Reno', priceUsd: 5, minQty: 1 })]),
  infoEnVivo: vi.fn(async () => ({ businessName: 'Banano Lab', whatsappPhone: '0414-0000000' })),
}));

const abrir = () => {
  render(<Lupa />);
  const boton = screen.getByRole('button', { name: 'Buscar productos' });
  boton.focus();
  fireEvent.click(boton);
  return boton;
};
const campo = () => screen.getByRole('combobox', { name: 'Buscar productos' });
const cerrada = () => expect(screen.queryByRole('dialog')).toBeNull();

beforeEach(() => vi.mocked(navigate).mockClear());

describe('Lupa', () => {
  it('abre con el cursor en el campo y frena la página de atrás', () => {
    abrir();
    expect(campo()).toHaveFocus();
    expect(document.body.style.overflow).toBe('hidden');
  });

  it.each([
    ['la X', () => fireEvent.click(screen.getByRole('button', { name: 'Cerrar la búsqueda' }))],
    ['tocar fuera', () => fireEvent.click(document.querySelector('.lupa-velo') as Element)],
    ['Escape', () => fireEvent.keyDown(campo(), { key: 'Escape' })],
  ])('se cierra con %s y el foco vuelve a la lupa', (_, cerrar) => {
    const boton = abrir();
    cerrar();
    cerrada();
    expect(boton).toHaveFocus();
    expect(document.body.style.overflow).toBe('');
  });

  it('elegir un resultado con el teclado cierra el panel y va a la ficha', async () => {
    abrir();
    fireEvent.change(campo(), { target: { value: 'reno' } });
    await screen.findByRole('option', { name: 'Reno' });
    fireEvent.keyDown(campo(), { key: 'Enter' });
    expect(navigate).toHaveBeenCalledWith('/producto/reno/');
    cerrada();
  });

  it('sin resultados ofrece pedir la pieza por WhatsApp, con lo que se buscó', async () => {
    abrir();
    fireEvent.change(campo(), { target: { value: 'dragón & co' } });
    const enlace = await screen.findByRole('link', { name: /Pide la pieza por WhatsApp/ });
    const url = new URL(enlace.getAttribute('href') as string);
    expect(url.origin + url.pathname).toBe('https://wa.me/584140000000');
    expect(url.searchParams.get('text')).toContain('«dragón & co»');
    expect(screen.queryByRole('listbox')).toBeNull();
  });
});
