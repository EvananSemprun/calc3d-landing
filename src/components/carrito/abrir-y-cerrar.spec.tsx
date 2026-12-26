/** El pedido y el modal de cotizar tapan la página: cómo se abren, se cierran y qué queda detrás. */
import { act, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import Carrito from './Carrito';
import PiezaAMedida from './PiezaAMedida';

vi.mock('@/lib/api', async () => ({
  ...(await vi.importActual<typeof import('@/lib/api')>('@/lib/api')),
  fetchProductos: vi.fn().mockResolvedValue([]),
  fetchInfo: vi.fn().mockResolvedValue({ businessName: 'Banano Lab', whatsappPhone: '04146317864', currency: 'USD', rate: null }),
}));

const PANELES = [
  ['el carrito', Carrito, 'cart-open'],
  ['el modal de cotizar', PiezaAMedida, 'cotizar'],
] as const;

describe.each(PANELES)('%s', (_n, Panel, gancho) => {
  let boton: HTMLButtonElement;
  const abrir = async () => {
    render(<Panel />);
    boton = document.body.appendChild(document.createElement('button'));
    boton.dataset.bl = gancho;
    boton.focus();
    await act(async () => void fireEvent.click(boton));
  };
  beforeEach(() => {
    localStorage.clear();
    document.querySelectorAll('[data-bl]').forEach((b) => b.remove());
  });

  it('abierto, frena el fondo y pone el foco en la X', async () => {
    await abrir();
    expect(document.body.style.overflow).toBe('hidden');
    expect(screen.getByRole('button', { name: 'cerrar' })).toHaveFocus();
  });

  it.each([
    ['la X', () => fireEvent.click(screen.getByRole('button', { name: 'cerrar' }))],
    ['tocar fuera', () => fireEvent.click(document.querySelector('.cart-overlay')!)],
    ['Escape', () => fireEvent.keyDown(document.body, { key: 'Escape' })],
  ])('cierra con %s, suelta el fondo y devuelve el foco', async (_c, cerrar) => {
    await abrir();
    cerrar();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.body.style.overflow).toBe('');
    expect(boton).toHaveFocus();
  });

  it('el Tab da la vuelta dentro del panel', async () => {
    await abrir();
    fireEvent.keyDown(document.activeElement!, { key: 'Tab', shiftKey: true });
    expect(screen.getByRole('dialog')).toContainElement(document.activeElement as HTMLElement);
    expect(screen.getByRole('button', { name: 'cerrar' })).not.toHaveFocus();
  });

  it('si la página se va con el panel abierto, el fondo queda suelto', async () => {
    const { unmount } = render(<Panel />);
    boton = document.body.appendChild(document.createElement('button'));
    boton.dataset.bl = gancho;
    await act(async () => void fireEvent.click(boton));
    unmount();
    expect(document.body.style.overflow).toBe('');
  });
});
