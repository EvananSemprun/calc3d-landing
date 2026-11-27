// Las insignias de ATRIBUTO de una tarjeta del catálogo: «Personalizable» y «Precio al
// mayor» (2026-11-27). Van en el CUERPO de la tarjeta, no sobre la foto: son datos del
// producto, no anuncios (ver el comentario de `TarjetaProducto` sobre la foto).
//
// ⚠️ Es UN componente para las DOS tarjetas a propósito. `TarjetaProducto` (paginado
// estático) y `TarjetaIndice` (búsqueda, orden o filtro) se ven iguales y son dos
// componentes, y este repo ya dejó pasar dos veces lo que se agregó en una sola («Nuevo»,
// la moneda). Lo exige `insignias.spec.tsx`, que prueba las dos.
import { Badge } from '@/components/ui/badge';
import { tienePrecioAlMayor, type TramoPrecio } from '@/lib/precio';
import { INSIGNIA_SUAVE } from './insignias';

export interface ConAtributos {
  custom: boolean;
  priceTiers?: readonly TramoPrecio[] | null;
}

/** true si la tarjeta tiene alguna insignia de atributo que dibujar. */
export function hayAtributos(p: ConAtributos): boolean {
  return p.custom || tienePrecioAlMayor(p);
}

export default function InsigniasAtributo({ producto: p }: { producto: ConAtributos }) {
  return (
    <>
      {p.custom && <Badge className={INSIGNIA_SUAVE}>Personalizable</Badge>}
      {tienePrecioAlMayor(p) && <Badge className={INSIGNIA_SUAVE}>Precio al mayor</Badge>}
    </>
  );
}
