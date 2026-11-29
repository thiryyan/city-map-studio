/* City Map Studio — Document vivant de l'affiche et état de l'interface (#118, version 2 : #125).
 * `doc` : le document PosterDoc v2 en cours d'édition (src/core/doc/schema.ts) ; il se lit partout et ne s'écrit que par
 * update() (src/core/doc/store.ts). `ui` : état de l'interface, non enregistré, partagé avec le rendu par src/core/scene.ts.
 * La validation est dans schema.ts ; les fenêtres modales dans src/ui/dialogs.ts ; l'accord préalable dans
 * src/services/consent.ts ; les liens de la carte dans src/map/map-state.ts ; l'enregistrement dans src/storage/documents.ts. */
import {TEST_HOOKS} from '../cms.js';
import {defaultDoc, type PosterDoc} from './schema.js';

/** Donnée d'interface posée en cours de route par les autres modules */
type UiState = Record<string, any>;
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

/** Moteur cartographique : réglage de l'appareil (localStorage cms:engine), pas de l'affiche */
type Engine = 'maplibre' | 'file';
/** État de l'interface, non enregistré */
const ui: UiState = {engine: 'maplibre' as Engine, intent:'map', clean:false, inkSink:null, comparing:false, cmpKeep:null, placing:false, framing:false, sheet:'half', sheetBefore:null, tab:'lieu', posterCss:{w:0,h:0}, dpr:1, slotCss:{x:0,y:0,w:0,h:0}, safeOn:false};

const ENGINE_KEY = 'cms:engine';
/** Change le moteur cartographique de l'appareil (conservé dans localStorage, hors du document) */
function setEngineValue(e: Engine){ ui.engine = e; try { localStorage.setItem(ENGINE_KEY, e); } catch (_) { /* sans localStorage */ } }
/** Moteur enregistré sur cet appareil ('maplibre' par défaut) */
function savedEngine(): Engine { try { return localStorage.getItem(ENGINE_KEY) === 'file' ? 'file' : 'maplibre'; } catch (_) { return 'maplibre'; } }

export {doc, rawDoc, savedEngine, setEngineValue, SHARE_MAX_BYTES, SHARE_MAX_CHARS, ui, writeState};
export type {Engine, UiState};
