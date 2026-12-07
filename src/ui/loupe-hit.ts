/* City Map Studio — Loupe : déplacement en Modifier (#197). Choix « Loupe » de la sélection contextuelle (src/ui/edit-intent.ts) : une zone de prise posée
 * sur le médaillon (emprise du journal, entrée « loupe ») se glisse n'importe où dans la carte ; la place devient « Libre » (`style.loupe.pos` = 'free',
 * `style.loupe.free` : centre en fraction de la carte, rangé dans la carte au rendu). Le filet reste relié au repère. Flèches : déplacement fin (Maj : large) ;
 * Origine : retour à la place automatique. La zone de prise est créée ici : le balisage de la page (index.html) tient son budget. */
import {$} from '../core/dom.js';
import {on} from '../core/events.js';
import {journalEntries} from '../core/journal.js';
import {update} from '../core/doc/store.js';
import {ui} from '../core/doc/state.js';
import {clampLoupe, loupeSeen} from '../render/loupe.js';
import {scheduleOver} from '../view/preview.js';
import {saveState} from '../storage/documents.js';
import {boxOf} from './text-select.js';

const entry = () => journalEntries.value.find(e => e.kind === 'loupe') ?? null;
let hit: HTMLElement;

/** Zone de prise posée sur le médaillon (44 px au moins) */
export function placeLoupeHit(): void {
  const e = entry(); hit.hidden = !e || ui.intent !== 'loupe' || !ui.framing; if (hit.hidden || !e) return;
  const b = boxOf(e), w = Math.max(44, b.w), h = Math.max(44, b.h);
  Object.assign(hit.style, {left: b.x + b.w / 2 - w / 2 + 'px', top: b.y + b.h / 2 - h / 2 + 'px', width: w + 'px', height: h + 'px'});
}
/** Pose le médaillon : centre en pixels CSS de l'affiche, converti en fraction de la carte */
function put(cssX: number, cssY: number): void {
  const s = loupeSeen.v, P = ui.posterCss; if (!s || !P.w) return;
  const c = clampLoupe(s.rect, s.R, s.pad, cssX * s.W / P.w, cssY * s.H / P.h);
  update(d => { d.style.loupe.pos = 'free'; d.style.loupe.free = {x: Math.min(1, Math.max(0, (c.x - s.rect.x) / s.rect.w)), y: Math.min(1, Math.max(0, (c.y - s.rect.y) / s.rect.h))}; });
  scheduleOver();
}
/** Place « Libre » choisie dans le panneau : le médaillon reste où il est (place automatique ou d'un coin), puis se déplace à la main */
export function freeLoupe(): void {
  const e = entry();
  if (e) { const b = boxOf(e); put(b.x + b.w / 2, b.y + b.h / 2); } else update(d => { d.style.loupe.pos = 'free'; d.style.loupe.free = {x: 0.5, y: 0.5}; });
  scheduleOver(); saveState();
}
export function initLoupeHit(): void {
  hit = document.createElement('div'); hit.id = 'hit-loupe'; hit.className = 'texthit'; hit.tabIndex = 0; hit.setAttribute('role', 'button'); hit.hidden = true;
  hit.setAttribute('aria-label', 'Loupe : glisser pour la déplacer, ou flèches (Maj : plus loin) ; Origine : retour à la place automatique'); $('hit-qr').after(hit);
  let drag: {id: number; x: number; y: number; cx: number; cy: number; moved: boolean} | null = null;
  const centre = () => { const e = entry(); if (!e) return null; const b = boxOf(e); return {x: b.x + b.w / 2, y: b.y + b.h / 2}; };
  hit.addEventListener('pointerdown', e => {
    const c = centre(); if (e.button > 0 || !c) return;
    e.preventDefault(); e.stopPropagation(); hit.focus({preventScroll: true}); try { hit.setPointerCapture(e.pointerId); } catch { /* geste simulé */ }
    drag = {id: e.pointerId, x: e.clientX, y: e.clientY, cx: c.x, cy: c.y, moved: false}; hit.classList.add('dragging');
  });
  hit.addEventListener('pointermove', e => {
    if (!drag || drag.id !== e.pointerId) return;
    if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 3) drag.moved = true;
    if (drag.moved) put(drag.cx + e.clientX - drag.x, drag.cy + e.clientY - drag.y);
  });
  const end = (e: PointerEvent) => { if (!drag || drag.id !== e.pointerId) return; const m = drag.moved; drag = null; hit.classList.remove('dragging'); if (m) saveState(); };
  hit.addEventListener('pointerup', end); hit.addEventListener('pointercancel', end);
  hit.addEventListener('keydown', e => {
    const d = ({ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1]} as Record<string, number[]>)[e.key], c = centre(), P = ui.posterCss;
    if (d && c) { const k = e.shiftKey ? 0.05 : 0.01; put(c.x + d[0] * k * P.w, c.y + d[1] * k * P.h); saveState(); }
    else if (e.key === 'Home') { update(x => { x.style.loupe.pos = 'auto'; x.style.loupe.free = null; }); scheduleOver(); saveState(); }
    else if (e.key === 'Escape') hit.blur();
    else return;
    e.preventDefault();
  });
  on('over:drawn', placeLoupeHit);
}
