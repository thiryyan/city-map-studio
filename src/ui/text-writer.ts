/* City Map Studio — Barre d'écriture (Horizon 5, lot 1, #166 ; décision D10). Morceau import() précaché, chargé à la première écriture
 * (src/ui/text-select.ts ouvre la barre et donne le focus au champ dans le geste).
 * Téléphone : barre juste au-dessus du clavier virtuel, placée par visualViewport (iOS et Android) ; dans l'espace restant, l'aperçu se
 * recadre et zoome sur la boîte du texte (transformation de l'aperçu seulement, jamais du rendu). Ordinateur : même barre, ancrée sous la
 * boîte du texte, sans zoom. L'affiche se redessine à chaque frappe ; une étape d'historique par édition (enregistrement à la validation
 * seulement). ✓ ou Entrée valide ; ✕, Échap ou le retour Android annulent ; ‹ › passent au texte voisin sans fermer le clavier. */
import {journalEntries} from '../core/journal.js';
import {doc, ui} from '../core/doc/state.js';
import {update} from '../core/doc/store.js';
import {saveState} from '../storage/documents.js';
import {scheduleOver} from '../view/preview.js';
import {isSheet, setSheet} from './sheet.js';
import {boxOf, selectText, TEXT_NAMES} from './text-select.js';

const $ = (id: string) => document.getElementById(id) as HTMLElement;
let key = '', original = '', anchored = false, pushed = false, wired = false, sheetBefore: string | null = null;
const input = () => $('writer-in') as HTMLInputElement;
const texts = () => doc.texts as Record<string, string>;
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
/** Textes présents sur l'affiche, dans l'ordre du journal (ordre de lecture) */
const order = (): string[] => journalEntries.value.filter(e => e.kind in TEXT_NAMES).map(e => e.kind).filter((k, i, a) => a.indexOf(k) === i);

function write(v: string) { update(s => { (s.texts as Record<string, string>)[key] = v; }); scheduleOver(); }

/** Place la barre (au-dessus du clavier, ou sous le texte) et cadre l'aperçu sur le texte */
function layout(): void {
  const w = $('writer'), poster = $('poster'); if (w.hidden) return;
  const e = journalEntries.value.find(j => j.kind === key);
  w.classList.toggle('anchored', anchored);
  if (anchored) {
    poster.style.transform = '';
    const r = poster.getBoundingClientRect(), b = e ? boxOf(e) : {x: 0, y: 0, w: r.width, h: 0};
    Object.assign(w.style, {left: Math.max(8, Math.min(innerWidth - w.offsetWidth - 8, r.left + b.x + b.w / 2 - w.offsetWidth / 2)) + scrollX + 'px',
      top: Math.min(innerHeight - w.offsetHeight - 8, r.top + b.y + b.h + 12) + scrollY + 'px', bottom: '', width: ''});
    return;
  }
  const vv = window.visualViewport, vh = vv?.height ?? innerHeight, vt = vv?.offsetTop ?? 0, vl = vv?.offsetLeft ?? 0, vw = vv?.width ?? innerWidth;
  Object.assign(w.style, {left: vl + 'px', width: vw + 'px', top: vt + vh - w.offsetHeight + 'px', bottom: ''});
  if (!e) return;
  poster.style.transform = ''; poster.style.transformOrigin = '0 0';
  const r = poster.getBoundingClientRect(), b = boxOf(e), top = vt + 8, bottom = vt + vh - w.offsetHeight - 8, availH = bottom - top, availW = vw - 16;
  if (availH < 40) return;
  const s = Math.max(1, Math.min(3, availW * 0.92 / Math.max(1, b.w), availH * 0.7 / Math.max(1, b.h)));
  const tx = vl + vw / 2 - (r.left + s * (b.x + b.w / 2)), ty = top + availH / 2 - (r.top + s * (b.y + b.h / 2));
  poster.classList.toggle('writing-zoom', !reduced());
  poster.style.transform = `translate(${tx.toFixed(1)}px, ${ty.toFixed(1)}px) scale(${s.toFixed(3)})`;
}

/** Ouvre la barre sur le texte `k` (le champ a déjà le focus) */
export function start(k: string, anchor: boolean): void {
  wire();
  key = k; original = texts()[k] ?? ''; anchored = anchor;
  input().value = original; $('writer-name').textContent = TEXT_NAMES[k];
  if (!pushed) { try { history.pushState({cmsWriter: 1}, ''); pushed = true; } catch (_) { pushed = false; } }
  if (!anchored && isSheet() && ui.sheet !== 'peek') { sheetBefore = ui.sheet; setSheet('peek'); }
  nav(); requestAnimationFrame(layout);
}
/** Boutons ‹ › : grisés aux extrémités */
function nav(): void {
  const o = order(), i = o.indexOf(key);
  ($('writer-prev') as HTMLButtonElement).disabled = i <= 0; ($('writer-next') as HTMLButtonElement).disabled = i < 0 || i >= o.length - 1;
}
/** Valide l'édition en cours : une étape d'historique si le texte a changé */
function commit(): void { if ((texts()[key] ?? '') !== original) saveState(); original = texts()[key] ?? ''; }
/** Passe au texte voisin sans fermer le clavier (le focus reste dans le champ) */
function step(d: number): void {
  const o = order(), k = o[o.indexOf(key) + d]; if (!k) return;
  commit(); start(k, anchored); input().focus({preventScroll: true});
}
/** Ferme la barre ; `ok` : garde le texte, sinon rend le texte d'origine ; `fromHistory` : retour Android (entrée déjà retirée) */
function close(ok: boolean, fromHistory = false): void {
  const w = $('writer'); if (w.hidden) return;
  if (ok) commit(); else if ((texts()[key] ?? '') !== original) write(original);
  w.hidden = true; input().blur();
  const poster = $('poster'); poster.style.transform = ''; poster.style.transformOrigin = ''; poster.classList.remove('writing-zoom');
  if (sheetBefore) { setSheet(sheetBefore); sheetBefore = null; }
  if (pushed && !fromHistory) { pushed = false; try { if (history.state?.cmsWriter) history.back(); } catch (_) { /* historique indisponible */ } }
  pushed = false;
  selectText(key);   // le texte reste choisi : un toucher le rouvre
}

function wire(): void {
  if (wired) return; wired = true;
  const q = input();
  q.addEventListener('input', () => write(q.value));
  q.addEventListener('keydown', e => {
    if (e.key === 'Enter') { e.preventDefault(); close(true); }
    else if (e.key === 'Escape') { e.preventDefault(); close(false); }
  });
  // Les boutons ne prennent pas le focus : le clavier virtuel reste ouvert
  for (const id of ['writer-prev', 'writer-next', 'writer-cancel', 'writer-ok']) $(id).addEventListener('pointerdown', e => e.preventDefault());
  $('writer-ok').addEventListener('click', () => close(true));
  $('writer-cancel').addEventListener('click', () => close(false));
  $('writer-prev').addEventListener('click', () => step(-1));
  $('writer-next').addEventListener('click', () => step(1));
  addEventListener('popstate', () => { if (!$('writer').hidden) close(false, true); });
  window.visualViewport?.addEventListener('resize', layout); window.visualViewport?.addEventListener('scroll', layout);
  addEventListener('resize', layout);
}
