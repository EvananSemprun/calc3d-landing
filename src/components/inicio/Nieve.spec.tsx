/**
 * LA NIEVE DE DICIEMBRE EN EL HERO: pantalla y cableado (2026-11-27).
 *
 * Lo que se fija acá y no puede fijar `lib/temporada.spec.ts`:
 * - que el render del SERVIDOR (lo que hornea Astro) no emite ni un copo, en ninguna fecha;
 * - que en el navegador la capa aparece en diciembre y no el 30/11 a las 23:59 de Caracas;
 * - que con `prefers-reduced-motion: reduce` no aparece;
 * - que `HeroEnVivo` de verdad la monta, en sus DOS ramas (con y sin banners), como hija
 *   directa de la `section` y hermana del `.container` — nunca dentro de él, que es donde
 *   rompería la forma del DOM de la que depende la entrada del hero.
 *
 * ⚠️ jsdom no tiene layout ni CSS: que los copos queden DEBAJO del texto, que no capten el
 * clic y que en el teléfono sean 18 se mide en el navegador (ver el informe y el CLAUDE.md).
 * Acá solo existe lo que se ve en el DOM: la capa, su `aria-hidden` y cuántos copos hay.
 *
 * Solo se falsea `Date` (`toFake: ['Date']`): con los temporizadores falsos enteros,
 * `waitFor` no avanzaría nunca.
 */
import { render, waitFor } from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import HeroEnVivo from './HeroEnVivo';
import Nieve, { COPOS, copos } from './Nieve';
import type { Banner } from '@/lib/banner';

const fetchBanners = vi.hoisted(() => vi.fn());
vi.mock('@/lib/api', async () => {
  const real = await vi.importActual<typeof import('@/lib/api')>('@/lib/api');
  return { ...real, fetchBanners };
});
// El buscador del hero importa `astro:transitions/client`, que fuera de Astro no resuelve.
// No es lo que se prueba acá: se lo reemplaza por un campo vacío.
vi.mock('@/components/catalogo/Buscador', () => ({ default: () => null }));

/** 15/12/2026 al mediodía de Caracas. */
const DICIEMBRE = new Date('2026-12-15T16:00:00Z');
/** 30/11/2026 23:59 en Caracas (= 01/12 03:59 UTC: en Madrid ya es diciembre). */
const VISPERA = new Date('2026-12-01T03:59:00Z');

const ARTE = { src: '/banano.png', width: 680, height: 680 };
const BANNER: Banner = { kind: 'HERO', title: 'Navidad', backgroundUrl: 'https://x/fondo.jpg' };

const matchMediaOriginal = window.matchMedia;

/** Un `matchMedia` que dice que el visitante pidió movimiento reducido. */
function pedirMovimientoReducido() {
  window.matchMedia = ((consulta: string) => ({
    ...matchMediaOriginal(consulta),
    matches: consulta.includes('prefers-reduced-motion: reduce'),
  })) as typeof window.matchMedia;
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  // La API de banners no contesta nada nuevo: el hero se queda con lo horneado.
  fetchBanners.mockReturnValue(new Promise(() => {}));
});

afterEach(() => {
  vi.useRealTimers();
  window.matchMedia = matchMediaOriginal;
});

describe('Nieve', () => {
  it('el render del servidor no emite NADA, aunque sea diciembre', () => {
    vi.setSystemTime(DICIEMBRE);
    expect(renderToStaticMarkup(<Nieve />)).toBe('');
    // Y el hero horneado, en sus dos ramas, tampoco trae la capa ni un copo.
    for (const slides of [[], [BANNER]]) {
      const html = renderToStaticMarkup(<HeroEnVivo slidesIniciales={slides} arte={ARTE} />);
      expect(html).not.toMatch(/nieve|copo/);
    }
  });

  it('en diciembre (Caracas) monta la capa con aria-hidden y todos los copos', async () => {
    vi.setSystemTime(DICIEMBRE);
    const { container } = render(<Nieve />);
    const capa = await waitFor(() => {
      const c = container.querySelector('.nieve');
      expect(c).not.toBeNull();
      return c!;
    });
    expect(capa).toHaveAttribute('aria-hidden', 'true');
    expect(capa.querySelectorAll('.copo')).toHaveLength(COPOS);
    expect(COPOS).toBe(36);
  });

  it('el 30/11 a las 23:59 de Caracas no monta nada', async () => {
    vi.setSystemTime(VISPERA);
    const { container } = render(<Nieve />);
    // Se espera a que el efecto haya corrido: un `null` antes del efecto no prueba nada.
    await new Promise((r) => setTimeout(r, 0));
    expect(container.innerHTML).toBe('');
  });

  it('con prefers-reduced-motion: reduce no monta nada, aunque sea diciembre', async () => {
    vi.setSystemTime(DICIEMBRE);
    pedirMovimientoReducido();
    const { container } = render(<Nieve />);
    await new Promise((r) => setTimeout(r, 0));
    expect(container.innerHTML).toBe('');
  });

  it('los copos son deterministas y caen entre 8 y 16 s con opacidad ≤ 0,8', () => {
    // Calculados una vez al cargar el módulo: el mismo arreglo en cada render.
    for (const c of copos) {
      const caida = Number.parseFloat(c['--copo-caida']);
      expect(caida).toBeGreaterThanOrEqual(8);
      expect(caida).toBeLessThanOrEqual(16);
      expect(Number.parseFloat(c['--copo-retardo'])).toBeLessThanOrEqual(0);
      expect(Number(c['--copo-opacidad'])).toBeLessThanOrEqual(0.8);
    }
    // El primer copo de la semilla fija, escrito a mano: si alguien la cambia o mete un
    // `Math.random`, esto cae (y la nieve se re-barajaría en cada carga).
    expect(copos[0]).toEqual({
      left: '23.46%',
      '--copo-tam': '3.54px',
      '--copo-opacidad': '0.69',
      '--copo-caida': '10.26s',
      '--copo-retardo': '-5.05s',
      '--copo-vaiven': '10.95px',
      '--copo-vaiven-dur': '5.83s',
    });
    expect(new Set(copos.map((c) => c.left)).size).toBe(COPOS);
  });
});

describe('HeroEnVivo monta la nieve (cableado)', () => {
  it.each([
    ['sin banners (el arte de marca)', [] as Banner[]],
    ['con banners (el carrusel)', [BANNER]],
  ])('%s: la capa es hija directa de la section, hermana del .container', async (_, slides) => {
    vi.setSystemTime(DICIEMBRE);
    const { container } = render(<HeroEnVivo slidesIniciales={slides} arte={ARTE} />);
    const capa = await waitFor(() => {
      const c = container.querySelector('.nieve');
      expect(c).not.toBeNull();
      return c!;
    });
    expect(capa.parentElement?.matches('section.hero')).toBe(true);
    expect(capa.closest('.container')).toBeNull();
    // Y la forma del DOM de la que depende la entrada del hero sigue intacta.
    expect(container.querySelector('section.hero > .container')).not.toBeNull();
  });

  it('en noviembre el hero no trae la capa', async () => {
    vi.setSystemTime(VISPERA);
    const { container } = render(<HeroEnVivo slidesIniciales={[]} arte={ARTE} />);
    await new Promise((r) => setTimeout(r, 0));
    expect(container.querySelector('.nieve')).toBeNull();
  });
});
