// Un campo de color: se elige tocando la muestra en vez de abrir una lista. Son radios de
// verdad (ocultos a la vista), así las flechas del teclado y el lector de pantalla andan solos.
import type { CampoApi } from '@/lib/campos';

/** Hasta acá entran como botones de punto y nombre; con más, círculos en cuadrícula. */
const TOPE_DE_BOTONES = 8;

interface Props {
  campo: CampoApi;
  /** Base de los id: `…-nombre` es el título y `…-error`, el aviso. */
  id: string;
  valor: string;
  error?: string;
  onCambiar: (valor: string) => void;
}

export default function SelectorDeColor({ campo: c, id, valor, error, onCambiar }: Props) {
  const enCirculos = c.options.length > TOPE_DE_BOTONES;
  return (
    <div
      className={enCirculos ? 'pdp-colores' : 'pdp-opts'}
      role="radiogroup"
      aria-labelledby={`${id}-nombre`}
      aria-required={c.required || undefined}
      aria-invalid={error ? true : undefined}
      aria-describedby={error ? `${id}-error` : undefined}
    >
      {c.options.map((o) => {
        const on = valor === o;
        const tono = c.swatches?.[o];
        return (
          <label key={o} className={`${enCirculos ? 'pdp-color' : 'pdp-opt'}${on ? ' on' : ''}`}>
            <input
              type="radio"
              className="sr-only"
              name={id}
              value={o}
              checked={on}
              onChange={() => onCambiar(o)}
              // Un radio no se desmarca solo: lo opcional tiene que poder volver a vacío.
              onClick={() => on && !c.required && onCambiar('')}
            />
            {tono && <i style={{ background: tono }} aria-hidden="true" />}
            <span>{o}</span>
          </label>
        );
      })}
    </div>
  );
}
