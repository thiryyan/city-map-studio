/* City Map Studio — Document vivant de l'affiche et état de l'interface (#118, version 2 : #125).
 * `doc` : le document PosterDoc v2 en cours d'édition (src/core/doc/schema.ts) ; il se lit partout et ne s'écrit que par
 * update() (src/core/doc/store.ts). `ui` : état de l'interface, non enregistré, partagé avec le rendu par src/core/scene.ts.
 * La validation est dans schema.ts ; les fenêtres modales dans src/ui/dialogs.ts ; l'accord préalable dans
 * src/services/consent.ts ; les liens de la carte dans src/map/map-state.ts ; l'enregistrement dans src/storage/documents.ts. */
import {TEST_HOOKS} from '../cms.js';
import {engineSignal} from '../ui-signals.js';
import {defaultDoc, type PosterDoc} from './schema.js';
import type {Engine, UiState} from '../ui-state.js';

const SHARE_MAX_CHARS = 64*1024, SHARE_MAX_BYTES = 512*1024;

// ---------- Garde du magasin (#118) ----------
// En mode test (?test, cms:debug), le document est enveloppé dans un Proxy qui refuse toute écriture faite hors d'update()
// (src/core/doc/store.ts) : une écriture oubliée, par un alias de sous-objet par exemple, fait échouer le test qui la
// croise (erreur de page). En usage normal, le document est l'objet lui-même : aucun coût.
let writing = 0;
const proxies = new WeakMap<object, object>(), targets = new WeakMap<object, object>();
const unwrap = (v: unknown) => (v && typeof v === 'object' && targets.get(v)) || v;
function guard<T extends object>(o: T): T {
  const known = proxies.get(o); if (known) return known as T;
  const refuse = (k: PropertyKey) => {   // message : propriété et fonctions appelantes (lisibles avec CMS_DEBUG_BUILD=1)
    const at = (new Error().stack || '').split('\n').slice(3, 6).map(l => l.trim().replace(/^at /, '').replace(/ \(.*$/, '')).join(' < ');
    throw new Error(`État modifié hors du magasin (update) : ${String(k)} — ${at}`);
  };
  const p = new Proxy(o, {
    get(t, k, r){ const v = Reflect.get(t, k, r); return v && typeof v === 'object' ? guard(v) : v; },
    set(t, k, v){ if (!writing) refuse(k); return Reflect.set(t, k, unwrap(v)); },
    deleteProperty(t, k){ if (!writing) refuse(k); return Reflect.deleteProperty(t, k); },
    defineProperty(t, k, d){ if (!writing) refuse(k); return Reflect.defineProperty(t, k, {...d, value: unwrap(d.value)}); },
  });
  proxies.set(o, p); targets.set(p, o); return p as T;
}
/** Écriture autorisée pendant `fn` (seul appelant : update, src/core/doc/store.ts) */
function writeState<R>(fn: () => R): R { writing++; try { return fn(); } finally { writing--; } }
/** Document brut, sans garde : façade de test seulement (les tests préparent leurs scénarios en écrivant le document) */
const rawDoc: PosterDoc = defaultDoc();   // affiche enregistrée relue avant le démarrage (src/storage/documents.ts)
const doc: PosterDoc = TEST_HOOKS ? guard(rawDoc) : rawDoc;

/** État de l'interface, non enregistré */
const ui: UiState = {engine: 'maplibre', intent: 'map', clean: false, journal: null, comparing: false, cmpKeep: null, placing: false, placeIdx: 0, framing: false, sheet: 'half', sheetBefore: null, tab: 'story',
  posterCss: {w: 0, h: 0}, dpr: 1, slotCss: {x: 0, y: 0, w: 0, h: 0}, geomCss: null, snap: null, thumb: false, textFx: null, textHide: null, glLost: false, safeOn: false};

/** Change le moteur cartographique (en mémoire seulement : le moteur Fichier ne survit pas à une session, ses données importées sont perdues ;
 *  le moteur GPU est le moteur de départ à chaque ouverture, #126). Une ancienne préférence « cms:engine » est effacée au démarrage. */
function setEngineValue(e: Engine){ ui.engine = e; engineSignal.value = e; }
/** Efface la préférence « cms:engine » des versions précédentes */
function forgetSavedEngine(){ try { localStorage.removeItem('cms:engine'); } catch (_) { /* sans localStorage */ } }

export {doc, forgetSavedEngine, rawDoc, setEngineValue, SHARE_MAX_BYTES, SHARE_MAX_CHARS, ui, writeState};
export type {Engine, UiState};
