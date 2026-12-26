import Foto from '@/components/ui/Foto';
import { TAMANOS } from '@/lib/foto-url';
import { fetchCategorias, fetchProductosCompletos } from '@/lib/api';
import { raicesConProductos, rutaDeCategoria } from '@/lib/paginacion';
import { buttonVariants } from '@/components/ui/button';
import { useEnVivo } from '@/lib/vivo';

/** Cuántas se ven en la portada; el resto, detrás del botón. */
const TOPE = 6;

interface Entrada {
  slug: string;
  nombre: string;
  n: number;
  /** Foto de portada, derivada del catálogo (ver `portadaDe` en `paginacion.ts`). */
  portada?: { url: string } | null;
}

/**
 * La lista de categorías de la PORTADA, EN VIVO sobre lo horneado. Sale de
 * `raicesConProductos`, la misma función del build (sin «Sin categoría»).
 *
 * ⚠️ Hasta el 2026-11-26 también pintaba el índice de /tienda/ (`modo="indice"`, con
 * «Sin categoría» y las subcategorías). Ese índice se reemplazó por el catálogo general y
 * el modo se borró; `modo` queda con un solo valor para no tocar la portada.
 *
 * ⚠️ Una categoría aparece cuando gana su primer producto y se va cuando pierde el
 * último, sin reconstruir. Si la API falla, se conserva lo horneado.
 */
export default function CategoriasEnVivo({
  inicial,
  titulo,
  verTodo = false,
}: {
  inicial: Entrada[];
  /** El único modo que queda (ver arriba). */
  modo: 'raices';
  titulo: string;
  verTodo?: boolean;
}) {
  const { datos } = useEnVivo<Entrada[]>(inicial, async () => {
    const [productos, categorias] = await Promise.all([fetchProductosCompletos(), fetchCategorias()]);
    return raicesConProductos(categorias, productos);
  });

  if (datos.length === 0) return null;
  const hayMas = datos.length > TOPE;

  return (
    <section className="section" aria-labelledby="categorias-titulo">
      <div className="container">
        {verTodo && !hayMas ? (
          <div className="eyebrow-row mb-6">
            <h2 className="h2" id="categorias-titulo">
              {titulo}
            </h2>
            <a href="/tienda/" className="text-sm font-semibold text-primary hover:underline">
              Ver todo el catálogo →
            </a>
          </div>
        ) : (
          <h2 className="h2 mb-6" id="categorias-titulo">
            {titulo}
          </h2>
        )}
        <ul className="grid cat-grid entrada-grid list-none p-0 m-0">
          {datos.slice(0, TOPE).map((c) => (
            <li key={c.slug}>
              <a className="card cat-card block hover:border-primary" href={rutaDeCategoria(c.slug)}>
                {/* La foto sale del catálogo, no de la categoría: `StoreCategory` no
                    tiene imagen en la base. Decorativa (`alt=""`): el nombre está
                    debajo y repetirlo sería ruido para quien usa lector de pantalla. */}
                {c.portada ? (
                  <Foto className="cat-card-foto" src={c.portada.url} alt="" loading="lazy" sizes={TAMANOS.categoria} />
                ) : (
                  <div className="cat-card-foto ph" data-label="sin foto" />
                )}
                <div className="cat-card-cuerpo">
                <h3 className="text-lg font-semibold">{c.nombre}</h3>
                <p className="mono dim mt-1 text-sm">
                  {c.n} producto{c.n === 1 ? '' : 's'}
                </p>
                </div>
              </a>
            </li>
          ))}
        </ul>
        {hayMas && (
          <a href="/tienda/" className={`${buttonVariants({ variant: 'outline', size: 'lg' })} cat-todas`}>
            Ver las {datos.length} categorías
          </a>
        )}
      </div>
    </section>
  );
}
