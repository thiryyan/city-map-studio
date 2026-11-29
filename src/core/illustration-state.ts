/* City Map Studio — État partagé de l'illustration : image importée, étape, pistes, zones de prise (extrait de features/illustration.ts, #119).
 * Un seul objet (IS) tient les variables qui étaient locales à la fermeture du module d'origine ; les couches de rendu, de stockage,
 * de fonctions et d'interface le lisent sans se connaître entre elles. */
import {type Ctx2D, createCanvas} from './canvas.js';
import {CANVAS_MAX_PX} from '../content/config.js';
import {PosterDoc} from './doc/schema.js';
import type {Rect} from './geo/geo.js';
import type {LayoutEnv} from './text-types.js';


/** Contexte 2D ; réglages de l'illustration (doc.illustration) ; sacs d'options */
export type Ctx = Ctx2D;
export type Illus = PosterDoc['illustration'];
export type {Align, TextOpts, Part, Txt, LayoutLine, LayoutRule, RawBlock, PlacedBlock, TextBlocks, ArcText, BlockSpec} from './text-types.js';
import type {Part} from './text-types.js';
/** Image importée : source ré-encodée, copie réduite (aperçu), dimensions, métadonnées, adresse locale (blob) */
export type Img = {full: HTMLCanvasElement; prev: HTMLCanvasElement; w: number; h: number; name: string; size: number; ref: string; url: string | null};
/** Piste du prompt : nom, poids, rang OpenMapTiles, distance au centre (km) */
/** Texte d'une ligne : simple, ou composé de morceaux [texte, options] ; ligne posée dans un bloc */
/** Morceaux présents (les lignes vides valent '' ou false) */
export const present=(a: unknown[])=>a.filter(Boolean) as Part[];
export type Piste = {name: string; w: number; rank?: number; d?: number};
export const MAX_PX=Math.min(36e6, CANVAS_MAX_PX*0.6);
/** Image importée, supposée présente (appelants : après ready()) */
export const IMG=()=>IS.img!;
/** Canevas de travail (page : élément canvas ; Worker : OffscreenCanvas, typé comme l'élément : mêmes méthodes utilisées) */
export const canvasOf=(w: number,h: number)=>createCanvas(Math.max(1,Math.round(w)),Math.max(1,Math.round(h))) as HTMLCanvasElement;
export const refOf=(s: {illustration?: {img?: {ref: string} | null}} | null | undefined)=>s?.illustration?.img?.ref||'';
// ---------- Pistes Wikipédia (#46) : option désactivée par défaut, accord préalable, coordonnées du lieu seulement ----------
export const WIKI_KEY='cms:wiki';

export const IS: {img: Img | null; step: 'compo' | 'prompt' | 'image'; found: string[]; grainTex: {land: boolean; c: HTMLCanvasElement} | null; dbWarned: boolean; persistAsked: boolean; loading: string; missing: boolean; tried: string; hitInfo: Record<string, HitInfo | null> | null; moreAuto: boolean; rafU: number; wikiOn: boolean; wikiBusy: boolean; layerPref: 'map' | 'illus'; badgeT: number} = {
  img: null,
  step: 'prompt',
  found: [],
  grainTex: null,
  dbWarned: false,
  persistAsked: false,
  loading: '',
  missing: false,
  tried: '',
  hitInfo: null,
  moreAuto: false,
  rafU: 0,
  wikiOn: (()=>{ try{ return localStorage.getItem(WIKI_KEY)==='1'; }catch(e){ return false; } })(),
  wikiBusy: false,
  layerPref: 'map',
  badgeT: 0};
/** Crochets du rendu vers l'interface (le rendu n'importe pas l'interface) : posés par src/ui/illustration-hits.ts */
export const hooks: {note: (ctx: Ctx, PW: number, PH: number, B: Record<string, HitSource | null>, avoid?: Rect | null) => void} = {note: () => {}};

/** Bloc de texte vu par les zones de prise : rectangle, zone, genre (étroit : « band »), forme figée, enveloppe, posé sur la carte */
export interface HitSource { rect: Rect; area: Rect; kind: string; fixed?: boolean; env?: LayoutEnv; onMap?: boolean }
/** Idem, en fractions de l'affiche */
export interface HitInfo { x: number; y: number; w: number; h: number; area: Rect; kind: string; fixed: boolean; env?: LayoutEnv; onMap: boolean }
