/**
 * La isla del catálogo, CABLEADA en pantalla (2026-11-26): buscador, chips y orden arriba.
 *
 * La lógica pura está en `lib/catalogo.spec.ts`; acá se fija lo que vive en el JSX y que
 * una función pura no ve: que el campo filtre de verdad, que el select ordene, que los
 * chips sean ENLACES con `aria-current` y que la URL se escriba conservando el estado del
 * router. Borrar el `onChange` del campo deja la función pura perfectamente verde.
 *
 * ⚠️ jsdom no tiene layout ni CSS: nada de geometría acá (eso se midió en el navegador).
 */
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import Catalogo from './Catalogo';
import { vistaDeListado } from '@/lib/catalogo';
import { adapt } from '@/lib/producto';
import type { InfoApi } from '@/lib/api';

// La API «caída»: la isla se queda con lo horneado, que es lo que se le pasa por props.
const fetchProductosCompletos = vi.hoisted(() => vi.fn());
const fetchCategorias = vi.hoisted(() => vi.fn());
vi.mock('@/lib/api', async () => {
  const real = await vi.importActual<typeof import('@/lib/api')>('@/lib/api');
  return { ...real, fetchProductosCompletos, fetchCategorias };
});

// Radix Select usa APIs de puntero y de scroll que jsdom no trae. Son del ENTORNO de
// prueba, no del componente: van acá y no como guardas en el código.
beforeAll(() => {
  Element.prototype.hasPointerCapture ??= () => false;
  Element.prototype.releasePointerCapture ??= () => {};
  Element.prototype.scrollIntoView ??= () => {};
});

const info: InfoApi = { businessName: 'Banano Lab', whatsappPhone: null, currency: 'USD', rate: null, storageReady: false };

const productos = [
  adapt({ slug: 'taza', name: 'Taza Grande', priceUsd: 12, minQty: 1 }),
  adapt({ slug: 'corazon', name: 'Llavero Corazón', priceUsd: 3, minQty: 1 }),
  adapt({ slug: 'arbol', name: 'Árbol de Navidad', priceUsd: 20, minQty: 1, badge: 'Oferta' }),
  adapt({ slug: 'mate', name: 'Mate Corazón', priceUsd: 8, minQty: 1 }),
];
const raices = [
  { slug: 'llaveros', nombre: 'Llaveros' },
  { slug: 'navidad', nombre: 'Navidad' },
];

/** El estado que deja el router de astro:transitions en la entrada de historia. */
const ESTADO_ROUTER = { index: 3, scrollX: 0, scrollY: 120 };

/** Pone la URL de la pestaña CONSERVANDO el formato del estado del router (ver estado-de-historia.spec.ts). */
function irA(ruta: string) {
  window.history.replaceState({ ...window.history.state, ...ESTADO_ROUTER }, '', ruta);
}

function montar({
  cat = null as string | null,
  sub = null as string | null,
  pagina = 1,
  paginas = 1,
  lista = productos,
} = {}) {
  const vista = vistaDeListado(lista, pagina);
  return render(
    <Catalogo
      productos={vista.productos}
      indice={vista.indice}
      raices={raices}
      info={info}
      cat={cat}
      sub={sub}
      pagina={pagina}
      paginas={paginas}
    />,
  );
}

const nombres = () =>
  screen.getAllByRole('article').map((a) => within(a).getByRole('heading').textContent);
const contador = () => screen.getByRole('status').textContent;
const campo = () => screen.getByRole('searchbox', { name: 'Buscar en el catálogo' });

beforeEach(() => {
  fetchProductosCompletos.mockRejectedValue(new Error('sin red'));
  fetchCategorias.mockRejectedValue(new Error('sin red'));
  irA('/tienda/');
});
afterEach(() => irA('/'));

describe('Catalogo: buscador, chips y orden arriba', () => {
  it('sin búsqueda muestra la página horneada, en orden «Destacados»', () => {
    montar();
    expect(nombres()).toEqual(['Árbol de Navidad', 'Taza Grande', 'Llavero Corazón', 'Mate Corazón']);
    expect(contador()).toBe('4 productos');
  });

  it('escribir en el buscador filtra (sin tildes ni mayúsculas) y cambia el contador', () => {
    montar();
    fireEvent.change(campo(), { target: { value: 'CORAZON' } });
    expect(nombres()).toEqual(['Llavero Corazón', 'Mate Corazón']);
    expect(contador()).toBe('2 productos');
    fireEvent.change(campo(), { target: { value: 'mate corazón' } });
    expect(nombres()).toEqual(['Mate Corazón']);
    expect(contador()).toBe('1 producto');
  });

  it('sin resultados lo dice, y «Limpiar búsqueda» vuelve a la página horneada', () => {
    montar();
    fireEvent.change(campo(), { target: { value: 'dinosaurio' } });
    expect(screen.getByText('No encontramos productos con esa búsqueda.')).toBeInTheDocument();
    expect(contador()).toBe('0 productos');
    fireEvent.click(screen.getByRole('button', { name: 'Limpiar búsqueda' }));
    expect(campo()).toHaveValue('');
    expect(nombres()).toHaveLength(4);
  });

  it('listado vivo vacío + orden elegido: dice que no hay productos, no «búsqueda sin resultados»', () => {
    irA('/tienda/?orden=precio-asc');
    montar({ lista: [] });
    expect(screen.getByText('Todavía no hay productos publicados.')).toBeInTheDocument();
    expect(screen.queryByText(/No encontramos productos/)).toBeNull();
    expect(screen.queryByRole('button', { name: 'Limpiar búsqueda' })).toBeNull();
  });

  it('una categoría vacía dice que no hay productos AHÍ y enlaza a todo el catálogo', () => {
    montar({ cat: 'llaveros', lista: [] });
    expect(screen.getByText('Por ahora no hay productos en esta categoría.')).toBeInTheDocument();
    expect(screen.queryByText(/Estamos preparando el catálogo/)).toBeNull();
    expect(screen.getByRole('link', { name: 'Ver todo el catálogo' })).toHaveAttribute('href', '/tienda/');
  });

  it('elegir «Precio menor» ordena por precio', async () => {
    montar();
    const orden = screen.getByRole('combobox', { name: 'Ordenar' });
    fireEvent.keyDown(orden, { key: 'Enter' });
    fireEvent.click(await screen.findByRole('option', { name: 'Precio menor' }));
    await waitFor(() => expect(nombres()).toEqual(['Llavero Corazón', 'Mate Corazón', 'Taza Grande', 'Árbol de Navidad']));
    expect(orden).toHaveTextContent('Precio menor');
  });

  it('los chips son ENLACES: «Todas» y cada raíz, con aria-current solo en el activo', () => {
    montar();
    const nav = screen.getByRole('navigation', { name: 'Categorías' });
    const chips = within(nav).getAllByRole('link');
    expect(chips.map((a) => [a.textContent, a.getAttribute('href')])).toEqual([
      ['Todas', '/tienda/'],
      ['Llaveros', '/tienda/llaveros/'],
      ['Navidad', '/tienda/navidad/'],
    ]);
    expect(chips.map((a) => a.getAttribute('aria-current'))).toEqual(['page', null, null]);
  });

  it('en una categoría el chip activo es el suyo; en una subcategoría, el de su madre', () => {
    montar({ cat: 'navidad' });
    expect(screen.getByRole('link', { name: 'Navidad' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: 'Todas' })).not.toHaveAttribute('aria-current');
  });

  it('en una subcategoría el chip activo es el de su madre, con aria-current="true" (apunta a otra URL)', () => {
    montar({ cat: 'llaveros', sub: 'con-logo' });
    expect(screen.getByRole('link', { name: 'Llaveros' })).toHaveAttribute('aria-current', 'true');
  });

  it('en /…/pagina/N/ el chip activo lleva aria-current="true", no "page"', () => {
    montar({ cat: 'navidad', pagina: 2, paginas: 2 });
    expect(screen.getByRole('link', { name: 'Navidad' })).toHaveAttribute('aria-current', 'true');
    expect(screen.getByRole('link', { name: 'Todas' })).not.toHaveAttribute('aria-current');
  });

  it('en el general paginado, «Todas» también lleva "true"', () => {
    montar({ pagina: 2, paginas: 2 });
    expect(screen.getByRole('link', { name: 'Todas' })).toHaveAttribute('aria-current', 'true');
  });

  it('al buscar, los chips llevan la búsqueda a la otra categoría', () => {
    montar();
    fireEvent.change(campo(), { target: { value: 'taza' } });
    expect(screen.getByRole('link', { name: 'Llaveros' })).toHaveAttribute('href', '/tienda/llaveros/?q=taza');
  });

  it('la URL refleja q y orden, y CONSERVA el estado del router en la entrada', async () => {
    montar();
    fireEvent.change(campo(), { target: { value: 'taza' } });
    await waitFor(() => expect(window.location.search).toBe('?q=taza'));
    // ⚠️ Si la isla pisara la entrada con `null`, el router la deja muda y ATRÁS no cambia
    // la pantalla: lo que se exige es que el estado SIGA siendo el del router.
    expect(window.history.state).toEqual(expect.objectContaining(ESTADO_ROUTER));

    const orden = screen.getByRole('combobox', { name: 'Ordenar' });
    fireEvent.keyDown(orden, { key: 'Enter' });
    fireEvent.click(await screen.findByRole('option', { name: 'Precio mayor' }));
    await waitFor(() => expect(window.location.search).toBe('?q=taza&orden=precio-desc'));
    expect(window.history.state).toEqual(expect.objectContaining(ESTADO_ROUTER));
  });

  it('se restaura desde ?q= y ?orden= al montar', async () => {
    irA('/tienda/?q=coraz%C3%B3n&orden=precio-desc');
    montar();
    await waitFor(() => expect(campo()).toHaveValue('corazón'));
    expect(nombres()).toEqual(['Mate Corazón', 'Llavero Corazón']);
    expect(contador()).toBe('2 productos');
    // Restaurar no borra los parámetros (regla 1: no sincronizar antes de restaurar).
    expect(window.location.search).toBe('?q=coraz%C3%B3n&orden=precio-desc');
  });

  it('un orden desconocido en la URL se ignora y la URL se limpia', async () => {
    irA('/tienda/?orden=raro');
    montar();
    await act(async () => {});
    expect(nombres()).toHaveLength(4);
    await waitFor(() => expect(window.location.search).toBe(''));
  });

  it('no hay columna lateral, ni botón «Filtros», ni controles de color o precio', () => {
    const { container } = montar();
    expect(screen.queryByRole('button', { name: /filtros/i })).toBeNull();
    expect(container.querySelector('aside, .filters, [role="slider"]')).toBeNull();
  });
});

describe('Catalogo: estados vacíos de la página estática', () => {
  it('sin productos dice «Todavía no hay productos publicados», no una grilla muda', () => {
    montar({ lista: [] });
    expect(screen.getByText('Todavía no hay productos publicados.')).toBeInTheDocument();
    expect(screen.queryAllByRole('article')).toHaveLength(0);
    expect(contador()).toBe('0 productos');
  });

  it('una página N que ya no existe ofrece volver a la página 1 del listado', () => {
    montar({ cat: 'navidad', pagina: 3, paginas: 3 });
    expect(screen.getByText('Esta página del catálogo ya no existe.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ir a la página 1' })).toHaveAttribute('href', '/tienda/navidad/');
  });

  it('en el general, la página 1 es /tienda/', () => {
    montar({ pagina: 2, paginas: 2 });
    expect(screen.getByRole('link', { name: 'Ir a la página 1' })).toHaveAttribute('href', '/tienda/');
  });
});

describe('Catalogo: el refresco en vivo con la API respondiendo', () => {
  const vivo = (slug: string, nombre: string, cat?: string) =>
    adapt({ slug, name: nombre, priceUsd: 5, minQty: 1, ...(cat ? { category: { slug: cat, name: cat } } : {}) });
  const categorias = [
    { slug: 'llaveros', nombre: 'Llaveros', parentSlug: null },
    { slug: 'navidad', nombre: 'Navidad', parentSlug: null },
    { slug: 'tazas', nombre: 'Tazas', parentSlug: null },
  ];
  const chipsEnPantalla = () =>
    within(screen.getByRole('navigation', { name: 'Categorías' }))
      .getAllByRole('link')
      .map((a) => a.textContent);

  it('rederiva los chips: aparece una raíz nueva y se va la que quedó vacía', async () => {
    // Navidad (horneada) se quedó sin productos; Tazas (nueva) ganó uno.
    fetchProductosCompletos.mockResolvedValue([vivo('a', 'Llavero A', 'llaveros'), vivo('t', 'Taza T', 'tazas')]);
    fetchCategorias.mockResolvedValue(categorias);
    montar();
    expect(chipsEnPantalla()).toEqual(['Todas', 'Llaveros', 'Navidad']);
    await waitFor(() => expect(chipsEnPantalla()).toEqual(['Todas', 'Llaveros', 'Tazas']));
  });

  it('el general usa TODOS los productos, también los sin categoría', async () => {
    fetchProductosCompletos.mockResolvedValue([
      vivo('a', 'Llavero A', 'llaveros'),
      vivo('h', 'Huérfano H'),
      vivo('t', 'Taza T', 'tazas'),
    ]);
    fetchCategorias.mockResolvedValue(categorias);
    montar();
    await waitFor(() => expect(nombres()).toEqual(['Llavero A', 'Huérfano H', 'Taza T']));
    expect(contador()).toBe('3 productos');
  });

  it('una categoría que quedó sin productos se ve VACÍA, no con lo horneado', async () => {
    fetchProductosCompletos.mockResolvedValue([vivo('a', 'Llavero A', 'llaveros')]);
    fetchCategorias.mockResolvedValue(categorias);
    montar({ cat: 'navidad' });
    expect(nombres()).toHaveLength(4);
    await waitFor(() => expect(screen.getByText('Por ahora no hay productos en esta categoría.')).toBeInTheDocument());
    expect(screen.queryAllByRole('article')).toHaveLength(0);
    expect(contador()).toBe('0 productos');
  });
});
