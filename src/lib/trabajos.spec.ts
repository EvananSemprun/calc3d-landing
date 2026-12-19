import { describe, expect, it } from 'vitest';
import { destinoDeTrabajo, textoParaCotizar, trabajosParaMostrar, type Trabajo } from './trabajos';

const base: Trabajo = {
  titulo: 'Llaveros para una cafetería',
  paraQuien: 'Una cafetería de Maracaibo',
  frase: 'Quedaron igualitos al logo',
  imageUrl: 'https://fotos.example/a.png',
  productSlug: 'llavero-con-logo',
};

describe('destinoDeTrabajo', () => {
  it('con producto, «Quiero uno así» lleva a SU ficha', () => {
    expect(destinoDeTrabajo(base)).toEqual({ tipo: 'ficha', href: '/producto/llavero-con-logo/' });
  });

  it('sin producto, abre la cotización con el nombre del trabajo ya escrito', () => {
    const destino = destinoDeTrabajo({ ...base, productSlug: null });
    expect(destino.tipo).toBe('cotizar');
    expect(destino).toEqual({ tipo: 'cotizar', texto: textoParaCotizar(base.titulo) });
  });

  it('un slug vacío cuenta como sin producto: no arma un enlace a /producto//', () => {
    expect(destinoDeTrabajo({ ...base, productSlug: '' }).tipo).toBe('cotizar');
  });
});

describe('textoParaCotizar', () => {
  it('nombra el trabajo y alcanza para mandar el mensaje sin escribir nada más', () => {
    const texto = textoParaCotizar('Trofeo');
    expect(texto).toBe('Quiero algo como «Trofeo», que vi en la página.');
    // El modal exige 10 caracteres: con el texto precargado el botón ya tiene que servir.
    expect(texto.length).toBeGreaterThanOrEqual(10);
  });
});

describe('trabajosParaMostrar', () => {
  it('descarta el que llega sin foto o sin título: no se dibuja un hueco', () => {
    const lista = trabajosParaMostrar([
      base,
      { ...base, titulo: 'Sin foto', imageUrl: '' },
      { ...base, titulo: '   ' },
    ]);
    expect(lista.map((t) => t.titulo)).toEqual(['Llaveros para una cafetería']);
  });

  it('respeta el orden del panel y no inventa nada si no hay ninguno', () => {
    const otro = { ...base, titulo: 'Trofeo' };
    expect(trabajosParaMostrar([otro, base]).map((t) => t.titulo)).toEqual(['Trofeo', base.titulo]);
    expect(trabajosParaMostrar([])).toEqual([]);
  });

  it('una respuesta que no es una lista no rompe la portada', () => {
    expect(trabajosParaMostrar(undefined as unknown as Trabajo[])).toEqual([]);
  });
});
