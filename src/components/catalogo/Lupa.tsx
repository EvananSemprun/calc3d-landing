// La lupa del encabezado: el MISMO `Buscador` de la portada, en un panel arriba de todo.
import { Search, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { usePanelAbierto } from '@/lib/panel-abierto';
import Buscador from './Buscador';

export default function Lupa() {
  const [abierta, setAbierta] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  const cerrar = () => setAbierta(false);
  // El campo va antes que la X en el panel: es lo primero que recibe el foco.
  usePanelAbierto(abierta, panel);

  useEffect(() => {
    if (!abierta) return;
    const alTeclear = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setAbierta(false);
    };
    document.addEventListener('keydown', alTeclear);
    return () => document.removeEventListener('keydown', alTeclear);
  }, [abierta]);

  return (
    <>
      <button
        type="button"
        className="cart-btn"
        aria-label="Buscar productos"
        aria-haspopup="dialog"
        aria-expanded={abierta}
        onClick={() => setAbierta(true)}
      >
        <Search size={20} aria-hidden="true" />
      </button>
      {abierta &&
        createPortal(
          <>
            <div className="lupa-velo" onClick={cerrar} />
            <div ref={panel} className="lupa-panel" role="dialog" aria-modal="true" aria-label="Buscar en la tienda">
              <div className="container lupa-fila">
                <Buscador className="lupa-campo" alElegir={cerrar} />
                <button type="button" className="cart-btn" aria-label="Cerrar la búsqueda" onClick={cerrar}>
                  <X size={20} aria-hidden="true" />
                </button>
              </div>
            </div>
          </>,
          document.body,
        )}
    </>
  );
}
