/* City Map Studio — Sections « Plus de réglages » de chaque étape (lot 2 H2, #126).
 * Chaque section (details[data-more="<étape>"]) mémorise son état par appareil (cms:more:<étape>) et s'ouvre d'office, sans
 * le mémoriser, quand un des réglages qu'elle contient s'écarte des valeurs par défaut : aucun réglage appliqué n'est caché. */
import {DUOS} from '../content/config.js';
import {DEFAULT_DOC} from '../core/doc/schema.js';
import {doc} from '../core/doc/state.js';
import {on} from '../core/events.js';
import {readMore, writeMore} from './more-memory.js';

type Rec = Record<string, unknown>;
const J = JSON.stringify;
const differs = (a: Rec | undefined, b: Rec) => Object.keys(b).some(k => a?.[k] !== b[k]);

/** Un réglage de la section de l'étape diffère du défaut */
const ACTIVE: Record<string, () => boolean> = {
  story: () => {
    const D = DEFAULT_DOC.style.typography, T = doc.style.typography;
    return differs(T.textScale as Rec, D.textScale as Rec) || T.textScaleAll !== D.textScaleAll || T.dedWrap !== D.dedWrap || T.coordFormat !== D.coordFormat || !!T.lineOrder || !!doc.texts.coordsManual;
  },
  place: () => doc.places.markers2.length > 0 || !!doc.places.route || !!doc.places.sky.when || doc.places.sky.tz !== 'auto',
  look: () => {
    const D = DEFAULT_DOC.style, S = doc.style, T = S.typography, DT = D.typography, I = T.illusText as Rec, DI = DT.illusText as Rec;
    const duo = DUOS.some(([, , ft, fx]) => fx === T.font && (T.fontTitle || T.font) === ft);
    return differs(S.effects as Rec, D.effects as Rec) || differs(S.ornaments as Rec, D.ornaments as Rec) || differs(S.layers as Rec, D.layers as Rec)
      || S.stroke !== D.stroke || S.waterScale !== D.waterScale || S.attribution !== D.attribution
      || (!duo && (T.font !== DT.font || T.fontTitle !== DT.fontTitle)) || ['shadow', 'outline', 'off'].some(k => I[k] !== DI[k]) || J(I.plate) !== J(DI.plate);
  },
  object: () => false,
};

let auto = false;
const sections = () => [...document.querySelectorAll<HTMLDetailsElement>('details[data-more]:not([data-managed])')];
/** Un réglage de la section de l'étape diffère du défaut (utilisé par MoreSettings : `forceOpen`) */
export const moreActive = (step: string): boolean => !!ACTIVE[step]?.();
/** Ouvre d'office les sections dont un réglage est actif */
export function syncMore(): void {
  for (const d of sections()) if (!d.open && ACTIVE[d.dataset.more!]?.()) { auto = true; d.open = true; }
}
/** Ouvre la section qui contient l'élément et le rend visible (réglage ciblé depuis la relecture ou l'inspecteur) */
export function openMoreAround(el: Element | null): void {
  for (let d = el?.closest('details'); d; d = d.parentElement?.closest('details') ?? null) d.open = true;
}
/** Gabarit et Typographie (étape 3) : ouverts par défaut, repliables ; seul l'état replié est mémorisé par appareil (cms:fold:<id>) */
function initFolds(): void {
  for (const d of document.querySelectorAll<HTMLDetailsElement>('details.fold')) {
    const k = 'cms:fold:' + d.id;
    try { if (localStorage.getItem(k) === '0') d.open = false; } catch (_) { /* sans localStorage */ }
    d.addEventListener('toggle', () => { try { if (d.open) localStorage.removeItem(k); else localStorage.setItem(k, '0'); } catch (_) { /* sans localStorage */ } });
  }
}
export function initMoreSections(): void {
  initFolds();
  for (const d of sections()) {
    if (readMore(d.dataset.more!)) d.open = true;
    d.addEventListener('toggle', () => { if (auto) { auto = false; return; } writeMore(d.dataset.more!, d.open); });
    d.addEventListener('input', () => setTimeout(syncMore));
    d.addEventListener('click', e => { if (!(e.target as Element).closest('summary')) setTimeout(syncMore); });
  }
  on('state:synced', syncMore);
  syncMore();
}
