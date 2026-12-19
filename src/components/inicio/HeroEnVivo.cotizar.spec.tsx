/**
 * El botón «Cotizar por WhatsApp» del hero nace con el enlace horneado (2026-12-19): es
 * el primer botón de venta de la portada y con `href="#"` no servía sin JavaScript.
 */
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import HeroEnVivo from './HeroEnVivo';
import type { Banner } from '@/lib/banner';

const arte = { src: '/banano.png', width: 10, height: 10 };
const ENLACE = 'https://wa.me/584121234567?text=Hola';
const hrefs = (html: string) => [...html.matchAll(/<a href="([^"]*)" data-bl="cotizar"/g)].map((m) => m[1]);
const banner = { type: 'HERO', title: 'Navidad', imageUrl: 'https://fotos.bananolab-3d.com/a.png' } as unknown as Banner;

describe('HeroEnVivo: el enlace de cotizar horneado', () => {
  it('sin banners, el botón lleva el enlace que le dan', () => {
    expect(hrefs(renderToStaticMarkup(<HeroEnVivo slidesIniciales={[]} arte={arte} enlaceCotizar={ENLACE} />))).toEqual([ENLACE]);
  });

  it('con banners, el botón de cada diapositiva también', () => {
    const html = renderToStaticMarkup(<HeroEnVivo slidesIniciales={[banner]} arte={arte} enlaceCotizar={ENLACE} />);
    expect(hrefs(html).length).toBeGreaterThan(0);
    expect(new Set(hrefs(html))).toEqual(new Set([ENLACE]));
  });

  it('sin enlace (el negocio no tiene teléfono) queda en «#», que es lo que el script esconde', () => {
    expect(hrefs(renderToStaticMarkup(<HeroEnVivo slidesIniciales={[]} arte={arte} enlaceCotizar={null} />))).toEqual(['#']);
    expect(hrefs(renderToStaticMarkup(<HeroEnVivo slidesIniciales={[]} arte={arte} />))).toEqual(['#']);
  });
});
