// Los campos propios de un producto, en lugar del cuadro único. Los avisos salen al
// intentar agregar y no antes: un formulario que regaña recién abierto se lee como roto.
import { useId, type Ref } from 'react';
import { admiteOtroColor, filasDeCampos, limitarTexto, type CampoApi } from '@/lib/campos';
import ListaDeColores from './ListaDeColores';
import SelectorDeColor from './SelectorDeColor';

interface Props {
  /** Solo los que se piden con lo elegido. */
  campos: CampoApi[];
  valores: Record<string, string>;
  onCambiar: (id: string, valor: string) => void;
  /** Error por id de campo; vacío si todavía no se intentó agregar. */
  errores: Record<string, string>;
  /** Para llevar el foco al primero que falta. */
  contenedor?: Ref<HTMLDivElement>;
}

export default function CamposDePersonalizacion({ campos, valores, onCambiar, errores, contenedor }: Props) {
  const base = useId();

  const control = (c: CampoApi) => {
    const id = `${base}-${c.id}`;
    const error = errores[c.id];
    const maximo = c.type === 'TEXT' ? (c.maxLength ?? 0) : 0;
    const conTope = maximo > 3;
    // Con muchos colores, una lista: ella misma muestra el elegido y su ayuda.
    const enLista = admiteOtroColor(c);
    const ControlDeColor = enLista ? ListaDeColores : SelectorDeColor;
    const comunes = {
      id,
      value: valores[c.id] ?? '',
      'aria-required': c.required || undefined,
      'aria-invalid': error ? (true as const) : undefined,
      'aria-describedby': [error && `${id}-error`, conTope && `${id}-tope`].filter(Boolean).join(' ') || undefined,
    };
    return (
      <div className="pdp-campo" key={c.id}>
        <div className="pdp-campo-nombre">
          {c.swatches ? <span id={`${id}-nombre`}>{c.label}</span> : <label htmlFor={id}>{c.label}</label>}
          {!c.required && <span className="dim"> (opcional)</span>}
          {c.swatches && !enLista && (valores[c.id] || c.hint) && <span className="dim">: {valores[c.id] || c.hint}</span>}
        </div>
        {c.swatches ? (
          <ControlDeColor
            campo={c}
            id={id}
            valor={valores[c.id] ?? ''}
            error={error}
            onCambiar={(v) => onCambiar(c.id, v)}
          />
        ) : c.type === 'LIST' ? (
          <select {...comunes} onChange={(e) => onCambiar(c.id, e.target.value)}>
            <option value="">{c.hint || 'Elige…'}</option>
            {c.options.map((o) => (
              <option key={o} value={o}>
                {o}
              </option>
            ))}
          </select>
        ) : (
          <input
            {...comunes}
            type="text"
            inputMode={c.type === 'LINK' ? 'url' : undefined}
            autoCapitalize={c.type === 'LINK' ? 'none' : undefined}
            autoComplete="off"
            maxLength={c.type === 'LINK' ? 500 : undefined}
            placeholder={c.hint ?? undefined}
            onChange={(e) =>
              onCambiar(c.id, maximo ? limitarTexto(e.target.value, maximo) : e.target.value)
            }
          />
        )}
        {conTope && (
          <p id={`${id}-tope`} className="dim pdp-campo-tope">
            Hasta {maximo} caracteres
          </p>
        )}
        {error && (
          <p id={`${id}-error`} className="pdp-custom-error">
            {error}
          </p>
        )}
      </div>
    );
  };

  return (
    <div className="pdp-campos" ref={contenedor}>
      {filasDeCampos(campos).map((fila) => (
        <div className={`pdp-campos-fila${fila.length === 2 ? ' doble' : ''}`} key={fila[0].id}>
          {fila.map(control)}
        </div>
      ))}
    </div>
  );
}
