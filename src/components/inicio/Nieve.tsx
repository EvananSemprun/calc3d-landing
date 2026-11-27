import { useEffect, useState, type CSSProperties } from 'react';
import { esTemporadaDeNieve } from '@/lib/temporada';

/**
 * Nieve en el hero de la portada, solo en diciembre (2026-11-27). Ver «Nieve de diciembre»
 * en el CLAUDE.md del repo.
 *
 * ⚠️ **En el render del SERVIDOR no pinta NADA.** Lo que hornea Astro es idéntico todo el
 * año: la decisión se toma en un efecto, en el navegador, con la fecha del momento. Si se
 * decidiera en el render, el HTML dependería del DÍA DEL BUILD (un despliegue del 30/11
 * dejaría el sitio sin nieve todo diciembre, y uno del 31/12 la dejaría puesta en enero).
 *
 * ⚠️ **Con `prefers-reduced-motion: reduce` tampoco pinta nada**: es movimiento continuo y
 * puramente decorativo. Además `global.css` la esconde con esa preferencia, por si cambia
 * con la página abierta (este efecto solo mira al montar).
 *
 * La capa va FUERA del `.container` del hero, como `.hero-fondo`, y por DEBAJO del texto
 * (el `.container` del hero lleva `z-index: 1`). `pointer-events: none` además, para que
 * un copo nunca se quede con un clic.
 *
 * Límite conocido: si alguien deja la portada abierta cruzando la medianoche del 31/12, la
 * nieve sigue hasta que recargue o navegue. Es decoración; no vale un temporizador.
 */

/** Cuántos copos se dibujan. En ≤560px el CSS esconde la segunda mitad (quedan 18). */
export const COPOS = 36;

/** Semilla fija: los copos salen siempre iguales, en cada render y en cada visita. */
const SEMILLA = 20261201;

/** mulberry32: un generador pseudoaleatorio chico y determinista. */
function generador(semilla: number) {
  let a = semilla >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const entre = (azar: () => number, min: number, max: number) => min + azar() * (max - min);
const redondo = (n: number) => Math.round(n * 100) / 100;

/** Las variables que lee `.copo` en `global.css`. */
type EstiloCopo = CSSProperties & Record<`--copo-${string}`, string>;

/**
 * Los copos, calculados UNA vez al cargar el módulo (no en cada render: así no se
 * re-barajan cuando el hero cambia de diapositiva).
 */
export const copos: EstiloCopo[] = (() => {
  const azar = generador(SEMILLA);
  return Array.from({ length: COPOS }, () => {
    const caida = entre(azar, 8, 16);
    return {
      left: `${redondo(entre(azar, 0, 100))}%`,
      '--copo-tam': `${redondo(entre(azar, 3, 8))}px`,
      '--copo-opacidad': `${redondo(entre(azar, 0.35, 0.8))}`,
      '--copo-caida': `${redondo(caida)}s`,
      // Retardo NEGATIVO: al aparecer, cada copo ya va por la mitad de su caída. Sin
      // esto, el hero arranca vacío y la nieve "empieza a llover" desde arriba.
      '--copo-retardo': `${redondo(-entre(azar, 0, caida))}s`,
      '--copo-vaiven': `${redondo(entre(azar, 8, 28))}px`,
      '--copo-vaiven-dur': `${redondo(entre(azar, 3, 6))}s`,
    };
  });
})();

export default function Nieve() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const quieto = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    setVisible(!quieto && esTemporadaDeNieve(new Date()));
  }, []);

  if (!visible) return null;

  return (
    <div className="nieve" aria-hidden="true">
      {copos.map((estilo, i) => (
        <span key={i} className="copo" style={estilo} />
      ))}
    </div>
  );
}
