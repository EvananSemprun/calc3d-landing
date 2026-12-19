import Foto from '@/components/ui/Foto';
import { TAMANOS } from '@/lib/foto-url';
import { trabajosEnVivo } from '@/lib/tienda-vivo';
import { destinoDeTrabajo, trabajosParaMostrar, type Trabajo } from '@/lib/trabajos';
import { useEnVivo } from '@/lib/vivo';

/** Arranca vacía: los trabajos NO se hornean. Fuera del componente para que no cambie. */
const NINGUNO: Trabajo[] = [];

/**
 * «Trabajos que ya entregamos»: fotos de piezas reales, cargadas por el dueño en el panel.
 *
 * ⚠️ **Sin trabajos publicados no se dibuja NADA** —tampoco si la API falla—: la tienda no
 * muestra trabajos inventados ni una sección vacía (ver `lib/trabajos.ts`).
 *
 * ⚠️ **«Quiero uno así» tiene dos formas** (`destinoDeTrabajo`): un ENLACE a la ficha del
 * producto asignado o, sin producto, un BOTÓN `data-bl="cotizar"` que abre el modal de
 * pieza a medida con `data-bl-texto` ya escrito (lo lee `PiezaAMedida`).
 */
export default function TrabajosEnVivo() {
  const { datos } = useEnVivo<Trabajo[]>(NINGUNO, trabajosEnVivo);
  const trabajos = trabajosParaMostrar(datos);

  if (trabajos.length === 0) return null;

  return (
    <section className="section" aria-labelledby="trabajos-titulo">
      <div className="container">
        <h2 className="h2 mb-2" id="trabajos-titulo">
          Trabajos que ya entregamos
        </h2>
        <p className="lead mb-6">Piezas reales que salieron del taller. Si quieres una parecida, la hacemos.</p>
        <ul className="grid shop-grid entrada-grid list-none p-0 m-0">
          {trabajos.map((trabajo, i) => {
            const destino = destinoDeTrabajo(trabajo);
            const nombre = `Quiero uno así: ${trabajo.titulo}`;
            return (
              <li key={`${trabajo.imageUrl}-${i}`}>
                <article className="card cat-card trabajo-card">
                  {/* Decorativa: el título está debajo y repetirlo es ruido para el lector de pantalla. */}
                  <Foto className="cat-card-foto" src={trabajo.imageUrl} alt="" loading="lazy" sizes={TAMANOS.tarjeta} />
                  <div className="cat-card-cuerpo trabajo-cuerpo">
                    <h3 className="text-lg font-semibold">{trabajo.titulo}</h3>
                    {trabajo.paraQuien && <p className="dim text-sm">{trabajo.paraQuien}</p>}
                    {trabajo.frase && <blockquote className="trabajo-frase">«{trabajo.frase}»</blockquote>}
                    {destino.tipo === 'ficha' ? (
                      <a className="trabajo-accion" href={destino.href} aria-label={nombre}>
                        Quiero uno así →
                      </a>
                    ) : (
                      <button
                        type="button"
                        className="trabajo-accion"
                        data-bl="cotizar"
                        data-bl-texto={destino.texto}
                        aria-label={nombre}
                      >
                        Quiero uno así →
                      </button>
                    )}
                  </div>
                </article>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
