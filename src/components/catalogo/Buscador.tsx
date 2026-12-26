// Buscador de la tienda. Capa fina sobre `lib/indice-busqueda` (donde está la lógica y
// los tests): arma el índice la primera vez que se enfoca el campo y filtra en el
// navegador. Si el JS falla, el campo simplemente no hace nada y el resto del sitio anda.
//
// ⚠️ Desde el 2026-12-10 el índice sale de la API (el MISMO pedido compartido que usan las
// demás islas), no de un `/indice-busqueda.json` del build: un producto recién cargado en
// el panel se encuentra sin reconstruir el sitio.
import { useEffect, useId, useRef, useState } from 'react';
import { navigate } from 'astro:transitions/client';
import { Input } from '@/components/ui/input';
import { buscar, indiceDeBusqueda, type EntradaBusqueda } from '@/lib/indice-busqueda';
import type { InfoApi } from '@/lib/api';
import { rutaFicha } from '@/lib/producto';
import { mensajeConsulta } from '@/lib/pedido';
import { telefonoInternacional, urlWhatsapp } from '@/lib/telefono';
import { infoEnVivo, productosEnVivo } from '@/lib/tienda-vivo';

/** El desplegable, con resultados o con un aviso. */
const CAJA = 'absolute inset-x-0 top-full z-30 mt-2 rounded-md border border-border bg-popover shadow-lg';

type Estado = 'sin-pedir' | 'cargando' | 'listo' | 'error';

/** Sin resultados: la pieza se puede fabricar igual, así que el camino es pedirla. */
function enlaceParaPedir(info: InfoApi | null, consulta: string): string | null {
  if (!info || !telefonoInternacional(info.whatsappPhone)) return null;
  const pedido = `busqué «${consulta}» en la tienda y no lo encontré. ¿Me lo pueden hacer?`;
  return urlWhatsapp(info.whatsappPhone, mensajeConsulta(info, pedido, {}));
}

interface Props {
  className?: string;
  /** Al elegir un resultado, antes de ir a su ficha. La lupa cierra su panel. */
  alElegir?: () => void;
}

export default function Buscador({ className = '', alElegir }: Props) {
  const [info, setInfo] = useState<InfoApi | null>(null);
  const [consulta, setConsulta] = useState('');
  const [indice, setIndice] = useState<EntradaBusqueda[]>([]);
  const [estado, setEstado] = useState<Estado>('sin-pedir');
  const [activo, setActivo] = useState(-1);
  const [abierto, setAbierto] = useState(false);
  const raiz = useRef<HTMLDivElement>(null);
  const idLista = useId();

  const pedirIndice = () => {
    if (estado !== 'sin-pedir' && estado !== 'error') return;
    setEstado('cargando');
    // Sin los datos del negocio la búsqueda sirve igual: solo falta el enlace.
    infoEnVivo().then(setInfo).catch(() => setInfo(null));
    productosEnVivo()
      .then((productos) => {
        setIndice(indiceDeBusqueda(productos));
        setEstado('listo');
      })
      .catch(() => setEstado('error'));
  };

  // Cierra al hacer clic afuera.
  useEffect(() => {
    const fuera = (e: MouseEvent) => {
      if (raiz.current && !raiz.current.contains(e.target as Node)) setAbierto(false);
    };
    document.addEventListener('mousedown', fuera);
    return () => document.removeEventListener('mousedown', fuera);
  }, []);

  const hayConsulta = consulta.trim().length > 0;
  const pedir = enlaceParaPedir(info, consulta.trim());
  const resultados = estado === 'listo' ? buscar(indice, consulta) : [];

  const mostrarLista = abierto && resultados.length > 0;

  // `navigate` del router, no `window.location.href`: era la única navegación interna
  // que seguía recargando la página entera. Sin router montado hace la carga completa
  // igual, así que no depende de él.
  const irAFicha = (id: string) => {
    alElegir?.();
    void navigate(rutaFicha(id));
  };

  const alTeclear = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      setAbierto(false);
    } else if (e.key === 'ArrowDown' && resultados.length) {
      e.preventDefault();
      setAbierto(true);
      setActivo((a) => (a + 1) % resultados.length);
    } else if (e.key === 'ArrowUp' && resultados.length) {
      e.preventDefault();
      setActivo((a) => (a <= 0 ? resultados.length - 1 : a - 1));
    } else if (e.key === 'Enter' && resultados.length) {
      e.preventDefault();
      irAFicha(resultados[Math.max(activo, 0)].id);
    }
  };

  return (
    <div ref={raiz} className={`relative mx-auto w-full max-w-2xl ${className}`} role="search">
      <Input
        type="search"
        value={consulta}
        placeholder="¿Qué buscas? Ej.: soporte de celular, llavero…"
        aria-label="Buscar productos"
        role="combobox"
        aria-expanded={mostrarLista}
        aria-controls={mostrarLista ? idLista : undefined}
        aria-autocomplete="list"
        aria-activedescendant={mostrarLista && activo >= 0 ? `${idLista}-${activo}` : undefined}
        autoComplete="off"
        className="h-12 bg-card px-4 text-base"
        onFocus={() => {
          pedirIndice();
          setAbierto(true);
        }}
        onChange={(e) => {
          setConsulta(e.target.value);
          setActivo(-1);
          setAbierto(true);
        }}
        onKeyDown={alTeclear}
      />
      {/* Los avisos van FUERA del listbox: adentro no se anuncian y su enlace no cuenta. */}
      <div role="status">
        {abierto && hayConsulta && !mostrarLista && (
          <div className={`${CAJA} px-4 py-3 text-left text-sm text-muted-foreground`}>
            {estado === 'error' && (
              <>
                No pudimos cargar la búsqueda. Prueba desde el <a className="underline" href="/tienda/">catálogo</a>.
              </>
            )}
            {estado === 'cargando' && 'Buscando…'}
            {estado === 'listo' && (
              <>
                No encontramos «{consulta.trim()}».{' '}
                {pedir ? (
                  <a className="font-semibold text-primary underline" href={pedir} target="_blank" rel="noopener">
                    Pide la pieza por WhatsApp
                  </a>
                ) : (
                  <a className="underline" href="/tienda/">Mira el catálogo</a>
                )}
              </>
            )}
          </div>
        )}
      </div>
      {mostrarLista && (
        <ul
          id={idLista}
          role="listbox"
          aria-label="Resultados de la búsqueda"
          className={`${CAJA} max-h-[min(24rem,55dvh)] overflow-y-auto p-1 text-left text-popover-foreground`}
        >
          {resultados.map((r, i) => (
            // La navegación va en el propio <li role="option">: un <a> adentro sería un
            // interactivo anidado en una opción. El ratón y el teclado (Enter) llegan al mismo lugar.
            <li
              key={r.id}
              id={`${idLista}-${i}`}
              role="option"
              aria-selected={i === activo}
              onClick={() => irAFicha(r.id)}
              onMouseEnter={() => setActivo(i)}
              className={`flex cursor-pointer flex-col rounded-sm px-3 py-2 hover:bg-accent ${i === activo ? 'bg-accent' : ''}`}
            >
              <span className="text-sm font-semibold">{r.name}</span>
              {r.catLabel && <span className="text-xs text-muted-foreground">{r.catLabel}</span>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
