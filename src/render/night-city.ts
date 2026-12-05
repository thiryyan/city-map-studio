/* City Map Studio — Ville la nuit (#187, lot 16) : la carte prend une palette de nuit (terre, eau, parcs, bâtiments sombres) et ses rues
 * s'allument selon leur classe : grands axes en lumière de sodium vive, rues de quartier plus douces, chemins à peine éclairés, avec la lueur
 * des réverbères (les passes de la lueur, plus larges pour les grands axes). Les deux moteurs, les noms sur la carte, la légende, le débord et
 * le fond de la carte lisent la même palette (mapColors) : même rendu partout. L'affiche (papier, textes, cadre, repère) garde son thème.
 * Distinct de la variante nuit d'un thème (night.ts, masque « jour et nuit » de la Lumière sur l'affiche). */
import type {Colors} from '../content/config.js';
import type {PosterDoc} from '../core/doc/schema.js';
import {doc} from '../core/scene.js';

/** Palette de nuit (fixe, comme le cyanotype et le néon) : fonds bleu nuit, lumières de sodium ; texte des noms clair */
export const CITY_NIGHT = {land: '#161c2e', water: '#04070e', park: '#13211f', building: '#222a3e', rail: '#46506a',
  roadMajor: '#ffc061', roadMinor: '#d8933f', path: '#7a5a34', text: '#ecdfc8'} as const;
/** Couleurs de la carte selon la nuit (style.effects.night) ; sans elle, celles du thème */
export function cityNightColors(c: Colors): Colors { return {...c, ...CITY_NIGHT}; }
export const cityNightOn = (d: PosterDoc = doc) => !!d.style.effects?.night;
/** Couleurs de la carte d'une affiche (par défaut celle de la scène ; le moteur GPU passe son document) */
export const mapColors = (d: PosterDoc = doc): Colors => cityNightOn(d) ? cityNightColors(d.style.colors) : d.style.colors;
