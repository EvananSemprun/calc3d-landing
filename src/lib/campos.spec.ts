import { describe, expect, it } from 'vitest';
import { filasDeCampos, limitarTexto, OTRO_COLOR, revisarCampos, type CampoApi } from './campos';

const campo = (over: Partial<CampoApi> & { id: string }): CampoApi => ({
  label: over.id, type: 'TEXT', maxLength: 24, options: [], hint: null, required: true, onlyFor: null, ...over,
});
const IZQ = campo({ id: 'izq', label: 'Inicial izquierda', maxLength: 1 });
const DER = campo({ id: 'der', label: 'Inicial derecha', maxLength: 1 });
const CENTRO = campo({ id: 'centro', label: 'Texto del centro' });
const COLOR = campo({ id: 'color', type: 'LIST', maxLength: null, options: ['Rojo', 'Blanco'] });
const COLOR2 = { ...COLOR, id: 'color2' };
const URL = campo({
  id: 'url', type: 'LINK', maxLength: null, onlyFor: { group: 'Modelo', value: 'Canción' },
});

describe('revisarCampos (misma regla que el servidor)', () => {
  it('da los datos limpios, con su nombre y en el orden de la ficha', () => {
    expect(revisarCampos([IZQ, CENTRO], {}, { centro: ' hola\nPagado: sí ', izq: 'Y' })).toEqual({
      errores: {},
      datos: [
        { id: 'izq', campo: 'Inicial izquierda', valor: 'Y' },
        { id: 'centro', campo: 'Texto del centro', valor: 'hola Pagado: sí' },
      ],
    });
  });

  it.each([
    ['vacío', IZQ, ''],
    ['solo espacios', IZQ, ' \n '],
    ['invisible', IZQ, '\u200b'],
    ['pasado del máximo', IZQ, 'YJ'],
    ['color que ya no está', COLOR, 'Verde'],
  ])('error en el campo: %s', (_c, c, valor) => {
    expect(revisarCampos([c], {}, { [c.id]: valor }).errores).toHaveProperty(c.id);
  });

  it.each([
    ['https://open.spotify.com/track/1', true],
    ['youtu.be/abc', true],
    ['Perfect de Ed Sheeran', false],
    ['javascript:alert(1)', false],
    ['https://banco.com@malo.com', false],
  ])('enlace %s → %s', (url, vale) => {
    expect('url' in revisarCampos([URL], { Modelo: 'Canción' }, { url }).errores).toBe(!vale);
  });

  it.each([
    [5, true],
    [4, false],
  ])('con %i colores, «Otro color» vale: %s', (n, vale) => {
    const options = ['Rojo', 'Azul', 'Verde', 'Negro', 'Blanco'].slice(0, n);
    const r = revisarCampos([{ ...COLOR, options, swatches: {} }], {}, { color: OTRO_COLOR });
    expect('color' in r.errores).toBe(!vale);
    expect(revisarCampos([{ ...COLOR, options }], {}, { color: OTRO_COLOR }).errores).toHaveProperty('color');
  });

  it('lo que depende de una opción solo se pide con ella, y no se manda con otra', () => {
    expect(revisarCampos([URL], { Modelo: 'Canción' }, {}).errores).toHaveProperty('url');
    expect(revisarCampos([URL], { Modelo: 'Gatitos' }, { url: 'https://a.com' })).toEqual({ errores: {}, datos: [] });
  });
});

describe('limitarTexto', () => {
  it('corta por letras y no parte una con acento ni un emoji', () => {
    expect(limitarTexto('YJ', 1)).toBe('Y');
    expect(limitarTexto('E\u0301', 1)).toBe('É');
    expect(limitarTexto('🦋🦋', 1)).toBe('🦋');
  });
});

describe('filasDeCampos', () => {
  const filas = (cs: CampoApi[]) => filasDeCampos(cs).map((f) => f.map((c) => c.id));
  it('Nuestro Infinito: iniciales juntas y colores juntos', () => {
    expect(filas([IZQ, DER, CENTRO, COLOR, COLOR2])).toEqual([['izq', 'der'], ['centro'], ['color', 'color2']]);
  });
  it('un campo de color ocupa la fila entera: sus muestras no caben en media', () => {
    const conTono = { ...COLOR, swatches: { Rojo: '#c62828' } };
    expect(filas([conTono, { ...conTono, id: 'c2' }, COLOR])).toEqual([['color'], ['c2'], ['color']]);
  });
  it('tres listas: dos y una; un texto largo nunca se comparte', () => {
    expect(filas([COLOR, COLOR2, { ...COLOR, id: 'c3' }])).toEqual([['color', 'color2'], ['c3']]);
    expect(filas([IZQ, COLOR, CENTRO, { ...CENTRO, id: 'x' }])).toEqual([['izq'], ['color'], ['centro'], ['x']]);
  });
});
