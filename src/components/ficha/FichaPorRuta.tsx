import { useEffect, useState } from 'react';
import EsqueletoFicha from './EsqueletoFicha';
import FichaEnVivo from './FichaEnVivo';
import RelacionadosEnVivo from './RelacionadosEnVivo';
import BannerCategoriaEnVivo from '@/components/banners/BannerCategoriaEnVivo';
import { buttonVariants } from '@/components/ui/button';
import type { InfoApi } from '@/lib/api';
import type { Categoria } from '@/lib/catalogo';
import { rutaDeSlug } from '@/lib/paginacion';
import type { ProductoVitrina } from '@/lib/producto';
import { relacionadosDe } from '@/lib/relacionados';
import { categoriasEnVivo, completosEnVivo, infoEnVivo } from '@/lib/tienda-vivo';

type Estado =
  | { fase: 'cargando' }
  | { fase: 'error' }
  | { fase: 'listo'; info: InfoApi; categorias: Categoria[]; lista: ProductoVitrina[] };

/** El slug de `/producto/<slug>/`, como lo lee `FichaEnVivo`. */
function slugDeLaUrl(): string {
  return decodeURIComponent(location.pathname.replace(/^\/producto\//, '').replace(/\/+$/, ''));
}

/**
 * Toda ficha `/producto/<slug>/`, armada en el navegador.
 *
 * ⚠️ **Desde el 2026-12-10 las fichas NO las genera el build** (decisión del dueño: que un
 * producto nuevo se vea sin reconstruir el sitio, aunque se pierda su SEO y su vista
 * previa en WhatsApp). `public/_redirects` manda esas direcciones a `/cascaras/producto/`.
 *
 * Con el catálogo completo (el MISMO pedido que usan el listado y los relacionados) se
 * dibujan las migas y los relacionados al toque. Si el producto no está en la lista, la
 * ficha arranca vacía y `FichaEnVivo` le pregunta a la API: ella decide entre «no existe»
 * y mostrarlo.
 */
// Sin <main> propio: el de la página lo pone `Base.astro`.
export default function FichaPorRuta() {
  const [estado, setEstado] = useState<Estado>({ fase: 'cargando' });

  useEffect(() => {
    let vivo = true;
    Promise.all([completosEnVivo(), categoriasEnVivo(), infoEnVivo()])
      .then(([lista, categorias, info]) => {
        if (vivo) setEstado({ fase: 'listo', lista, categorias, info });
      })
      .catch(() => {
        if (vivo) setEstado({ fase: 'error' });
      });
    return () => {
      vivo = false;
    };
  }, []);

  if (estado.fase === 'cargando') {
    return (
      <div className="container">
        <EsqueletoFicha />
      </div>
    );
  }
  if (estado.fase === 'error') {
    return (
      <div className="container">
        <div className="pdp-aviso">
          <p className="lead">No pudimos cargar este producto.</p>
          <button type="button" className={buttonVariants({ size: 'lg' })} onClick={() => location.reload()}>
            Reintentar
          </button>
        </div>
      </div>
    );
  }

  const { lista, categorias, info } = estado;
  const slug = slugDeLaUrl();
  const p = lista.find((x) => x.id === slug) ?? null;
  if (!p) {
    return (
      <div className="container">
        <FichaEnVivo inicial={null} slug={slug} info={info} />
      </div>
    );
  }

  return (
    <>
      <div className="container">
        <nav className="crumbs" aria-label="Ruta">
          <a href="/tienda/">Tienda</a>
          <span>/</span>
          {p.catLabel && (
            <>
              <a href={rutaDeSlug(p.cat, categorias)}>{p.catLabel}</a>
              <span>/</span>
            </>
          )}
          <span className="dim">{p.name}</span>
        </nav>
      </div>
      <div className="container">
        <BannerCategoriaEnVivo inicial={null} slug={p.cat} />
        <FichaEnVivo inicial={p} slug={p.id} info={info} />
      </div>
      <RelacionadosEnVivo inicial={relacionadosDe(lista, p)} actual={{ id: p.id, cat: p.cat }} tasa={info.rate} />
    </>
  );
}
