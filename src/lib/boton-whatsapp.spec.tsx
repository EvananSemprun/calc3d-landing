// El botón flotante mientras se baja: se aparta al moverse y vuelve al detenerse, ya en su hueco.
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { reglas, reglasCon, sinComentarios } from '../test/css';
import { vigilarBoton } from './boton-whatsapp';

const boton = () => document.querySelector<HTMLElement>('.wa-flotante')!;
const mover = () => window.dispatchEvent(new Event('scroll'));

beforeEach(() => {
  vi.useFakeTimers();
  document.elementsFromPoint = () => [];
  document.body.innerHTML = '<main></main><a class="wa-flotante" href="#">WhatsApp</a>';
  vigilarBoton();
  vi.runAllTimers();
});
afterEach(() => vi.useRealTimers());

describe('vigilarBoton', () => {
  it('se aparta apenas se mueve la página y vuelve al detenerse', () => {
    expect(boton()).not.toHaveAttribute('data-moviendo');
    mover();
    expect(boton()).toHaveAttribute('data-moviendo');
    vi.advanceTimersByTime(150);
    mover();
    vi.advanceTimersByTime(150);
    expect(boton()).toHaveAttribute('data-moviendo');
    vi.advanceTimersByTime(50);
    expect(boton()).not.toHaveAttribute('data-moviendo');
  });

  it('vuelve ya colocado: primero el hueco y después se muestra', () => {
    const orden: string[] = [];
    mover();
    const quitar = boton().removeAttribute.bind(boton());
    vi.spyOn(boton(), 'removeAttribute').mockImplementation((a) => (orden.push(`${a} con ${boton().style.translate}`), quitar(a)));
    boton().style.translate = '';
    vi.runAllTimers();
    expect(orden).toEqual(['data-moviendo con 0px']);
  });
});

describe('el estilo', () => {
  const regla = reglasCon(
    reglas(sinComentarios(readFileSync('src/styles/global.css', 'utf8'))),
    'body:has(.pdp-buy) .wa-flotante[data-moviendo]:not(:focus-visible)',
  );
  it('solo se esconde en la ficha del teléfono, y nunca con el foco puesto', () => {
    expect(regla).toHaveLength(1);
    expect(regla[0].envoltorios).toEqual(['@media (max-width: 900px)']);
    expect(regla[0].cuerpo).toMatch(/opacity: 0; visibility: hidden/);
  });
  it('no desliza: `translate` queda fuera de su transición', () => expect(regla[0].cuerpo).not.toMatch(/translate/));
});
