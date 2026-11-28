// Aides communes des tests de rendu en navigateur : polices réelles, ville de test, empreintes d'image.
import fontsCss from '../../lib/fonts/fonts.css?raw';
import {AMBIANCES, DEFAULT_STATE, THEMES, type PosterState} from '../../src/content/config.js';
import {normState} from '../../src/core/doc/state.js';
import {loadFonts, registerFontFaces} from '../../src/render/fonts.js';
import {composeInto} from '../../src/render/compose.js';
import {parseOsm} from '../../src/map/engines.js';
import osmJson from '../fixtures/osm.json';

export const W = 620, H = 877;   // taille de composition des références (chemin de l'export)
export const osm = parseOsm(osmJson as {elements: unknown[]});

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

/** État de départ des scénarios : réglages par défaut, moteur Fichier (données de tests/fixtures/osm.json) */
export const baseState = (): PosterState => normState({...JSON.parse(JSON.stringify(DEFAULT_STATE)), engine: 'file'} as never);

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
/** Applique un correctif : les objets se fusionnent un niveau plus bas, le reste remplace (comme l'ancien contrôle) */
export function patched(base: PosterState, patch: Record<string, unknown>): PosterState {
  const st = JSON.parse(JSON.stringify(base)) as Record<string, unknown>;
  for (const [k, v] of Object.entries(patch)) st[k] = isObj(v) && isObj(st[k]) ? {...(st[k] as object), ...v} : v;
  return normState(st as never);   // comme applyConfig : réglages bornés et complétés
}

/** Compose l'affiche à W × H dans un canevas de page, après chargement des polices utilisées */
export async function compose(doc: PosterState, w = W, h = H, maps: CanvasImageSource[] = []): Promise<HTMLCanvasElement> {
  await setupFonts();
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const ctx = cv.getContext('2d', {willReadFrequently: true})!;
  const {useLive} = await import('../../src/core/scene.js');
  useLive(doc, {});
  await loadFonts();
  composeInto(ctx, {doc, W: w, H: h, maps, osm});
  return cv;
}

/** Empreinte des pixels : la même formule que l'ancien contrôle (tests/references.py), pour la comparaison avec lui */
export function fingerprint(cv: HTMLCanvasElement): number {
  const d = cv.getContext('2d')!.getImageData(0, 0, cv.width, cv.height).data; let sum = 0;
  for (let i = 0; i < d.length; i += 4) sum = (sum * 31 + d[i] + d[i + 1] * 3 + d[i + 2] * 7) % 1000000007;
  return sum;
}

/** Ambiance appliquée à un état (même effet que applyAmbiance, src/features/presets.ts : thème, polices, papier, plis,
 *  repère, effets, ornements, gabarit) ; les textes et le lieu sont conservés */
export function withAmbiance(base: PosterState, key: string): PosterState {
  const p = AMBIANCES.find(a => a[0] === key)![2], st = JSON.parse(JSON.stringify(base)) as Record<string, any>;
  st.theme = p.theme; st.colors = {...THEMES[p.theme].c}; st.font = p.font; st.fontTitle = p.fontTitle;
  st.illusText = {...st.illusText, style: 'auto'}; st.texture = p.texture; st.folds = !!p.folds;
  st.markerStyle = p.markerStyle; st.fx = {...DEFAULT_STATE.fx, ...(p.fx || {})}; st.orn = {...DEFAULT_STATE.orn, ...(p.orn || {})};
  st.layout = p.layout;
  if (p.layout === 'diptych' && !st.place2) st.place2 = {center: {...st.center}, zoom: st.zoom, marker: {...st.marker}};
  if (p.layout === 'sky' && !st.sky.when) st.sky = {...st.sky, when: '2023-09-23T22:00'};
  return normState(st as never);
}

/** Image importée des affiches illustrées : dégradé de ciel à prairie et disque (même dessin que l'ancien contrôle) */
export function sampleIllustration(): HTMLCanvasElement {
  const c = document.createElement('canvas'); c.width = 900; c.height = 1270; const x = c.getContext('2d')!;
  const g = x.createLinearGradient(0, 0, 0, 1270); g.addColorStop(0, '#7FB2D6'); g.addColorStop(0.6, '#F3E2B3'); g.addColorStop(1, '#3F6B2A');
  x.fillStyle = g; x.fillRect(0, 0, 900, 1270); x.fillStyle = '#8E3B2E'; x.beginPath(); x.arc(450, 640, 180, 0, 7); x.fill();
  return c;
}
const SAMPLE_REF = 'ab'.repeat(32);   // empreinte (64 chiffres hexadécimaux) : le format que normState exige
/** Pose l'image comme le fait l'import et la déclare dans le document */
export async function withIllustration(doc: PosterState): Promise<PosterState> {
  const {IS} = await import('../../src/core/illustration-state.js'), full = sampleIllustration();
  IS.img = {full, prev: full, w: full.width, h: full.height, name: 'jumelage.png', size: 1, ref: SAMPLE_REF, url: null};   // comme setImage (ui/illustration.ts), image sous la taille de l'aperçu
  const d = JSON.parse(JSON.stringify(doc)); d.illus = {...d.illus, img: {name: 'jumelage.png', size: 1, ref: SAMPLE_REF, w: 900, h: 1270}};
  return d;
}

/** Empreinte SHA-256 (16 premiers chiffres hexadécimaux) des pixels RGBA d'un canevas */
export async function sha256(cv: HTMLCanvasElement): Promise<string> {
  const d = cv.getContext('2d')!.getImageData(0, 0, cv.width, cv.height).data;
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256', d));
  return [...h.slice(0, 8)].map(b => b.toString(16).padStart(2, '0')).join('');
}
