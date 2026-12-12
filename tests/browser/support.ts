// Aides communes des tests de rendu en navigateur : polices réelles, ville de test, taille de composition, documents de référence.
import fontsCss from '../../lib/fonts/fonts.css?raw';
import {FORMATS} from '../../src/content/config.js';
import {parseDoc} from '../../src/core/doc/poster-doc.js';
import type {PosterDoc} from '../../src/core/doc/schema.js';
import {loadFonts, registerFontFaces} from '../../src/render/fonts.js';
import {composeInto} from '../../src/render/compose.js';
import {boostCanvas, type PrintBoost} from '../../src/render/print-boost.js';
import '../../src/render/poster-wave.js';   // onde sonore (#167) : idem
import '../../src/render/poster-qr.js';   // code QR (#141) : chargé à la demande dans l'application, ici présent d'emblée
import {parseOsm} from '../../src/map/engines.js';
import osmJson from '../fixtures/osm.json';

export const W = 620, H = 877;   // taille de composition par défaut (A4 portrait)
/** Taille de composition d'un document : petit côté `short`, proportions de son format et de son orientation (comme l'export) */
export function sizeOf(doc: PosterDoc, short = 310): [number, number] {
  const f = FORMATS.find(x => x[0] === doc.output.format) || FORMATS[0], long = Math.round(short * f[3] / f[2]);
  return doc.output.orientation === 'landscape' ? [long, short] : [short, long];
}
/** Affiches à code QR (#141, documents v2 : tests/fixtures/qr/) : une par type d'affiche, ajoutées aux 58 références */
const qrFixtures = import.meta.glob('../fixtures/qr/*.json', {eager: true, import: 'default'}) as Record<string, unknown>;
export const qrDocs = (): [string, PosterDoc][] => Object.entries(qrFixtures).map(([path, json]) => [path.replace(/^.*\/|\.json$/g, ''), parseDoc(json)]);
/** Chronologies (#152, documents v2 : tests/fixtures/chrono/) : six lieux datés, numérotés et reliés (trait droit pointillé, arc plein) */
const chronoFixtures = import.meta.glob('../fixtures/chrono/*.json', {eager: true, import: 'default'}) as Record<string, unknown>;
export const chronoDocs = (): [string, PosterDoc][] => Object.entries(chronoFixtures).map(([path, json]) => [path.replace(/^.*\/|\.json$/g, ''), parseDoc(json)]);
/** Tracés manuels (#167, documents v2 : tests/fixtures/trace/) : « Droit », « Lissé », « Lissé » avec les effets riso et crayon */
const traceFixtures = import.meta.glob('../fixtures/trace/*.json', {eager: true, import: 'default'}) as Record<string, unknown>;
export const traceDocs = (): [string, PosterDoc][] => Object.entries(traceFixtures).map(([path, json]) => [path.replace(/^.*\/|\.json$/g, ''), parseDoc(json)]);
/** Ondes sonores (#167, tests/fixtures/wave/) : barres sous un code QR, ligne symétrique, cercle autour de la carte du gabarit Médaillon */
const waveFixtures = import.meta.glob('../fixtures/wave/*.json', {eager: true, import: 'default'}) as Record<string, unknown>;
export const waveDocs = (): [string, PosterDoc][] => Object.entries(waveFixtures).map(([path, json]) => [path.replace(/^.*\/|\.json$/g, ''), parseDoc(json)]);
export const osm = parseOsm(osmJson as {elements: unknown[]});

/** Documents v1 des 57 affiches de référence (tests/fixtures/docs-v1/, enregistrés avec la version 2.0.0), lus comme le fait l'application : parseDoc les convertit en v2 */
const fixtures = import.meta.glob('../fixtures/docs-v1/*.json', {eager: true, import: 'default'}) as Record<string, unknown>;
export const referenceDocs = (): [string, PosterDoc][] => Object.entries(fixtures).map(([path, json]) => [path.replace(/^.*\/|\.json$/g, ''), parseDoc(json)]);

const loadScript = (src: string) => new Promise<void>((ok, ko) => { const el = document.createElement('script'); el.src = src; el.onload = () => ok(); el.onerror = () => ko(new Error(src)); document.head.append(el); });
let fontsDone: Promise<void> | null = null;
/** Prépare le rendu : polices auto-hébergées (déclarées comme dans le Worker d'export) et données du ciel (gabarit Ciel) */
export function setupFonts(){
  fontsDone ??= (async () => {
    await Promise.all(['sky-data', 'milkyway'].map(f => loadScript(`/lib/sky/${f}.js`))); registerFontFaces(fontsCss, new URL('/lib/fonts/', location.href).href);
    // La page de l'application charge déjà ces polices par sa feuille de style : tout est prêt avant le premier rendu
    await Promise.all([...document.fonts].map(f => f.load().catch(() => null))); })();
  return fontsDone;
}

/** Compose l'affiche à W × H dans un canevas de page, après chargement des polices utilisées (moteur Fichier : données de tests/fixtures/osm.json) */
export async function compose(doc: PosterDoc, w = W, h = H, maps: CanvasImageSource[] = [], engine: 'file' | 'maplibre' = 'file', boost?: PrintBoost): Promise<HTMLCanvasElement> {
  await setupFonts();
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const ctx = cv.getContext('2d', {willReadFrequently: true})!;
  const {useLive} = await import('../../src/core/scene.js');
  useLive(doc, {});
  await loadFonts();
  composeInto(ctx, {doc, W: w, H: h, maps, osm, engine, boost: boost && ((c, cw, ch) => boostCanvas(c, cw, ch, boost))});
  return cv;
}

/** Image importée des affiches illustrées : dégradé de ciel à prairie et disque (même dessin que l'ancien contrôle) */
export function sampleIllustration(): HTMLCanvasElement {
  const c = document.createElement('canvas'); c.width = 900; c.height = 1270; const x = c.getContext('2d')!;
  const g = x.createLinearGradient(0, 0, 0, 1270); g.addColorStop(0, '#7FB2D6'); g.addColorStop(0.6, '#F3E2B3'); g.addColorStop(1, '#3F6B2A');
  x.fillStyle = g; x.fillRect(0, 0, 900, 1270); x.fillStyle = '#8E3B2E'; x.beginPath(); x.arc(450, 640, 180, 0, 7); x.fill();
  return c;
}
/** Pose l'image comme le fait l'import (le document déclare déjà l'image : empreinte, nom et dimensions de la fixture) */
export async function withIllustration(doc: PosterDoc): Promise<PosterDoc> {
  const {IS} = await import('../../src/core/illustration-state.js'), full = sampleIllustration(), ref = doc.illustration.img?.ref || 'ab'.repeat(32);
  IS.img = {full, prev: full, w: full.width, h: full.height, name: 'jumelage.png', size: 1, ref, url: null};   // comme setImage (ui/illustration.ts), image sous la taille de l'aperçu
  return doc;
}
