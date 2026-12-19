// Vista previa al compartir: reescribe el <head> de la página fija con el dato real.
// Toda la lógica está en src/lib/vista-previa.ts (con tests) y src/lib/borde.ts.
// Qué direcciones llegan acá lo decide public/_routes.json (ver src/routes.spec.ts).
import { alPedir } from '../../src/lib/borde';

export const onRequest = alPedir;
