import { describe, expect, it } from 'vitest';
import { primeraLibre } from './hueco-libre';

describe('primeraLibre', () => {
  it('sin nada debajo se queda en su sitio', () => expect(primeraLibre(() => false)).toBe(0));
  it('sube lo justo para dejar de tapar', () => expect(primeraLibre((s) => s < 40)).toBe(48));
  it('sin hueco cerca devuelve null: el botón se esconde', () => expect(primeraLibre(() => true)).toBeNull());
});
