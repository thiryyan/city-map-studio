/* City Map Studio — État de session lu par l'interface en signals (#126) : moteur cartographique et état de la librairie MapLibre.
 * Les écrivains sont setEngineValue (src/core/doc/state.ts) et setMlLib (src/map/map-state.ts) ; `ui.engine` en garde la valeur pour le rendu. */
import {signal} from '@preact/signals-core';
import type {Engine} from './ui-state.js';
export const engineSignal = signal<Engine>('maplibre');
/** 'loading' | 'ok' | 'fail' */
export const mlLibSignal = signal<string>('loading');
/** Avertissement d'environnement (page intégrée, hors ligne) : [titre en gras, explication] ou null */
export const envWarning = signal<string[] | null>(null);
/** Avertissement du contrôle de vraisemblance d'un itinéraire importé (texte ; vide = aucun) */
export const routeWarning = signal('');
