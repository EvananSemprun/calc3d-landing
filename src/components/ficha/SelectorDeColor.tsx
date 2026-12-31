// Un campo de color con pocos colores: se elige tocando la muestra. Son radios de verdad
// (ocultos a la vista), así las flechas del teclado y el lector de pantalla andan solos.
// Con más de `TOPE_DE_COLORES` lo reemplaza `ListaDeColores`.
import type { CampoApi } from '@/lib/campos';

export interface PropsDeColor {
  campo: CampoApi;
  /** Base de los id: `…-nombre` es el título y `…-error`, el aviso. */
  id: string;
  valor: string;
  error?: string;
  onCambiar: (valor: string) => void;
}

export default function SelectorDeColor({ campo: c, id, valor, error, onCambiar }: PropsDeColor) {
  return (
    <div
      className="pdp-opts"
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
          <label key={o} className={`pdp-opt${on ? ' on' : ''}`}>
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
