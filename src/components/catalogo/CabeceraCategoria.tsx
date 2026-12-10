import BannerCategoriaEnVivo from '@/components/banners/BannerCategoriaEnVivo';
import { Badge } from '@/components/ui/badge';
import { buttonVariants } from '@/components/ui/button';
import { rutaDeCategoria, type Listado } from '@/lib/paginacion';

/**
 * La cabecera de una página de categoría: migas, banner, título, la salida a la madre y
 * las subcategorías. Hasta el 2026-12-10 la horneaba `ListadoCatalogo.astro`; desde que
 * las categorías se arman en el navegador vive acá, con el MISMO marcado y las mismas
 * clases (las reglas de `.shop-head` de `global.css` siguen aplicando).
 */
export default function CabeceraCategoria({
  listado,
  rutasDeCategoria,
}: {
  listado: Listado;
  rutasDeCategoria: Record<string, string>;
}) {
  const { cat, sub, nombre, nombreMadre, hijas } = listado;
  return (
    <>
      <nav className="crumbs" aria-label="Ruta">
        <a href="/tienda/">Tienda</a>
        <span>/</span>
        {sub ? (
          <>
            <a href={rutaDeCategoria(cat)}>{nombreMadre}</a>
            <span>/</span>
            <span className="dim">{nombre}</span>
          </>
        ) : (
          <span className="dim">{nombre}</span>
        )}
      </nav>
      <span className="kicker">Catálogo · Impresión 3D</span>
      <BannerCategoriaEnVivo inicial={null} slug={sub ?? cat} rutasDeCategoria={rutasDeCategoria} />
      <h1 className="h1 text-balance">{nombre}</h1>
      {/*
        La salida sube UN nivel: desde una subcategoría vuelve a su madre. En una raíz no
        hay botón: el chip «Todas» de la barra cumple esa función.
      */}
      {sub && (
        <div className="mt-5">
          <a href={rutaDeCategoria(cat)} className={buttonVariants({ variant: 'outline', size: 'lg' })}>
            ← {nombreMadre}
          </a>
        </div>
      )}
      {hijas.length > 0 && (
        <ul className="mt-6 flex flex-wrap gap-2.5" aria-label={`Subcategorías de ${nombre}`}>
          {hijas.map((h) => (
            <li key={h.slug}>
              <a href={rutaDeCategoria(cat, h.slug)}>
                <Badge className="border-border bg-card px-4 py-2 text-sm font-semibold text-foreground hover:border-primary hover:text-primary">
                  {h.nombre} · {h.n}
                </Badge>
              </a>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
