import { useEffect, useState, type CSSProperties } from 'react';
import { esTemporadaDeNieve } from '@/lib/temporada';

/**
 * Copos suaves DETRÁS de la mascota, solo en diciembre (2026-12-26).
 *
 * La nieve anterior caía por toda la portada y cruzaba el texto; el dueño la quitó y la
 * pidió de vuelta solo acá. Vive dentro de `.hero-escena`, antes de la imagen: no puede
 * salirse de la escena ni quedar encima de la mascota o de las piezas.
 *
 * Se decide en el NAVEGADOR: el HTML del build no trae copos, o la página publicada en
 * diciembre seguiría nevando en enero. Con «reducir movimiento» los copos se quedan quietos.
 */

/** Cuántos copos. En el teléfono el CSS deja la mitad. */
export const COPOS = 40;

type EstiloCopo = CSSProperties & Record<`--copo-${string}`, string>;

/** Un número fijo entre `min` y `max` para cada copo: siempre los mismos, en cada visita. */
const entre = (i: number, sal: number, min: number, max: number) => {
  const x = Math.sin((i + 1) * 12.9898 + sal * 78.233) * 43758.5453;
  return Math.round((min + (x - Math.floor(x)) * (max - min)) * 100) / 100;
};

export const copos: EstiloCopo[] = Array.from({ length: COPOS }, (_, i) => {
  const caida = entre(i, 1, 14, 26);
  return {
    // Uno por franja de ancho: al azar puro se amontonan.
    left: `${Math.round(((i * 7) % COPOS + entre(i, 2, 0.1, 0.9)) * (10000 / COPOS)) / 100}%`,
    '--copo-tam': `${entre(i, 3, 6, 14)}px`,
    '--copo-opacidad': `${entre(i, 4, 0.5, 0.95)}`,
    '--copo-caida': `${caida}s`,
    // Negativo: al aparecer ya van cayendo, en vez de empezar todos desde arriba.
    '--copo-retardo': `${-entre(i, 5, 0, caida)}s`,
    '--copo-vaiven': `${entre(i, 6, 6, 18)}px`,
    '--copo-quieto': `${entre(i, 7, 6, 88)}%`,
  };
});

export default function Nieve() {
  const [visible, setVisible] = useState(false);
  useEffect(() => setVisible(esTemporadaDeNieve(new Date())), []);
  if (!visible) return null;
  return (
    <div className="nieve" aria-hidden="true">
      {copos.map((estilo, i) => (
        <span key={i} className="copo" style={estilo} />
      ))}
    </div>
  );
}
