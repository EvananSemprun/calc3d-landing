import { useEffect, useState } from 'react';
import CabeceraCategoria from './CabeceraCategoria';
import Catalogo from './Catalogo';
import EsqueletoCatalogo from './EsqueletoCatalogo';
import { buttonVariants } from '@/components/ui/button';
import type { InfoApi } from '@/lib/api';
import { vistaDeListado } from '@/lib/catalogo';
import { raicesConProductos, rutasDeListados, RUTA_GENERAL } from '@/lib/paginacion';
import { resolverCategoria, slugsDeRuta, type Resolucion } from '@/lib/resolver-categoria';
import { categoriasEnVivo, completosEnVivo, infoEnVivo } from '@/lib/tienda-vivo';

type Estado =
  | { fase: 'cargando' }
  | { fase: 'error' }
  | { fase: 'listo'; resolucion: Resolucion; info: InfoApi; raices: { slug: string; nombre: string }[] };

/**
 * Toda página `/tienda/<cat>/` y `/tienda/<cat>/<sub>/`, armada en el navegador.
 *
 * ⚠️ **Desde el 2026-12-10 estas páginas NO las genera el build** (decisión del dueño:
 * que lo que carga en el panel se vea sin reconstruir el sitio, a costa del SEO de las
 * categorías). `public/_redirects` manda todas esas direcciones a `/cascaras/categoria/`
 * y esta isla lee la dirección real de la barra (`location.pathname`, que un rewrite 200
 * conserva) para decidir qué dibujar.
 *
 * ⚠️ **Nunca un esqueleto eterno**: si la API falla se dice, con «Reintentar».
 */
export default function CatalogoPorRuta() {
  const [estado, setEstado] = useState<Estado>({ fase: 'cargando' });

  useEffect(() => {
    let vivo = true;
    const ruta = slugsDeRuta(location.pathname);
    Promise.all([completosEnVivo(), categoriasEnVivo(), infoEnVivo()])
      .then(([productos, categorias, info]) => {
        if (!vivo) return;
        const resolucion: Resolucion = ruta ? resolverCategoria(ruta, categorias, productos) : { tipo: 'no-existe' };
        const raices = raicesConProductos(categorias, productos).map(({ slug, nombre }) => ({ slug, nombre }));
        setEstado({ fase: 'listo', resolucion, info, raices });
      })
      .catch(() => {
        if (vivo) setEstado({ fase: 'error' });
      });
    return () => {
      vivo = false;
    };
  }, []);

  // La pestaña: la marca sola (lo que trae la página fija) hasta saber qué categoría es.
  useEffect(() => {
    if (estado.fase !== 'listo') return;
    const { resolucion, info } = estado;
    const nombre =
      resolucion.tipo === 'listado'
        ? `${resolucion.listado.nombre}${resolucion.listado.nombreMadre ? ` · ${resolucion.listado.nombreMadre}` : ''}`
        : resolucion.tipo === 'vacia'
          ? resolucion.nombre
          : null;
    if (nombre) document.title = `${nombre} — ${info.businessName}`;
  }, [estado]);

  if (estado.fase === 'cargando') return <EsqueletoCatalogo />;
  if (estado.fase === 'error') {
    return (
      <Aviso texto="No pudimos cargar el catálogo.">
        <button type="button" className={buttonVariants({ size: 'lg' })} onClick={() => location.reload()}>
          Reintentar
        </button>
      </Aviso>
    );
  }

  const { resolucion, info, raices } = estado;
  if (resolucion.tipo === 'no-existe') {
    return (
      <Aviso texto="Esta categoría no existe o ya no está publicada.">
        <VerCatalogo />
      </Aviso>
    );
  }
  if (resolucion.tipo === 'vacia') {
    return (
      <Aviso titulo={resolucion.nombre} texto="Por ahora no hay productos en esta categoría.">
        <VerCatalogo />
      </Aviso>
    );
  }

  const { listado, listados } = resolucion;
  const vista = vistaDeListado(listado.productos);
  return (
    <>
      <section className="shop-head">
        <div className="container">
          <CabeceraCategoria listado={listado} rutasDeCategoria={rutasDeListados(listados)} />
        </div>
      </section>
      <section className="section pt-0">
        <Catalogo
          productos={vista.productos}
          indice={vista.indice}
          raices={raices}
          info={info}
          cat={listado.cat}
          sub={listado.sub}
        />
      </section>
    </>
  );
}

function Aviso({ titulo, texto, children }: { titulo?: string; texto: string; children: React.ReactNode }) {
  return (
    <section className="shop-head">
      <div className="container">
        {titulo && <h1 className="h1 text-balance">{titulo}</h1>}
        <p className="lead">{texto}</p>
        <div className="mt-6">{children}</div>
      </div>
    </section>
  );
}

function VerCatalogo() {
  return (
    <a href={RUTA_GENERAL} className={buttonVariants({ size: 'lg' })}>
      Ver el catálogo
    </a>
  );
}
