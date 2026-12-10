import { raicesConProductos } from '@/lib/paginacion';
import { categoriasEnVivo, productosEnVivo } from '@/lib/tienda-vivo';
import { useEnVivo } from '@/lib/vivo';

type Raiz = { slug: string; nombre: string };

/**
 * Los enlaces de categorías del pie, EN VIVO (desde el 2026-12-10).
 *
 * Arranca con los del build y al montar le pregunta a la API: una categoría que el dueño
 * llena en el panel aparece sin reconstruir el sitio. Cuáles salen lo decide
 * `raicesConProductos`, la MISMA regla del build: las raíces con productos publicados
 * (una vacía no sale, decisión del dueño). Si la API falla, quedan las del build.
 */
export default function CategoriasDelPie({ inicial }: { inicial: Raiz[] }) {
  const { datos } = useEnVivo<Raiz[]>(inicial, async () => {
    const [categorias, productos] = await Promise.all([categoriasEnVivo(), productosEnVivo()]);
    return raicesConProductos(categorias, productos).map(({ slug, nombre }) => ({ slug, nombre }));
  });
  return (
    <>
      {datos.map((c) => (
        <a key={c.slug} href={`/tienda/${c.slug}/`}>
          {c.nombre}
        </a>
      ))}
    </>
  );
}
