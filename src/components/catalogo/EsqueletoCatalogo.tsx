/**
 * La silueta de una página de categoría mientras la API contesta (desde el 2026-12-10 no
 * hay nada horneado que mostrar). Reusa `.shop-head`, `.shop-grid` y las barras del
 * esqueleto de la ficha: no hay un segundo juego de medidas. Quieto, como aquel (ver
 * `EsqueletoFicha.tsx`).
 */
export default function EsqueletoCatalogo() {
  return (
    <div className="esqueleto" role="status">
      <span className="sr-only">Cargando el catálogo…</span>
      <section className="shop-head">
        <div className="container">
          <div className="esqueleto-barra esq-titulo" />
        </div>
      </section>
      <section className="section pt-0">
        <div className="container">
          <div className="shop-grid">
            {Array.from({ length: 6 }, (_, i) => (
              <div key={i} className="esqueleto-barra aspect-square" />
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
