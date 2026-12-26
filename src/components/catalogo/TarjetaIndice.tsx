// Tarjeta para los resultados de una búsqueda, otro orden o un filtro: sale del índice del
// listado (el general o el de una categoría: nombre, precio, foto y lo que el carrito
// necesita), que es lo que viaja entero a la isla. Sin descripción ni etiqueta de
// categoría, pero CON "Agregar" y con las insignias de atributo («Personalizable»,
// «Precio al mayor»), iguales a las de `TarjetaProducto` (2026-11-27).
// Comparte clases con <TarjetaProducto>, la completa del paginado estático.
import type { TasaApi } from '@/lib/api';
import { Badge } from '@/components/ui/badge';
import Cruce, { useCruce } from '@/components/ui/Cruce';
import Foto from '@/components/ui/Foto';
import { TAMANOS } from '@/lib/foto-url';
import { equivalenteEnMoneda } from '@/lib/precio';
import { rutaFicha } from '@/lib/producto';
import type { EntradaIndice } from '@/lib/paginacion';
import AccionesProducto from './AccionesProducto';
import InsigniasAtributo, { hayAtributos } from './InsigniasAtributo';
import { INSIGNIA_DESTACADA, INSIGNIA_NUEVO } from './insignias';

export default function TarjetaIndice({ entrada: e, tasa }: { entrada: EntradaIndice; tasa: TasaApi | null }) {
  const ficha = rutaFicha(e.id);
  const equivalente = equivalenteEnMoneda(e.price, tasa);
  const enOferta = !!e.compareAt && e.compareAt > e.price;
  // Los MISMOS cruces que `TarjetaProducto`: las dos tarjetas se ven iguales y son dos
  // componentes distintos, así que lo que cruza en una tiene que cruzar en la otra (lo
  // exige `ui/Cruce.spec.tsx`, que las prueba en paralelo).
  const cruceEquivalente = useCruce(equivalente);
  const cruceTachado = useCruce(e.compareAt);
  const cruceInsignia = useCruce(e.badge);
  return (
    <article className="card product">
      <a className="product-media" href={ficha} aria-label={`Ver ${e.name}`}>
        {e.image ? (
          <Foto
            className="product-photo"
            src={e.image.url}
            alt={e.image.alt || e.name}
            loading="lazy"
            sizes={TAMANOS.tarjeta}
            {...(e.image.width && e.image.height ? { width: e.image.width, height: e.image.height } : {})}
          />
        ) : (
          <div className="ph" data-label="sin foto" />
        )}
        {(e.badge || e.nuevo) && (
          <div className="product-badges">
            {e.badge && (
              <Badge className={INSIGNIA_DESTACADA} {...cruceInsignia}>
                {e.badge}
              </Badge>
            )}
            {e.nuevo && <Badge className={INSIGNIA_NUEVO}>Nuevo</Badge>}
          </div>
        )}
      </a>
      <div className="product-body">
        <div className="product-top">
          <h3>
            <a href={ficha}>{e.name}</a>
          </h3>
        </div>
        {hayAtributos(e) && (
          <div className="product-meta">
            <InsigniasAtributo producto={e} />
          </div>
        )}
        <div className="product-foot">
          <span className="price">
            {e.desde && <small className="price-desde">desde </small>}
            {/* Nodo de texto suelto, igual que en `TarjetaProducto`: acá sí hace falta
                envolverlo para poder fundirlo. */}
            <Cruce valor={e.price}>${e.price.toFixed(2)}</Cruce>
            <small> BCV</small>
            {equivalente && (
              <span className="price-alt" {...cruceEquivalente}>
                ≈ {equivalente} {tasa?.currencyCode}
              </span>
            )}
            {enOferta && e.compareAt != null && (
              <s className="dim mono ml-1.5 text-[13px]" {...cruceTachado}>
                ${e.compareAt.toFixed(2)}
              </s>
            )}
          </span>
          <AccionesProducto id={e.id} nombre={e.name} conOpciones={e.conOpciones} />
        </div>
      </div>
    </article>
  );
}
