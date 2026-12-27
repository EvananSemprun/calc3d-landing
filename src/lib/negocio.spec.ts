import { describe, expect, it } from 'vitest';
import {
  FRASE_DE_PAGOS,
  IMAGEN_DE_MARCA,
  NEGOCIO,
  PREGUNTAS,
  jsonLdDeFaq,
  jsonLdDeNegocio,
} from './negocio';

const respuestaDe = (fragmento: string): string => {
  const p = PREGUNTAS.find((q) => q.pregunta.includes(fragmento));
  if (!p) throw new Error(`No hay pregunta con «${fragmento}»`);
  return p.respuesta;
};

describe('los datos del negocio (los dio el dueño el 2026-12-18)', () => {
  it('los textos del pie salen de los datos, no al revés', () => {
    expect(NEGOCIO.pieUbicacion).toContain(NEGOCIO.ciudad);
    expect(NEGOCIO.pieEntregas).toContain(NEGOCIO.entregaLocal);
    expect(NEGOCIO.pieEntregas).toContain(NEGOCIO.envioNacional);
    expect(NEGOCIO.textoEntregas).toContain(NEGOCIO.entregaLocal);
    expect(NEGOCIO.textoEntregas).toContain(NEGOCIO.envioNacional);
  });

  it('el horario no promete respuesta inmediata', () => {
    // Decisión del dueño: «escribe cuando quieras», no «atención 24/7».
    expect(NEGOCIO.textoHorario + NEGOCIO.pieHorario).not.toMatch(/24\s*\/\s*7/);
    expect(NEGOCIO.textoHorario).toMatch(/WhatsApp/);
  });

  it('la frase de pagos nombra TODOS los métodos', () => {
    expect(NEGOCIO.pagos.length).toBeGreaterThan(0);
    for (const metodo of NEGOCIO.pagos) {
      expect(FRASE_DE_PAGOS.toLowerCase()).toContain(metodo.toLowerCase());
    }
  });
});

describe('las preguntas frecuentes', () => {
  it('dice cómo se entrega y con quién', () => {
    const r = respuestaDe('envíos');
    expect(r).toContain(NEGOCIO.ciudad);
    expect(r).toContain(NEGOCIO.entregaLocal);
    expect(r).toContain(NEGOCIO.envioNacional);
  });

  it('dice quién paga el envío', () => {
    expect(respuestaDe('paga el envío')).toMatch(/por tu cuenta/);
  });

  it('la respuesta de pago usa la MISMA frase que los beneficios', () => {
    expect(respuestaDe('Cómo se paga')).toContain(FRASE_DE_PAGOS);
  });

  it('dice que se puede retirar, sin publicar una dirección', () => {
    const r = respuestaDe('retirar');
    expect(r).toMatch(/^Sí/);
    expect(r).toContain(NEGOCIO.ciudad);
  });

  it('dice el horario con el texto del negocio', () => {
    expect(respuestaDe('horario')).toBe(NEGOCIO.textoHorario);
  });

  it('ninguna pregunta se repite ni viene vacía', () => {
    const titulos = PREGUNTAS.map((p) => p.pregunta);
    expect(new Set(titulos).size).toBe(titulos.length);
    for (const p of PREGUNTAS) {
      expect(p.pregunta.trim()).not.toBe('');
      expect(p.respuesta.trim()).not.toBe('');
    }
  });
});

describe('jsonLdDeFaq', () => {
  it('lleva una entrada por pregunta visible, con su mismo texto', () => {
    const ld = jsonLdDeFaq(PREGUNTAS);
    expect(ld['@type']).toBe('FAQPage');
    expect(ld.mainEntity).toHaveLength(PREGUNTAS.length);
    PREGUNTAS.forEach((p, i) => {
      expect(ld.mainEntity[i]).toEqual({
        '@type': 'Question',
        name: p.pregunta,
        acceptedAnswer: { '@type': 'Answer', text: p.respuesta },
      });
    });
  });
});

describe('jsonLdDeNegocio', () => {
  const ld = jsonLdDeNegocio('https://bananolab-3d.com');

  it('es una tienda EN LÍNEA, no un local', () => {
    // `LocalBusiness` es para un local con dirección abierta al público.
    expect(ld['@type']).toBe('OnlineStore');
  });

  it('dice la ciudad y nunca una calle ni un horario de local', () => {
    expect(ld.address).toEqual({
      '@type': 'PostalAddress',
      addressLocality: NEGOCIO.ciudad,
      addressRegion: 'Zulia',
      addressCountry: 'VE',
    });
    expect(JSON.stringify(ld)).not.toMatch(/streetAddress|openingHours/);
  });

  it('lleva el correo y las redes', () => {
    expect(ld.email).toBe(NEGOCIO.correo);
    expect(ld.sameAs).toEqual([NEGOCIO.instagram, NEGOCIO.canal]);
  });

  it('la url y la imagen son ABSOLUTAS, con o sin barra final en el sitio', () => {
    expect(ld.url).toBe('https://bananolab-3d.com/');
    expect(ld.image).toBe(`https://bananolab-3d.com${IMAGEN_DE_MARCA}`);
    expect(jsonLdDeNegocio('https://bananolab-3d.com/').image).toBe(ld.image);
  });

  it('sin sitio configurado NO inventa una url relativa', () => {
    const sinSitio = jsonLdDeNegocio(undefined);
    expect(sinSitio).not.toHaveProperty('url');
    expect(sinSitio).not.toHaveProperty('image');
    expect(sinSitio.name).toBe(NEGOCIO.nombre);
  });
});
