/* City Map Studio — Code QR : zone de prise sur l'aperçu, glisser, clavier (#146). Le choix « Code QR » de la sélection contextuelle (src/ui/edit-intent.ts)
 * la rend active. L'emprise vient du dessin de l'aperçu (qrInfo, fractions de l'affiche) : rien de l'encodeur n'est chargé ici. */
import {$} from '../core/dom.js';
import {on} from '../core/events.js';
import {update} from '../core/doc/store.js';
import {ui} from '../core/doc/state.js';
import {qrSnapSlot} from '../core/qr-model.js';
import {qrInfo} from '../render/qr-hook.js';
import {scheduleOver} from '../view/preview.js';
import {saveState} from '../storage/documents.js';
import {clearGuides, magnetOn, snapDrag} from './snap-guides.js';

type Pt = {x: number; y: number};
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** Centre du bloc actuel (fraction de l'affiche) ; `null` sans code affiché */
export const qrCenter = (): Pt | null => { const q = qrInfo.v; return q ? {x: q.x + q.w / 2, y: q.y + q.h / 2} : null; };
/** Pose le code : à un emplacement du gabarit (`slot`), ou librement (centre `p`, rangé dans les bornes de l'affiche) */
export function placeQr(p: Pt | null, slot?: string): void {
  const q = qrInfo.v;
  update(d => {
    if (slot) { d.qr.pos = slot as typeof d.qr.pos; d.qr.free = null; }
    else if (p && q) d.qr.free = {x: clamp(p.x, q.lo.x, q.hi.x), y: clamp(p.y, q.lo.y, q.hi.y)};
    else d.qr.free = null;
  });
  scheduleOver();
}
/** Emplacement du gabarit auquel le centre `p` s'accroche, s'il y en a un */
export const snapSlot = (p: Pt): string | undefined => qrSnapSlot(qrInfo.v?.slots ?? [], p);
/** Zone de prise posée sur le code (44 px de haut au moins) */
export function placeQrHit(): void {
  const el = $('hit-qr'), q = qrInfo.v, P = ui.posterCss;
  el.hidden = !q || ui.intent !== 'qr' || !ui.framing; if (el.hidden) return;   // actif seulement au choix « Code QR » de la Modification
  if (!q) return;
  const pad = 6, w = Math.max(44, q.w * P.w + 2 * pad), h = Math.max(44, q.h * P.h + 2 * pad), cx = (q.x + q.w / 2) * P.w, cy = (q.y + q.h / 2) * P.h;
  Object.assign(el.style, {left: cx - w / 2 + 'px', top: cy - h / 2 + 'px', width: w + 'px', height: h + 'px'});
}
export function initQrHit(): void {
  const el = $('hit-qr');
  let drag: {id: number; x: number; y: number; c: Pt; moved: boolean} | null = null;
  el.addEventListener('pointerdown', e => {
    const c = qrCenter(); if (e.button > 0 || !c) return;
    e.preventDefault(); e.stopPropagation(); el.focus({preventScroll: true}); el.setPointerCapture(e.pointerId);
    drag = {id: e.pointerId, x: e.clientX, y: e.clientY, c, moved: false}; el.classList.add('dragging');
  });
  el.addEventListener('pointermove', e => {
    if (!drag || drag.id !== e.pointerId) return;
    if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 3) drag.moved = true;
    if (!drag.moved) return;
    const P = ui.posterCss, p = {x: drag.c.x + (e.clientX - drag.x) / P.w, y: drag.c.y + (e.clientY - drag.y) / P.h}, q = qrInfo.v; if (!q) return;
    const c = {x: clamp(p.x, q.lo.x, q.hi.x), y: clamp(p.y, q.lo.y, q.hi.y)}, s = e.altKey || !magnetOn() ? undefined : snapSlot(c);   // Alt maintenu : sans aimantation
    if (!s) {   // hors des emplacements du gabarit : guides magnétiques (#166)
      const g = snapDrag({x1: c.x - q.w / 2, y1: c.y - q.h / 2, x2: c.x + q.w / 2, y2: c.y + q.h / 2}, {skip: j => j.kind === 'qr', altKey: e.altKey});
      c.x = clamp(c.x + g.dx, q.lo.x, q.hi.x); c.y = clamp(c.y + g.dy, q.lo.y, q.hi.y);
    } else clearGuides();
    placeQr(c, s);
  });
  const end = (e: PointerEvent) => {
    if (!drag || drag.id !== e.pointerId) return;
    const moved = drag.moved; drag = null; el.classList.remove('dragging'); clearGuides();
    if (moved) saveState();   // une étape d'historique par geste (enregistrement différé de 300 ms)
  };
  el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
  // Clavier : flèches = 1 % de l'affiche (Maj : 5 %), sans aimantation ; Origine = retour à un emplacement ; Échap = sortie
  el.addEventListener('keydown', e => {
    const d = ({ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1]} as Record<string, number[]>)[e.key], c = qrCenter();
    if (d && c) { const s = e.shiftKey ? 0.05 : 0.01; placeQr({x: c.x + d[0] * s, y: c.y + d[1] * s}); saveState(); }
    else if (e.key === 'Home') { update(x => { x.qr.free = null; }); scheduleOver(); saveState(); }
    else if (e.key === 'Escape') el.blur();
    else return;
    e.preventDefault();
  });
  on('qr:placed', placeQrHit);
}
