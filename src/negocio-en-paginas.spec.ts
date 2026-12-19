import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { IMAGEN_DE_MARCA, NEGOCIO } from './lib/negocio';

/**
 * LOS DATOS DEL NEGOCIO SE ESCRIBEN UNA VEZ (2026-12-18).
 *
 * Ciudad, entregas, horario, correo y pagos viven en `lib/negocio.ts`. El pie, la FAQ, los
 * beneficios y los datos estructurados los leen de ahí: con dos copias, el día que cambie
 * la empresa de envíos el pie diría una cosa y la FAQ otra, con todo en verde.
 *
 * ⚠️ LÍMITE: un `.astro` no se puede renderizar desde vitest, así que esto compara el
 * FUENTE. Ve que la página LEE el dato; que el dato llegue al HTML lo comprueba
 * `pnpm test:dist` sobre el `dist/` construido.
 */

const RAIZ = join(__dirname, '..');
const fuente = (ruta: string) =>
  readFileSync(join(RAIZ, ruta), 'utf8')
    // Sin comentarios: la prosa nombra los datos y no es lo que se publica.
    .replace(/\{\/\*[\s\S]*?\*\/\}/g, '')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/<!--[\s\S]*?-->/g, '');

const pie = fuente('src/components/Footer.astro');
const portada = fuente('src/pages/index.astro');
const layout = fuente('src/layouts/Base.astro');

describe('el pie dice dónde está el negocio y cómo entrega', () => {
  it.each(['textoUbicacion', 'textoEntregas', 'textoHorario'])('pinta NEGOCIO.%s', (campo) => {
    expect(pie).toContain(`{NEGOCIO.${campo}}`);
  });

  it('no escribe a mano ningún dato que ya está en negocio.ts', () => {
    for (const dato of [NEGOCIO.ciudad, NEGOCIO.entregaLocal, NEGOCIO.envioNacional, NEGOCIO.correo]) {
      expect(pie, `«${dato}» está escrito a mano en el pie`).not.toContain(dato);
    }
  });

  it('el correo es un enlace mailto con su ícono', () => {
    const enlace = [...pie.matchAll(/<a\b[\s\S]*?<\/a>/g)].map((m) => m[0]).find((a) => a.includes('mailto:'));
    expect(enlace, 'No hay enlace mailto en el pie').toBeDefined();
    expect(enlace).toContain('`mailto:${NEGOCIO.correo}`');
    expect(enlace).toContain('<IconoRed red="correo" />');
    // Se parte SOLO antes de la arroba (`<wbr />`): en la columna angosta del pie, partir
    // en cualquier letra dejaba «…@gmail.co» arriba y una «m» sola abajo (visto el 18/12).
    expect(enlace).toContain('{usuarioDelCorreo}<wbr />@{dominioDelCorreo}');
    expect(enlace).not.toMatch(/break-all/);
  });

  it('las redes del pie son las mismas que van en los datos estructurados', () => {
    expect(pie).toContain(`href="${NEGOCIO.instagram}"`);
    expect(pie).toContain(`href="${NEGOCIO.canal}"`);
  });
});

describe('la portada', () => {
  it('la FAQ visible y la de los datos estructurados son el MISMO arreglo', () => {
    expect(portada).toContain('<Faq preguntas={PREGUNTAS} />');
    expect(portada).toContain('jsonLdDeFaq(PREGUNTAS)');
    expect(portada, 'La portada volvió a declarar sus propias preguntas').not.toMatch(/const preguntas\s*=/);
  });

  it('manda los datos estructurados del negocio al layout', () => {
    expect(portada).toMatch(/jsonLdDeNegocio\(Astro\.site\?\.href\)/);
    expect(portada).toMatch(/<Base[\s\S]*?\bjsonLd=\{/);
  });

  it('el beneficio de pago usa la frase de pagos, no un texto propio', () => {
    expect(portada).toContain('FRASE_DE_PAGOS');
  });
});

describe('la imagen para compartir', () => {
  it('toda página la lleva: es el valor por defecto del layout', () => {
    // Por defecto y no página por página: así también la llevan las páginas fijas
    // (/cascaras/) y la 404, y una página nueva no puede olvidársela.
    expect(layout).toMatch(/\bimage\s*=\s*IMAGEN_DE_MARCA\b/);
  });

  it('el archivo existe en public/ y mide 1200×630', () => {
    const archivo = join(RAIZ, 'public', IMAGEN_DE_MARCA.replace(/^\//, ''));
    expect(existsSync(archivo), `Falta ${IMAGEN_DE_MARCA} en public/`).toBe(true);
    const png = readFileSync(archivo);
    expect(png.subarray(1, 4).toString('ascii')).toBe('PNG');
    // IHDR: ancho y alto en los bytes 16-23, big-endian.
    expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1200, 630]);
  });

  it('pesa menos de 300 KB (WhatsApp descarta las pesadas)', () => {
    const archivo = join(RAIZ, 'public', IMAGEN_DE_MARCA.replace(/^\//, ''));
    expect(readFileSync(archivo).length).toBeLessThan(300 * 1024);
  });
});
