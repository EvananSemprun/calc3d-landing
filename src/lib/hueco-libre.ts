// Dónde cabe el botón flotante de WhatsApp sin tapar textos ni botones (2026-12-26).

/** Cuánto puede subir desde su sitio, de a poco. Más arriba ya no se ve como «el de abajo». */
const SUBIDAS = Array.from({ length: 16 }, (_, i) => i * 16);

/** La primera subida que no tapa nada, o `null` si no hay ninguna. */
export function primeraLibre(tapa: (subida: number) => boolean): number | null {
  return SUBIDAS.find((s) => !tapa(s)) ?? null;
}

const seCruzan = (a: DOMRect, b: DOMRect) =>
  a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;

/** ¿Hay un renglón de texto o un control bajo esa zona? Una foto SÍ se puede tapar. */
export function tapaAlgo(zona: DOMRect, boton: Element): boolean {
  // Cada 13 px: con más, un renglón chico cae entre dos puntos y no se ve. En vertical se
  // busca un poco más afuera: con el interlineado justo de un título, la letra sale de su caja.
  const borde = 8;
  const vistos = new Set<Element>();
  for (let i = 0; i <= 4; i++)
    for (let j = 0; j <= 6; j++) {
      const x = zona.left + (zona.width * i) / 4;
      const y = zona.top - borde + ((zona.height + 2 * borde) * j) / 6;
      for (const e of document.elementsFromPoint(x, y)) if (!boton.contains(e)) vistos.add(e);
    }
  for (const e of vistos) {
    if (e.matches('button, input, select, textarea, summary, .chip, [data-slot="button"]')) {
      if (seCruzan(e.getBoundingClientRect(), zona)) return true;
    }
    for (const nodo of e.childNodes) {
      if (nodo.nodeType !== Node.TEXT_NODE || !nodo.textContent?.trim()) continue;
      const rango = document.createRange();
      rango.selectNodeContents(nodo);
      if ([...rango.getClientRects()].some((r) => seCruzan(r, zona))) return true;
    }
  }
  return false;
}
