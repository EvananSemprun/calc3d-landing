import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { enlaceDeCotizar, telefonoInternacional, urlWhatsapp } from './telefono';

describe('telefonoInternacional', () => {
  it('reemplaza el 0 inicial de Venezuela por el código de país 58', () => {
    expect(telefonoInternacional('0412 1234567')).toBe('584121234567');
  });
  it('quita separadores y símbolos', () => {
    expect(telefonoInternacional('+58 (412) 123-4567')).toBe('584121234567');
  });
  it('deja un número ya internacional como está (sin 0 inicial)', () => {
    expect(telefonoInternacional('584121234567')).toBe('584121234567');
  });
  it('cadena vacía o nula → vacío', () => {
    expect(telefonoInternacional('')).toBe('');
    expect(telefonoInternacional(null)).toBe('');
    expect(telefonoInternacional(undefined)).toBe('');
  });
});

describe('urlWhatsapp', () => {
  it('normaliza el teléfono y codifica el mensaje', () => {
    const url = urlWhatsapp('04121234567', 'Hola, qué tal');
    expect(url).toBe('https://wa.me/584121234567?text=Hola%2C%20qu%C3%A9%20tal');
  });
});

describe('enlaceDeCotizar: el enlace de WhatsApp que se hornea (2026-12-19)', () => {
  it('con teléfono arma el enlace con el saludo y el nombre del negocio', () => {
    expect(enlaceDeCotizar({ whatsappPhone: '0412 1234567', businessName: 'Banano Lab' })).toBe(
      'https://wa.me/584121234567?text=Hola%20Banano%20Lab%2C%20quiero%20cotizar%20un%20trabajo.',
    );
  });

  it.each([null, '', '   ', 'sin número'])('sin teléfono (%j) devuelve null: no se hornea un enlace a nadie', (tel) => {
    expect(enlaceDeCotizar({ whatsappPhone: tel, businessName: 'Banano Lab' })).toBeNull();
  });

  // El build y el navegador tienen que armar EL MISMO enlace: si cada uno lo escribe por
  // su cuenta, el horneado y el refrescado dicen cosas distintas.
  it.each(['LinkButton.astro', 'BotonWhatsapp.astro', 'Footer.astro', 'WhatsappCotizar.astro'])(
    '%s arma el enlace con enlaceDeCotizar y no escribe wa.me a mano',
    (archivo) => {
      const codigo = readFileSync(resolve(__dirname, '..', 'components', archivo), 'utf8');
      expect(codigo).toContain('enlaceDeCotizar(');
      expect(codigo).not.toContain('wa.me/');
    },
  );

  it('el botón flotante solo nace oculto si no hay enlace horneado', () => {
    const codigo = readFileSync(resolve(__dirname, '..', 'components', 'BotonWhatsapp.astro'), 'utf8');
    expect(codigo).toContain('hidden={!enlace}');
  });
});
