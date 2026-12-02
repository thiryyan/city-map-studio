/* City Map Studio — Sections « Plus de réglages » de chaque étape (lot 2 H2, #126).
 * Chaque section (details[data-more="<étape>"]) mémorise son état par appareil (cms:more:<étape>) et s'ouvre d'office, sans
 * le mémoriser, quand un des réglages qu'elle contient s'écarte des valeurs par défaut : aucun réglage appliqué n'est caché. */
import {DUOS} from '../content/config.js';
import {DEFAULT_DOC} from '../core/doc/schema.js';
import {doc} from '../core/doc/state.js';
import {on} from '../core/events.js';
import {readMore, writeMore} from './more-memory.js';
import {BASE_SETTINGS, SECTIONS} from '../content/settings.js';
import {getPath} from '../core/path.js';

type Rec = Record<string, unknown>;
const J = JSON.stringify;

/** Réglages de « Plus de réglages » d'une étape, lus dans le registre (src/content/settings.ts, #166) ; `watch: false` : écart sans ouverture d'office */
const watched = (step: string) => BASE_SETTINGS.filter(s => s.step === step && SECTIONS[s.section]?.more && s.field && s.watch !== false).map(s => s.field!);
/** Écarts que le registre ne décrit pas champ par champ : ordre des lignes, polices hors duo, ombre, contour et plaques du texte illustré */
const EXTRA: Record<string, () => boolean> = {
  story: () => !!doc.style.typography.lineOrder,
  look: () => {
    const T = doc.style.typography, DT = DEFAULT_DOC.style.typography, I = T.illusText as Rec, DI = DT.illusText as Rec;
    const duo = DUOS.some(([, , ft, fx]) => fx === T.font && (T.fontTitle || T.font) === ft);
    return (!duo && (T.font !== DT.font || T.fontTitle !== DT.fontTitle)) || ['shadow', 'outline'].some(k => I[k] !== DI[k]) || J(I.plate) !== J(DI.plate);
  },
};
/** Un réglage de la section de l'étape diffère du défaut */
const ACTIVE: Record<string, () => boolean> = Object.fromEntries((['story', 'look', 'object'] as const).map(step => {
  const fields = watched(step);
  return [step, () => fields.some(f => J(getPath(doc, f) ?? '') !== J(getPath(DEFAULT_DOC, f) ?? '')) || !!EXTRA[step]?.()];
}));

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
export function initMoreSections(): void {
  for (const d of sections()) {
    if (readMore(d.dataset.more!)) d.open = true;
    d.addEventListener('toggle', () => { if (auto) { auto = false; return; } writeMore(d.dataset.more!, d.open); });
    d.addEventListener('input', () => setTimeout(syncMore));
    d.addEventListener('click', e => { if (!(e.target as Element).closest('summary')) setTimeout(syncMore); });
  }
  on('state:synced', syncMore);
  syncMore();
}
