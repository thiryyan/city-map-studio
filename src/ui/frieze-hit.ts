/* City Map Studio — Frise du gabarit Frise : déplacement en Modifier (#167). Choix « Frise » de la sélection contextuelle (src/ui/edit-intent.ts) : une zone de prise
 * posée sur la frise (emprise du journal, entrée « legend ») se glisse ; la position est `style.friezeShift` (part de l'affiche, rangée dans l'affiche au rendu).
 * Le bouton du choix et la zone de prise sont créés ici : le balisage de la page (index.html) tient son budget. */
import {$} from '../core/dom.js';
import {on} from '../core/events.js';
import {journalEntries} from '../core/journal.js';
import {update} from '../core/doc/store.js';
import {doc, ui} from '../core/doc/state.js';
import {scheduleOver} from '../view/preview.js';
import {saveState} from '../storage/documents.js';
import {boxOf} from './text-select.js';

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const entry = () => journalEntries.value.find(e => e.kind === 'legend') ?? null;
let hit: HTMLElement;

/** Zone de prise posée sur la frise (44 px au moins) */
export function placeFriezeHit(): void {
  const e = entry(); hit.hidden = !e || ui.intent !== 'frieze' || !ui.framing; if (hit.hidden || !e) return;
  const b = boxOf(e), pad = 4, w = Math.max(44, b.w + 2 * pad), h = Math.max(44, b.h + 2 * pad);
  Object.assign(hit.style, {left: b.x + b.w / 2 - w / 2 + 'px', top: b.y + b.h / 2 - h / 2 + 'px', width: w + 'px', height: h + 'px'});
}
const shiftBy = (dx: number, dy: number, from: {x: number; y: number}, box: {x: number; y: number; w: number; h: number}): void => {
  const P = ui.posterCss, mx = clamp(dx, -box.x, P.w - box.x - box.w), my = clamp(dy, -box.y, P.h - box.y - box.h);   // la frise reste dans l'affiche
  update(d => { d.style.friezeShift = {x: clamp(from.x + mx / P.w, -0.5, 0.5), y: clamp(from.y + my / P.h, -0.5, 0.5)}; }); scheduleOver();
};
export function initFriezeHit(): void {
  hit = document.createElement('div'); hit.id = 'hit-frieze'; hit.className = 'texthit'; hit.tabIndex = 0; hit.setAttribute('role', 'button'); hit.hidden = true;
  hit.setAttribute('aria-label', 'Frise : glisser pour la déplacer, ou flèches ; Origine : retour à la place du gabarit'); $('hit-qr').after(hit);
  let drag: {id: number; x: number; y: number; from: {x: number; y: number}; box: {x: number; y: number; w: number; h: number}; moved: boolean} | null = null;
  hit.addEventListener('pointerdown', e => {
    const en = entry(); if (e.button > 0 || !en) return;
    e.preventDefault(); e.stopPropagation(); hit.focus({preventScroll: true}); try { hit.setPointerCapture(e.pointerId); } catch { /* geste simulé */ }
    drag = {id: e.pointerId, x: e.clientX, y: e.clientY, from: {...doc.style.friezeShift}, box: boxOf(en), moved: false}; hit.classList.add('dragging');
  });
  hit.addEventListener('pointermove', e => {
    if (!drag || drag.id !== e.pointerId) return;
    if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 3) drag.moved = true;
    if (drag.moved) shiftBy(e.clientX - drag.x, e.clientY - drag.y, drag.from, drag.box);
  });
  const end = (e: PointerEvent) => { if (!drag || drag.id !== e.pointerId) return; const m = drag.moved; drag = null; hit.classList.remove('dragging'); if (m) saveState(); };
  hit.addEventListener('pointerup', end); hit.addEventListener('pointercancel', end);
  hit.addEventListener('keydown', e => {
    const d = ({ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1]} as Record<string, number[]>)[e.key], en = entry(), P = ui.posterCss;
    if (d && en) { const s = (e.shiftKey ? 0.05 : 0.01); shiftBy(d[0] * s * P.w, d[1] * s * P.h, {...doc.style.friezeShift}, boxOf(en)); saveState(); }
    else if (e.key === 'Home') { update(x => { x.style.friezeShift = {x: 0, y: 0}; }); scheduleOver(); saveState(); }
    else if (e.key === 'Escape') hit.blur();
    else return;
    e.preventDefault();
  });
  on('over:drawn', placeFriezeHit);
}
