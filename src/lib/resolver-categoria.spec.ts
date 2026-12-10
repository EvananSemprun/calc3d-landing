import { describe, expect, it } from 'vitest';
import type { Categoria } from './catalogo';
import { adapt } from './producto';
import { resolverCategoria, slugsDeRuta } from './resolver-categoria';

const prod = (slug: string, cat?: string) =>
  adapt({ slug, name: slug, priceUsd: 10, minQty: 1, ...(cat ? { category: { slug: cat, name: cat } } : {}) });

const categorias: Categoria[] = [
  { slug: 'navidad', nombre: 'Navidad' },
  { slug: 'arboles', nombre: 'Árboles', parentSlug: 'navidad' },
  { slug: 'renos', nombre: 'Renos', parentSlug: 'navidad' },
  { slug: 'colegio', nombre: 'Colegio' },
  { slug: 'hogar', nombre: 'Hogar' },
];
const productos = [prod('arbol-1', 'arboles'), prod('estrella', 'navidad'), prod('lapiz', 'colegio'), prod('suelto')];

describe('slugsDeRuta', () => {
  it.each([
    ['/tienda/navidad/', { cat: 'navidad', sub: null }],
    ['/tienda/navidad', { cat: 'navidad', sub: null }],
    ['/tienda/navidad/arboles/', { cat: 'navidad', sub: 'arboles' }],
    ['/tienda/navidad/arboles', { cat: 'navidad', sub: 'arboles' }],
    ['/tienda/espa%C3%B1a/', { cat: 'españa', sub: null }],
    ['/tienda/Navidad/', { cat: 'navidad', sub: null }],
  ])('%s', (ruta, esperado) => {
    expect(slugsDeRuta(ruta)).toEqual(esperado);
  });

  it.each(['/tienda/', '/tienda', '/tienda/a/b/c/', '/producto/x/', '/'])('%s no es una categoría', (ruta) => {
    expect(slugsDeRuta(ruta)).toBeNull();
  });
});

describe('resolverCategoria', () => {
  const resolver = (ruta: string) => resolverCategoria(slugsDeRuta(ruta)!, categorias, productos);

  it('una raíz con productos es su listado (con los de sus hijas)', () => {
    const r = resolver('/tienda/navidad/');
    expect(r.tipo).toBe('listado');
    if (r.tipo !== 'listado') return;
    expect(r.listado.cat).toBe('navidad');
    expect(r.listado.sub).toBeNull();
    expect(r.listado.productos.map((p) => p.id).sort()).toEqual(['arbol-1', 'estrella']);
  });

  it('una subcategoría es solo lo suyo', () => {
    const r = resolver('/tienda/navidad/arboles/');
    expect(r.tipo).toBe('listado');
    if (r.tipo !== 'listado') return;
    expect(r.listado.sub).toBe('arboles');
    expect(r.listado.productos.map((p) => p.id)).toEqual(['arbol-1']);
  });

  it('sin-categoria junta a los huérfanos', () => {
    const r = resolver('/tienda/sin-categoria/');
    expect(r.tipo).toBe('listado');
    if (r.tipo !== 'listado') return;
    expect(r.listado.sinCategoria).toBe(true);
    expect(r.listado.productos.map((p) => p.id)).toEqual(['suelto']);
  });

  it('una categoría de la API sin productos publicados está VACÍA, no inexistente', () => {
    expect(resolver('/tienda/hogar/')).toEqual({ tipo: 'vacia', nombre: 'Hogar' });
  });

  it('una subcategoría sin productos está vacía', () => {
    expect(resolver('/tienda/navidad/renos/')).toEqual({ tipo: 'vacia', nombre: 'Renos' });
  });

  it('un slug desconocido no existe', () => {
    expect(resolver('/tienda/inventada/')).toEqual({ tipo: 'no-existe' });
  });

  it('una hija con la madre EQUIVOCADA en la URL no existe', () => {
    expect(resolver('/tienda/colegio/arboles/')).toEqual({ tipo: 'no-existe' });
    expect(resolver('/tienda/colegio/renos/')).toEqual({ tipo: 'no-existe' });
  });

  it('una hija pedida como si fuera raíz no existe', () => {
    expect(resolver('/tienda/renos/')).toEqual({ tipo: 'no-existe' });
  });

  it('las mayúsculas en la URL resuelven igual que el canónico', () => {
    const r = resolver('/tienda/Navidad/');
    expect(r.tipo).toBe('listado');
  });

  it('trae todos los listados (para los enlaces de los banners)', () => {
    const r = resolver('/tienda/colegio/');
    if (r.tipo !== 'listado') throw new Error('esperaba listado');
    expect(r.listados.map((l) => l.sub ?? l.cat)).toEqual(['navidad', 'arboles', 'colegio', 'sin-categoria']);
  });
});
