import { Tag, TreePine, Trophy } from 'lucide-react';
import { describe, expect, it } from 'vitest';
import { iconoDeCategoria } from './icono-categoria';

describe('iconoDeCategoria', () => {
  it('reconoce la categoría por una palabra de su enlace', () => {
    expect(iconoDeCategoria('navidad')).toBe(TreePine);
    expect(iconoDeCategoria('coleccion-deportiva')).toBe(Trophy);
  });

  it('una categoría nueva sin dibujo propio lleva la etiqueta genérica', () => {
    expect(iconoDeCategoria('algo-que-no-existe')).toBe(Tag);
  });

  it('las 13 categorías de hoy tienen el suyo', () => {
    const hoy = ['llaveros', 'navidad', 'colegio', 'coleccion-de-zelda', 'gta-vi', 'coleccion-deportiva', 'coleccion-marvel',
      'hogar', 'sanrio', 'esculturas', 'juguetes-anti-estres', 'negocios-y-exhibidores', 'san-valentin'];
    expect(hoy.filter((s) => iconoDeCategoria(s) === Tag)).toEqual([]);
  });
});
