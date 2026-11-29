/* City Map Studio — Chargement de MapLibre GL JS depuis la copie embarquée (lib/).
 * Module ES (#102), importé par src/app/main.ts ; réuni en un seul script par le build (scripts/build.mjs).
 * Aucun CDN (#125) : la CSP n'autorise que 'self' pour les scripts et les styles.
 *
 * - Une seule promesse de chargement en cours ; une source en échec définitif (réseau, CSP, version) n'est pas retentée.
 * - Un <script> dont le délai est dépassé continue de se télécharger et s'exécute quand même à son arrivée (on ne peut pas
 *   l'annuler) : s'il arrive après l'échec du chargement, il est adopté et l'événement « cms:maplibre-ready » est émis sur window.
 * - Version vérifiée (ML_VERSION) avant d'adopter la librairie.
 * - Feuille de style chargée avec onload/onerror : un échec n'empêche pas la carte de fonctionner (affichage dégradé).
 */
import {ML_BASE, ML_VERSION} from '../content/config.js';
import type {MlLib} from './map-state.js';
const maplibre = (function (g: typeof globalThis) {
  const S = Object.freeze({ IDLE: 'idle', LOADING: 'loading', OK: 'ok', FAIL: 'fail' } as const);
  type LoadState = typeof S[keyof typeof S];
  // Délais réglables par les tests seulement (adresse avec ?test et objet __cmsTestConfig posé avant le chargement)
  const testCfg = /[?&]test(?:[=&]|$)/.test(g.location?.search ?? '') ? (g.__cmsTestConfig ?? {}) : {};
  const JS_TIMEOUT = testCfg.mlTimeout ?? 12000, CSS_TIMEOUT = testCfg.mlCssTimeout ?? 8000;

  let state: LoadState = S.IDLE, source = '', lib: MlLib | null = null, inflight: Promise<boolean> | null = null, cssOk = false, failed = false;
  const label = 'copie locale (lib/)';
  const err = (code: string, message: string) => Object.assign(new Error(message), { code });
  type Loaded = MlLib & {getVersion?: () => string; version?: string};
  const versionOf = (ml: Loaded) => (typeof ml.getVersion === 'function' ? ml.getVersion() : ml.version) ?? '';

  /** Adopte globalThis.maplibregl s'il est présent et à la bonne version */
  function adopt(src: string) {
    const ml = g.maplibregl as Loaded | undefined;
    if (!ml) return false;
    if (ml === lib) return true;
    const v = versionOf(ml);
    if (v !== ML_VERSION) { console.error(`[MapLibre] version ${v || '?'} refusée (attendue ${ML_VERSION}) : ${src}`); return false; }
    lib = ml; source = src; state = S.OK;
    return true;
  }

  /** Script arrivé après son délai : adopté s'il n'y a plus rien d'autre en cours */
  function onLateLoad() {
    if (state === S.OK) { if (g.maplibregl !== lib) g.maplibregl = lib; return; }
    if (state === S.LOADING) return;                                                 // la boucle l'adoptera
    if (adopt(label + ' (arrivée tardive)')) loadCss().finally(() => g.dispatchEvent(new CustomEvent('cms:maplibre-ready', { detail: { source } })));
    else failed = true;
  }

  function injectScript() {
    return new Promise<void>((resolve, reject) => {
      const el = document.createElement('script');
      el.src = ML_BASE + 'maplibre-gl.js'; el.async = true; el.dataset.maplibre = ML_BASE;
      let settled = false;
      const timer = setTimeout(() => { settled = true; failed = true; reject(err('TIMEOUT', 'délai dépassé')); }, JS_TIMEOUT);   // jamais réinjecté : il peut encore arriver
      el.addEventListener('load', () => {
        if (settled) { onLateLoad(); return; }
        settled = true; clearTimeout(timer); resolve();
      }, { once: true });
      el.addEventListener('error', () => {
        el.remove(); failed = true;
        if (settled) return;
        settled = true; clearTimeout(timer);
        reject(err('NETWORK', 'bloqué (réseau ou CSP)'));
      }, { once: true });
      document.head.append(el);
    });
  }

  function injectCss() {
    return new Promise<void>((resolve, reject) => {
      const l = document.createElement('link');
      l.rel = 'stylesheet'; l.href = ML_BASE + 'maplibre-gl.css'; l.dataset.maplibre = ML_BASE;
      const timer = setTimeout(() => { l.remove(); reject(err('TIMEOUT', 'délai dépassé')); }, CSS_TIMEOUT);
      l.onload = () => { clearTimeout(timer); resolve(); };
      l.onerror = () => { clearTimeout(timer); l.remove(); reject(err('NETWORK', 'bloquée')); };
      document.head.append(l);
    });
  }

  /** Feuille de style : un échec n'empêche pas la carte de fonctionner */
  async function loadCss() {
    if (cssOk) return true;
    try { await injectCss(); cssOk = true; return true; }
    catch (e) { console.warn('[MapLibre CSS]', (e as Error).message); }
    console.warn('[MapLibre] aucune feuille de style chargée : affichage dégradé');
    return false;
  }

  async function attempt() {
    if (adopt('déjà présente')) { await loadCss(); return true; }   // arrivée tardive entre deux essais
    if (!failed) {
      try {
        await injectScript();
        if (adopt(label)) { await loadCss(); return true; }
        failed = true;
      } catch (e) { console.warn('[MapLibre]', (e as CmsError).code, (e as Error).message); }
    }
    if (adopt('déjà présente')) { await loadCss(); return true; }
    return false;
  }

  /** @returns {Promise<boolean>} un seul chargement à la fois ; relançable */
  function load() {
    if (state === S.OK) return Promise.resolve(true);
    if (inflight) return inflight;
    state = S.LOADING;
    inflight = attempt()
      .then(ok => { if (!ok && state === S.LOADING) state = S.FAIL; return ok; })
      .finally(() => { inflight = null; });
    return inflight;
  }

  return {
    load, STATES: S,
    get state() { return state; }, get source() { return source; }, get lib() { return lib; }, get cssOk() { return cssOk; },
  };
})(globalThis);

export {maplibre};
