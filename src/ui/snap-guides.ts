/* City Map Studio — Guides magnétiques sur l'aperçu (Horizon 5, lot 1, #166).
 * Pendant un glissement de texte ou du code QR (de l'onde au lot 2), le bloc s'aimante aux lignes de snapTargets (src/core/snap.ts) et des
 * lignes fines les montrent sur une couche posée sur l'aperçu (#snap-guides) : hors du canevas, elles ne sont jamais exportées.
 * Tolérance : 6 px d'écran, convertis en fraction de l'affiche. Alt maintenu, ou un second doigt posé, désactive l'aimantation.
 * Vibration courte (8 ms) à chaque nouvelle accroche là où le navigateur le permet (Android), jamais sous prefers-reduced-motion. */
import {journalEntries} from '../core/journal.js';
import {snapBox, snapTargets, type FBox} from '../core/snap.js';
import type {JournalEntry} from '../core/ui-state.js';
import {doc, ui} from '../core/doc/state.js';
import {exportSpec} from '../core/geo/geo.js';
import {safeInset} from '../core/geo/safe-zone.js';

export const SNAP_PX = 6;
/** Aimants (guides, emplacements du gabarit, positions prédéfinies, bords de l'image) : facultatifs, réglage gardé sur l'appareil */
let magnet = (() => { try { return localStorage.getItem('cms:magnet') !== '0'; } catch (_) { return true; } })();
export const magnetOn = (): boolean => magnet;
export function setMagnet(v: boolean): void {
  magnet = v; try { localStorage.setItem('cms:magnet', v ? '1' : '0'); } catch (_) { /* stockage refusé */ }
  if (!v) clearGuides();
  const b = document.getElementById('btn-magnet'); if (b) { b.setAttribute('aria-pressed', String(v)); b.classList.toggle('on', v); }
}
let fingers = 0, lastKey = '';
const layer = () => document.getElementById('snap-guides');
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Aimante la boîte du bloc déplacé (fractions de l'affiche) ; rend le décalage à appliquer et montre les lignes retenues.
 *  `area` : zone du bloc (son centre est une cible) ; `skip` : éléments du journal qui appartiennent au bloc déplacé. */
export function snapDrag(box: FBox, o: {area?: {x: number; y: number; w: number; h: number} | null; skip: (e: JournalEntry) => boolean; altKey?: boolean; axis?: 'x'}): {dx: number; dy: number} {
  const cv = document.getElementById('cv-over') as HTMLCanvasElement | null, P = ui.posterCss;
  if (!cv || !P.w || !magnet || o.altKey || fingers > 1) { clearGuides(); return {dx: 0, dy: 0}; }
  const W = cv.width, H = cv.height, U = Math.min(W, H);
  const axes = snapTargets(journalEntries.value, {W, H, margin: U * doc.style.margin / 100, safe: safeInset(W, exportSpec().mm[0]), area: o.area, skip: o.skip});
  const s = snapBox(box, axes, {x: SNAP_PX / P.w, y: o.axis === 'x' ? 0 : SNAP_PX / P.h});
  show(s.gx, o.axis === 'x' ? null : s.gy);
  return {dx: s.dx, dy: o.axis === 'x' ? 0 : s.dy};
}

function show(gx: number | null, gy: number | null): void {
  const el = layer(); if (!el) return;
  const key = `${gx}|${gy}`; if (key === lastKey) return;
  const engaged = (gx !== null && !lastKey.startsWith(`${gx}|`)) || (gy !== null && !lastKey.endsWith(`|${gy}`));
  lastKey = key;
  el.replaceChildren(...[[gx, 'v'], [gy, 'h']].filter(([v]) => v !== null).map(([v, d]) => {
    const l = document.createElement('i'); l.className = 'snapline ' + d;
    if (d === 'v') l.style.left = (v as number) * 100 + '%'; else l.style.top = (v as number) * 100 + '%';
    return l;
  }));
  if (engaged && !reduced() && typeof navigator.vibrate === 'function') { try { navigator.vibrate(8); } catch (_) { /* refusé hors geste */ } }
}
/** Efface les lignes (fin du geste) */
export function clearGuides(): void { lastKey = ''; layer()?.replaceChildren(); }

/** Compte les doigts posés sur l'affiche : un second doigt désactive l'aimantation */
export function initSnapGuides(): void {
  const mb = document.getElementById('btn-magnet');
  if (mb) { setMagnet(magnet); mb.addEventListener('click', () => setMagnet(!magnet)); }
  const poster = document.getElementById('poster'); if (!poster) return;
  poster.addEventListener('pointerdown', e => { if (e.pointerType === 'touch') fingers++; }, true);
  const up = (e: PointerEvent) => { if (e.pointerType === 'touch') fingers = Math.max(0, fingers - 1); if (!fingers) clearGuides(); };
  addEventListener('pointerup', up, true); addEventListener('pointercancel', up, true);
}
