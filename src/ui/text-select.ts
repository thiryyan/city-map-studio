/* City Map Studio — Choisir un texte sur l'affiche, puis l'écrire (Horizon 5, lot 1, #166 ; décision D10).
 * En mode Modifier, un premier toucher sur un texte le choisit : contour persistant et mini-barre « Écrire · Régler » (« Régler » mène
 * au champ du panneau, comme l'inspecteur). Un second toucher sur le texte choisi, ou « Écrire », ouvre la barre d'écriture ; sur
 * ordinateur, le double-clic. Les autres éléments (code QR, repère, carte…) gardent l'inspecteur.
 * Le champ de la barre prend le focus dans le geste même : le clavier virtuel s'ouvre d'emblée (iOS, Android) ; la logique de la barre
 * (src/ui/text-writer.ts) est un morceau import() précaché. Pas de contenteditable sur le canevas : le rendu (graphèmes, capitales,
 * arcs, réduction pour tenir) ne serait pas reproduit. */
import {journalEntries} from '../core/journal.js';
import {on} from '../core/events.js';
import {doc, ui} from '../core/doc/state.js';
import type {JournalEntry} from '../core/ui-state.js';

/** Textes que la barre écrit : clé du journal (= champ texts.<clé>) → nom affiché et lu */
export const TEXT_NAMES: Record<string, string> = {title: 'Titre', subtitle: 'Sous-titre', dedication: 'Dédicace', names: 'Noms', date: 'Date'};
export const isText = (e: JournalEntry | null | undefined): e is JournalEntry => !!e && e.kind in TEXT_NAMES;

let selected: string | null = null, inspectFn: (e: JournalEntry) => boolean = () => false;
const $ = (id: string) => document.getElementById(id) as HTMLElement;

/** Texte choisi (clé du journal), ou null */
export const selectedText = (): string | null => selected;
const entry = (k: string | null) => k ? journalEntries.value.find(e => e.kind === k) ?? null : null;

/** Boîte d'un élément du journal en px de l'aperçu (#poster) */
export function boxOf(e: JournalEntry): {x: number; y: number; w: number; h: number} {
  const poster = $('poster'), cv = $('cv-over') as HTMLCanvasElement, sx = poster.clientWidth / cv.width, sy = poster.clientHeight / cv.height, b = e.bbox;
  return {x: b.x1 * sx, y: b.y1 * sy, w: (b.x2 - b.x1) * sx, h: (b.y2 - b.y1) * sy};
}

/** Pose le contour et la mini-barre sur le texte choisi (ou les retire) */
function place(): void {
  const e = entry(selected), sel = $('text-sel'), bar = $('text-minibar'), writing = !$('writer').hidden;
  if (!e || !ui.framing || writing) { sel.hidden = true; bar.hidden = true; if (!e || !ui.framing) selected = null; return; }
  const b = boxOf(e), poster = $('poster'), pad = 4;
  Object.assign(sel.style, {left: b.x - pad + 'px', top: b.y - pad + 'px', width: b.w + 2 * pad + 'px', height: b.h + 2 * pad + 'px'});
  sel.hidden = false; bar.hidden = false;
  const bh = bar.offsetHeight || 48, below = b.y + b.h + pad + 8 + bh <= poster.clientHeight;
  Object.assign(bar.style, {left: Math.max(4, Math.min(poster.clientWidth - bar.offsetWidth - 4, b.x + b.w / 2 - bar.offsetWidth / 2)) + 'px',
    top: (below ? b.y + b.h + pad + 8 : Math.max(4, b.y - pad - 8 - bh)) + 'px'});
}

/** Choisit un texte (contour, mini-barre) ; null : rien de choisi */
export function selectText(k: string | null): void { selected = k; place(); }

let loading: Promise<typeof import('./text-writer.js')> | null = null;
/** Ouvre la barre d'écriture sur le texte `k` ; `anchored` : barre sous la boîte du texte (ordinateur) */
export function openWriter(k: string, anchored: boolean): void {
  const w = $('writer'), input = $('writer-in') as HTMLInputElement;
  if (!anchored) {   // toucher : le mousedown de compatibilité qui suit ne doit pas retirer le focus du champ (clavier refermé)
    const keep = (e: Event) => e.preventDefault();
    document.addEventListener('mousedown', keep, {capture: true, once: true}); setTimeout(() => document.removeEventListener('mousedown', keep, true), 600);
  }
  input.value = (doc.texts as Record<string, string>)[k] ?? ''; $('writer-name').textContent = TEXT_NAMES[k];
  w.hidden = false; input.focus();   // dans le geste : clavier virtuel ouvert d'emblée
  place();
  (loading ??= import('./text-writer.js')).then(m => m.start(k, anchored));
}

export function initTextSelect(inspect: (e: JournalEntry) => boolean): void {
  inspectFn = inspect;
  $('btn-write').addEventListener('click', e => { if (selected) openWriter(selected, (e as PointerEvent).pointerType === 'mouse' || matchMedia('(pointer: fine)').matches); });
  $('btn-tune').addEventListener('click', () => { const e = entry(selected); selectText(null); if (e) inspectFn(e); });
  journalEntries.subscribe(() => { if (selected) place(); });
  on('framing:changed', v => { if (!v) selectText(null); });
  addEventListener('resize', () => { if (selected) place(); });
  addEventListener('keydown', e => { if (e.key === 'Escape' && selected && $('writer').hidden) selectText(null); });
}
