/**
 * COTIZAR UNA PIEZA A MEDIDA, DIRECTO A WHATSAPP (2026-11-11).
 *
 * Este modal no tenía ningún test: al sacarle el formulario de contacto y el `POST` a la
 * bandeja, nada en la suite se habría puesto rojo. Lo que se fija acá es el CABLEADO —
 * `mensajeConsulta` tiene su test de función pura y seguiría verde con el modal pidiendo
 * nombre y teléfono, o sin el botón.
 */
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import PiezaAMedida from './PiezaAMedida';

vi.mock('@/lib/api', async () => {
  const real = await vi.importActual<typeof import('@/lib/api')>('@/lib/api');
  return {
    ...real,
    fetchInfo: vi.fn().mockResolvedValue({
      businessName: 'Banano Lab',
      whatsappPhone: '04146317864',
      currency: 'USD',
      rate: null,
      storageReady: false,
    }),
  };
});

/** El modal intercepta por DELEGACIÓN los clics en `[data-bl="cotizar"]`. */
const abrir = () => {
  render(<PiezaAMedida />);
  const enlace = document.createElement('a');
  enlace.setAttribute('data-bl', 'cotizar');
  document.body.appendChild(enlace);
  fireEvent.click(enlace);
};

describe('cotizar una pieza a medida', () => {
  it('no pide nombre ni teléfono: solo qué necesitas', async () => {
    abrir();
    await screen.findByRole('dialog');

    expect(screen.queryByLabelText(/tu nombre/i)).toBeNull();
    expect(screen.queryByLabelText(/tu whatsapp/i)).toBeNull();
    expect(screen.getByLabelText(/qué necesitas/i)).toBeTruthy();
    // El texto viejo afirmaba que la consulta quedaba registrada. Ya no.
    expect(screen.queryByText(/Recibimos tu consulta/i)).toBeNull();
  });

  it('con la descripción escrita, el botón es un enlace a WhatsApp con ese texto', async () => {
    abrir();
    const campo = await screen.findByLabelText(/qué necesitas/i);
    fireEvent.change(campo, { target: { value: 'Una maceta de 20 cm en verde' } });

    const boton = await screen.findByRole('link', { name: 'Escribir por WhatsApp' });
    const href = decodeURIComponent(boton.getAttribute('href') ?? '');
    expect(href).toContain('wa.me/584146317864');
    expect(href).toContain('Una maceta de 20 cm en verde');
    expect(href).toContain('Banano Lab');
  });

  it('sin descripción el botón está APAGADO y dice qué falta, no desaparece', async () => {
    // Un botón que no está deja al cliente escribiendo sin saber qué le falta para
    // mandarlo. Con una descripción demasiado corta pasa lo mismo que con ninguna.
    abrir();
    const campo = await screen.findByLabelText(/qué necesitas/i);
    fireEvent.change(campo, { target: { value: 'hola' } });

    await waitFor(() => {
      const boton = screen.getByRole('button', { name: 'Escribir por WhatsApp' });
      expect(boton.hasAttribute('disabled')).toBe(true);
    });
    expect(screen.getByText(/un poco más de lo que necesitas/i)).toBeTruthy();
    expect(screen.queryByRole('link', { name: 'Escribir por WhatsApp' })).toBeNull();
  });
});

describe('los chips opcionales solo completan el mensaje (2026-12-18)', () => {
  const escribir = async (texto: string) => {
    const campo = await screen.findByLabelText(/qué necesitas/i);
    fireEvent.change(campo, { target: { value: texto } });
  };
  const hrefDelBoton = async () => {
    const boton = await screen.findByRole('link', { name: 'Escribir por WhatsApp' });
    return decodeURIComponent(boton.getAttribute('href') ?? '');
  };
  const chip = (nombre: string) => screen.getByRole('button', { name: nombre });

  it('dibuja los tres grupos, con nombre accesible', async () => {
    abrir();
    await screen.findByRole('dialog');
    for (const grupo of ['Cantidad', 'Es para', 'Para cuándo']) {
      expect(screen.getByRole('group', { name: new RegExp(grupo) })).toBeTruthy();
    }
  });

  it('NINGUNO es obligatorio: sin tocar un chip el botón manda el mensaje de siempre', async () => {
    abrir();
    await escribir('Una maceta de 20 cm en verde');
    const href = await hrefDelBoton();
    expect(href).toContain('Una maceta de 20 cm en verde');
    expect(href).not.toMatch(/Cantidad:|Es para:|Para cuándo:/);
  });

  it('el chip marcado llega al mensaje y queda marcado', async () => {
    abrir();
    await escribir('Una maceta de 20 cm en verde');
    fireEvent.click(chip('2 a 10'));
    fireEvent.click(chip('Mi negocio'));

    expect(chip('2 a 10').getAttribute('aria-pressed')).toBe('true');
    const href = await hrefDelBoton();
    expect(href).toContain('Cantidad: 2 a 10');
    expect(href).toContain('Es para: mi negocio');
    expect(href).not.toContain('Para cuándo:');
  });

  it('en un grupo vale UNA opción: elegir otra reemplaza a la anterior', async () => {
    abrir();
    await escribir('Una maceta de 20 cm en verde');
    fireEvent.click(chip('2 a 10'));
    fireEvent.click(chip('11 a 50'));

    expect(chip('2 a 10').getAttribute('aria-pressed')).toBe('false');
    const href = await hrefDelBoton();
    expect(href).toContain('Cantidad: 11 a 50');
    expect(href).not.toContain('Cantidad: 2 a 10');
  });

  it('volver a tocar el chip marcado lo quita', async () => {
    abrir();
    await escribir('Una maceta de 20 cm en verde');
    fireEvent.click(chip('Sin apuro'));
    fireEvent.click(chip('Sin apuro'));

    expect(chip('Sin apuro').getAttribute('aria-pressed')).toBe('false');
    expect(await hrefDelBoton()).not.toContain('Para cuándo:');
  });

  it('un chip NO reemplaza al texto: sin descripción el botón sigue apagado', async () => {
    abrir();
    await screen.findByRole('dialog');
    fireEvent.click(chip('Más de 50'));
    fireEvent.click(chip('Lo antes posible'));

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Escribir por WhatsApp' }).hasAttribute('disabled')).toBe(true);
    });
    expect(screen.queryByRole('link', { name: 'Escribir por WhatsApp' })).toBeNull();
  });

  it('cerrar y volver a abrir conserva los chips, igual que el texto', async () => {
    // Sin copia en el servidor, lo que el cliente ya eligió no se pierde por cerrar.
    abrir();
    await escribir('Una maceta de 20 cm en verde');
    fireEvent.click(chip('Regalar'));
    fireEvent.click(screen.getByRole('button', { name: 'cerrar' }));
    expect(screen.queryByRole('dialog')).toBeNull();

    fireEvent.click(document.querySelector('[data-bl="cotizar"]') as HTMLElement);
    await screen.findByRole('dialog');
    expect(chip('Regalar').getAttribute('aria-pressed')).toBe('true');
    expect(await hrefDelBoton()).toContain('Es para: regalar');
  });
});

/** «Quiero uno así» de un trabajo entregado: un botón con el texto ya armado. */
const abrirDesdeTrabajo = (texto: string) => {
  const boton = document.createElement('button');
  boton.setAttribute('data-bl', 'cotizar');
  boton.setAttribute('data-bl-texto', texto);
  document.body.appendChild(boton);
  fireEvent.click(boton);
};

describe('cotizar desde un trabajo entregado', () => {
  it('abre con el nombre del trabajo ya escrito y el botón de WhatsApp listo', async () => {
    render(<PiezaAMedida />);
    abrirDesdeTrabajo('Quiero algo como «Trofeo de torneo», que vi en la página.');
    const campo = (await screen.findByLabelText(/qué necesitas/i)) as HTMLTextAreaElement;
    expect(campo.value).toBe('Quiero algo como «Trofeo de torneo», que vi en la página.');
    const boton = await screen.findByRole('link', { name: 'Escribir por WhatsApp' });
    expect(decodeURIComponent(boton.getAttribute('href') ?? '')).toContain('Trofeo de torneo');
  });

  it('NO pisa lo que el cliente ya había escrito', async () => {
    render(<PiezaAMedida />);
    const enlace = document.createElement('a');
    enlace.setAttribute('data-bl', 'cotizar');
    document.body.appendChild(enlace);
    fireEvent.click(enlace);
    const campo = (await screen.findByLabelText(/qué necesitas/i)) as HTMLTextAreaElement;
    fireEvent.change(campo, { target: { value: 'Una maceta de 20 cm en verde' } });
    fireEvent.click(screen.getByRole('button', { name: 'cerrar' }));

    abrirDesdeTrabajo('Quiero algo como «Trofeo de torneo», que vi en la página.');
    const otraVez = (await screen.findByLabelText(/qué necesitas/i)) as HTMLTextAreaElement;
    expect(otraVez.value).toBe('Una maceta de 20 cm en verde');
  });
});
