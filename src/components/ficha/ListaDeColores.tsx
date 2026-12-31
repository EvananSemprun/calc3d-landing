// Un campo con muchos colores: una lista con la bolita y el nombre de cada uno, para que la
// ficha mida lo mismo con 5 que con 30. Al final, «Otro color» para el que no está.
import { Select, SelectContent, SelectItem, SelectSeparator, SelectTrigger, SelectValue } from '@/components/ui/select';
import { OTRO_COLOR } from '@/lib/campos';
import type { PropsDeColor } from './SelectorDeColor';

/** Radix no admite una opción de valor vacío: esta es la de volver a dejarlo sin elegir. */
const SIN_ELEGIR = '__sin_elegir__';

// Utilidades y no una clase de global.css: `@layer components` pierde contra las de shadcn.
const DISPARADOR =
  'w-full rounded-(--radius-md) border-(--card-line-strong) bg-ink-900 text-base shadow-none ' +
  'data-[size=default]:h-11 dark:bg-ink-900 dark:hover:bg-ink-900 aria-invalid:border-[#ff9b9b]';
const LISTA = 'z-[200] max-h-[min(372px,var(--radix-select-content-available-height))] rounded-xl border-border bg-ink-700';
const ITEM = 'min-h-11 rounded-lg text-[15px] focus:bg-ink-600 data-[state=checked]:font-semibold data-[state=checked]:text-primary';

function Bolita({ tono }: { tono?: string }) {
  return (
    <i
      aria-hidden="true"
      className={`size-4 shrink-0 rounded-full border ${tono ? 'border-white/40' : 'border-dashed border-white/50'}`}
      style={tono ? { background: tono } : undefined}
    />
  );
}

export default function ListaDeColores({ campo: c, id, valor, error, onCambiar }: PropsDeColor) {
  const esOtro = valor === OTRO_COLOR;
  const descripcion = [error && `${id}-error`, esOtro && `${id}-otro`].filter(Boolean).join(' ');
  return (
    <>
      <Select value={valor} onValueChange={(v) => onCambiar(v === SIN_ELEGIR ? '' : v)}>
        <SelectTrigger
          id={id}
          className={DISPARADOR}
          aria-labelledby={`${id}-nombre`}
          aria-required={c.required || undefined}
          aria-invalid={error ? true : undefined}
          aria-describedby={descripcion || undefined}
        >
          <SelectValue placeholder={c.hint || 'Elige un color'} />
        </SelectTrigger>
        <SelectContent position="popper" align="start" className={LISTA}>
          {!c.required && (
            <SelectItem value={SIN_ELEGIR} className={ITEM}>
              Sin elegir
            </SelectItem>
          )}
          {c.options.map((o) => (
            <SelectItem key={o} value={o} className={ITEM}>
              <Bolita tono={c.swatches?.[o]} />
              {o}
            </SelectItem>
          ))}
          <SelectSeparator />
          <SelectItem value={OTRO_COLOR} className={ITEM}>
            <Bolita />
            {OTRO_COLOR}
          </SelectItem>
        </SelectContent>
      </Select>
      {esOtro && (
        <p id={`${id}-otro`} className="dim pdp-campo-tope" role="status">
          Dinos por WhatsApp qué color buscas y te confirmamos si lo tenemos.
        </p>
      )}
    </>
  );
}
