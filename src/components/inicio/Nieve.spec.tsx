/**
 * La nieve de diciembre, solo detrás de la mascota. ⚠️ jsdom no tiene CSS: que no toque el
 * texto se mide en el navegador; acá se fija dónde va en el DOM y cuándo aparece.
 */
import { render } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import HeroEnVivo from './HeroEnVivo';
import Nieve, { COPOS } from './Nieve';

const hero = <HeroEnVivo slidesIniciales={[]} arte={{ src: '/b.png', width: 10, height: 10 }} />;
const hoyEs = (iso: string) => vi.setSystemTime(new Date(iso));

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('sin red')));
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('Nieve', () => {
  it('el HTML del build no trae copos, ni siquiera en diciembre', () => {
    hoyEs('2026-12-26T12:00:00Z');
    expect(renderToStaticMarkup(<Nieve />)).toBe('');
  });

  it('en diciembre aparece, y es decorativa', () => {
    hoyEs('2026-12-26T12:00:00Z');
    const { container } = render(<Nieve />);
    expect(container.querySelector('.nieve')).toHaveAttribute('aria-hidden', 'true');
    expect(container.querySelectorAll('.copo')).toHaveLength(COPOS);
  });

  it('fuera de diciembre no hay nada', () => {
    hoyEs('2027-01-02T12:00:00Z');
    expect(render(<Nieve />).container).toBeEmptyDOMElement();
  });

  it('en la portada va dentro de la escena y ANTES de la mascota: queda detrás', () => {
    hoyEs('2026-12-26T12:00:00Z');
    const { container } = render(hero);
    const nieve = container.querySelector('.nieve')!;
    expect(nieve.parentElement).toHaveClass('hero-escena');
    expect(nieve.nextElementSibling).toHaveClass('hero-art');
    expect(container.querySelectorAll('.nieve')).toHaveLength(1);
  });

  it('la mascota y las piezas van por encima con capa propia, no por su lugar en el DOM', () => {
    // En el teléfono la imagen lleva `order: -1` y los copos le pasaban por delante.
    const css = readFileSync('src/styles/global.css', 'utf8');
    expect(css).toMatch(/\.hero-escena \.hero-art \{[^}]*z-index: 1;/);
    expect(css).toMatch(/\.hero-piezas li \{[^}]*z-index: 2;/);
    expect(css).not.toMatch(/\.nieve \{[^}]*z-index/);
  });
});
