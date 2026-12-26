# Mejoras de la tienda — plan de implementación

**Objetivo:** aplicar las siete etapas del documento «Banano Lab - Mejoras de la tienda» (26/12/2026).

**Enfoque:** cambios sobre los componentes que ya existen, sin librerías nuevas. Solo la etapa 3 sale
de este repo (`calc3d-api` y `calc3d-web`). Un commit local por etapa y por repo; el push lo confirma el dueño.

**Tecnología:** Astro + React + Tailwind 4 · NestJS + Prisma · Zod.

## Reglas para todas las etapas

- No cambian precios, productos, enlaces de WhatsApp, rutas ni la lógica del pedido.
- Textos nuevos con «fabricación 3D». Los existentes no se reescriben, salvo los pedidos. Títulos y
  descripciones para buscadores, intactos.
- Se prueba a 360, 390, 768, 1024 y 1440 px, sin desplazamiento horizontal, con una API simulada
  (3, 10 y 100 categorías). No se envía ningún pedido.

## Decisiones aprobadas

| Tema | Elegido | Descartado y por qué |
|---|---|---|
| Tono de un color | `swatches: Record<opción, #RRGGBB>` dentro del campo `LIST` (la columna es JSONB: sin migración) | Un tipo `COLOR` nuevo: la tienda publicada lo leería como texto de 0 letras y no dejaría agregar |
| Tono de los filamentos | La tabla fija del panel pasa a `shared` y completa el tono por nombre | Una columna nueva en `Material`: migración para un dato que hoy se deriva del nombre |
| Productos de la portada | La colección del panel con enlace `portada`; sin ella, uno por categoría | Un ajuste nuevo en la API: misma función con más piezas |
| Nieve de diciembre | Se elimina | Dejarla: cruza el texto |
| Lupa | El `Buscador` del inicio | El del catálogo: solo busca por nombre |

## Lo que más puede fallar

1. Un campo de color con algún tono faltante: esa opción se ve con su nombre y se puede elegir.
2. Un carrito viejo con «Color del infinito: Rojo» sigue válido y dice lo mismo.
3. «Falta elegir» en un campo de color lleva el foco a ESE campo, aunque antes haya grupos de botones.
4. La colección `portada` no existe, está vencida o la API falla: la portada no queda con huecos.
5. Navegar sin recargar (router de Astro) con el carrito o la lupa abiertos no deja la página bloqueada.

## Etapas

### 1. Carrito
`global.css`, `carrito/Carrito.tsx`, `carrito/PiezaAMedida.tsx`, nuevo `lib/bloquear-fondo.ts`.
- [ ] Test: ninguna regla deja `.cart-overlay`/`.cart-drawer` por debajo de `.nav`.
- [ ] Test: abrir bloquea el fondo y enfoca la X; X, velo y Escape cierran, desbloquean y devuelven el foco.
- [ ] `usarFondoBloqueado(activo)`, compartido con el modal de cotizar.

### 2. Pie
`Footer.astro`, `CategoriasDelPie.tsx`, `pages/index.astro` (ancla `#preguntas-frecuentes`), `global.css`.
- [ ] Test: con 3 y 6 categorías salen todas sin conteo; con 10 y 100 salen 6 y «Ver todas las categorías (N)» a `/tienda/`.
- [ ] Columna «Ayuda», año al día en el navegador, correo en una línea, hueco para WhatsApp en el teléfono.

### 3. Colores
API `packages/shared` (`schemas/store.ts`, `calc/tonos.ts`), panel (`CamposEditor`, `campos-en-edicion`, `Muestra`), tienda (`lib/campos.ts`, `ficha/CamposDePersonalizacion.tsx`, nuevo `ficha/SelectorDeColor.tsx`).
- [ ] Tests del contrato: acepta `swatches`, los campos viejos quedan igual, rechaza un tono mal escrito.
- [ ] Panel: tipo «Color», una fila por color, tono sugerido por nombre.
- [ ] Tienda: hasta 8, botones de punto y nombre; más de 8, círculos. Radios nativos (teclado y lector).
- [ ] Test: el carrito y WhatsApp dicen lo mismo que con la lista.

### 4. Inicio
`HeroEnVivo.tsx`, `CategoriasEnVivo.tsx`, `DestacadosEnVivo.tsx`, `lib/portada.ts`, `pages/index.astro`, `global.css`; se borran `Nieve.tsx` y `lib/temporada.ts`.
- [ ] Tests de `variadosDe`: sin la categoría de temporada y 2 por categoría como máximo.
- [ ] Tests de `productosDePortada`: los de la colección; sin ella, uno por categoría.
- [ ] 6 categorías y «Ver las N categorías»; fondos `#000814` / `#001D3D`; 96 px y 56 px entre secciones.

### 5. Lupa
`Header.astro`, `catalogo/Buscador.tsx`, nuevo `catalogo/LupaDelMenu.tsx`.
- [ ] Tests: abre con el foco en el campo; X, fuera y Escape cierran; sin resultados ofrece WhatsApp.

### 6. Teléfono
`global.css`, `Catalogo.tsx`, `Header.astro`, `FranjaEnVivo.tsx`, `Ficha.tsx`, nuevo `ficha/BarraDeCompra.tsx`.
- [ ] Tests: la barra aparece solo con el botón original fuera de la vista y agrega por el mismo camino.

### 7. Detalles
Foto fija, «Ver producto», «c/u» solo si aporta, relacionados completos, aviso de nombres al intentar,
catálogo sin pantallas vacías, dos textos y un solo `<main>`. Cada uno con su test.

### Cierre
- [ ] `pnpm test`, `pnpm check`, `pnpm build` y `pnpm test:dist`; las pruebas de API y panel.
- [ ] Comparar el mensaje de WhatsApp de antes y después con cuatro tipos de producto.
