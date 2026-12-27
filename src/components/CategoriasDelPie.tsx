import { iconoDeCategoria } from '@/lib/icono-categoria';
import { raicesConProductos } from '@/lib/paginacion';
import { categoriasEnVivo, productosEnVivo } from '@/lib/tienda-vivo';
import { useEnVivo } from '@/lib/vivo';

/** Cuántas entran: con más, el pie crecería con cada categoría nueva. */
const TOPE = 6;

type Raiz = { slug: string; nombre: string };

/**
 * Los enlaces de categorías del pie, EN VIVO (desde el 2026-12-10).
 *
 * Arranca con los del build y al montar le pregunta a la API: una categoría que el dueño
 * llena en el panel aparece sin reconstruir el sitio. Cuáles salen lo decide
 * `raicesConProductos`, la MISMA regla del build: las raíces con productos publicados
 * (una vacía no sale, decisión del dueño). Si la API falla, quedan las del build.
 * Se ven las primeras 6; el resto queda detrás de «Ver todas las categorías (N)».
 */
export default function CategoriasDelPie({ inicial }: { inicial: Raiz[] }) {
  const { datos } = useEnVivo<Raiz[]>(inicial, async () => {
    const [categorias, productos] = await Promise.all([categoriasEnVivo(), productosEnVivo()]);
    return raicesConProductos(categorias, productos).map(({ slug, nombre }) => ({ slug, nombre }));
  });
  return (
    <>
      {datos.slice(0, TOPE).map((c) => {
        const Icono = iconoDeCategoria(c.slug);
        return (
          <a key={c.slug} href={`/tienda/${c.slug}/`} className="flex items-center gap-2">
            <Icono className="icono-red" size={18} aria-hidden="true" />
            {c.nombre}
          </a>
        );
      })}
      <a className="footer-todas" href="/tienda/">
        Ver todas las categorías{datos.length > TOPE && ` (${datos.length})`}
      </a>
    </>
  );
}
