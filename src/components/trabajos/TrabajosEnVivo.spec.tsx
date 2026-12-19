/**
 * TRABAJOS ENTREGADOS: el CABLEADO de la sección. Las reglas (`destinoDeTrabajo`,
 * `trabajosParaMostrar`) tienen su test de función pura, que seguiría verde con la isla
 * dibujando un título sobre una lista vacía o mandando todos los botones a cotizar.
 */
import { render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Trabajo } from '@/lib/trabajos';

const mocks = vi.hoisted(() => ({ trabajosEnVivo: vi.fn() }));
vi.mock('@/lib/tienda-vivo', () => ({ trabajosEnVivo: mocks.trabajosEnVivo }));

import TrabajosEnVivo from './TrabajosEnVivo';

const CON_PRODUCTO: Trabajo = {
  titulo: 'Llaveros para una cafetería',
  paraQuien: 'Una cafetería de Maracaibo',
  frase: 'Quedaron igualitos al logo',
  imageUrl: 'https://fotos.example/a.png',
  productSlug: 'llavero-con-logo',
};
const SIN_PRODUCTO: Trabajo = {
  titulo: 'Trofeo de torneo',
  paraQuien: null,
  frase: null,
  imageUrl: 'https://fotos.example/b.png',
  productSlug: null,
};

describe('TrabajosEnVivo', () => {
  // ⚠️ Con LLAVES: `beforeEach(() => mock.mockReset())` DEVUELVE el mock, y vitest toma una
  // función devuelta por `beforeEach` como limpieza y la LLAMA al terminar el test. Con un
  // `mockRejectedValue` puesto, esa llamada rechaza y el test sale rojo con el error simulado.
  beforeEach(() => {
    mocks.trabajosEnVivo.mockReset();
  });

  it('sin trabajos publicados NO dibuja nada: ni la sección ni su título', async () => {
    mocks.trabajosEnVivo.mockResolvedValue([]);
    const { container } = render(<TrabajosEnVivo />);
    await waitFor(() => expect(mocks.trabajosEnVivo).toHaveBeenCalled());
    expect(container.innerHTML).toBe('');
  });

  it('si la API falla tampoco dibuja nada', async () => {
    mocks.trabajosEnVivo.mockRejectedValue(new Error('caída'));
    const { container } = render(<TrabajosEnVivo />);
    // Se espera a que el rechazo se ASIENTE: recién ahí la isla ya decidió qué dibujar.
    await waitFor(() => expect(mocks.trabajosEnVivo.mock.settledResults[0]?.type).toBe('rejected'));
    expect(container.innerHTML).toBe('');
  });

  it('dibuja cada trabajo con su foto, para quién y la frase entre comillas', async () => {
    mocks.trabajosEnVivo.mockResolvedValue([CON_PRODUCTO, SIN_PRODUCTO]);
    const { container } = render(<TrabajosEnVivo />);
    expect(await screen.findByRole('heading', { name: 'Trabajos que ya entregamos' })).toBeTruthy();
    expect(screen.getByText('Llaveros para una cafetería')).toBeTruthy();
    expect(screen.getByText('Una cafetería de Maracaibo')).toBeTruthy();
    expect(screen.getByText('«Quedaron igualitos al logo»')).toBeTruthy();
    const fotos = Array.from(container.querySelectorAll('img')).map((i) => i.getAttribute('src'));
    expect(fotos).toEqual(['https://fotos.example/a.png', 'https://fotos.example/b.png']);
    // El que no trae frase no dibuja comillas vacías.
    expect(container.querySelectorAll('blockquote')).toHaveLength(1);
  });

  it('con producto, «Quiero uno así» es un enlace a su ficha', async () => {
    mocks.trabajosEnVivo.mockResolvedValue([CON_PRODUCTO]);
    render(<TrabajosEnVivo />);
    const enlace = await screen.findByRole('link', { name: 'Quiero uno así: Llaveros para una cafetería' });
    expect(enlace.getAttribute('href')).toBe('/producto/llavero-con-logo/');
    expect(enlace.hasAttribute('data-bl')).toBe(false);
  });

  it('sin producto, «Quiero uno así» abre la cotización con el trabajo ya escrito', async () => {
    mocks.trabajosEnVivo.mockResolvedValue([SIN_PRODUCTO]);
    render(<TrabajosEnVivo />);
    const boton = await screen.findByRole('button', { name: 'Quiero uno así: Trofeo de torneo' });
    expect(boton.getAttribute('data-bl')).toBe('cotizar');
    expect(boton.getAttribute('data-bl-texto')).toBe('Quiero algo como «Trofeo de torneo», que vi en la página.');
  });

  it('un trabajo sin foto no se dibuja, y si era el único no queda la sección vacía', async () => {
    mocks.trabajosEnVivo.mockResolvedValue([{ ...SIN_PRODUCTO, imageUrl: '' }]);
    const { container } = render(<TrabajosEnVivo />);
    await waitFor(() => expect(mocks.trabajosEnVivo).toHaveBeenCalled());
    expect(container.innerHTML).toBe('');
  });
});
