import {
  Gamepad2, GraduationCap, Heart, House, KeyRound, Palette, PawPrint, Shield, Smile, Store, Swords, Tag, TreePine, Trophy,
  type LucideIcon,
} from 'lucide-react';

/**
 * El dibujo de cada categoría en el pie, por una palabra de su enlace.
 *
 * ⚠️ Las categorías las crea el dueño en el panel y ahí no se elige un ícono: una que no
 * esté en esta lista lleva la etiqueta genérica, nunca un hueco. Son dibujos genéricos a
 * propósito: nada de logos de marcas ajenas.
 */
const POR_PALABRA: [RegExp, LucideIcon][] = [
  [/navidad/, TreePine],
  [/colegio|escolar/, GraduationCap],
  [/zelda/, Swords],
  [/gta|juegos/, Gamepad2],
  [/deport|futbol/, Trophy],
  [/marvel|heroe/, Shield],
  [/llavero/, KeyRound],
  [/hogar|casa/, House],
  [/sanrio|mascota/, PawPrint],
  [/escultura|arte/, Palette],
  [/juguete/, Smile],
  [/negocio|exhibidor/, Store],
  [/valentin|amor/, Heart],
];

export const iconoDeCategoria = (slug: string): LucideIcon =>
  POR_PALABRA.find(([palabra]) => palabra.test(slug))?.[1] ?? Tag;
