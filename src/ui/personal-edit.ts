/* City Map Studio — Retouche sur la carte des « Mes ajouts » : l'élément choisi dans la liste (zone, flèche, mot) montre des poignées de 44 px ;
 * glisser une poignée déplace un sommet (zone) ou une extrémité (flèche) ; glisser le corps déplace l'élément entier ; toucher un autre ajout le
 * sélectionne, toucher à côté referme la retouche. Suppr retire l'élément, les flèches du clavier le décalent (Maj : plus loin), Échap termine.
 * Un geste = un seul changement enregistré (« Annuler » le défait d'un coup) ; tout reste en latitudes et longitudes.
 * Chargé à la demande (import() à la première sélection), comme src/ui/sketch.ts. */
import {$, toast} from '../core/dom.js';
import {effect} from '@preact/signals-core';
import {on} from '../core/events.js';
import {doc, ui} from '../core/doc/state.js';
import {update} from '../core/doc/store.js';
import {project, unproject} from '../core/geo/geo.js';
import {saveState} from '../storage/documents.js';
import {setFraming} from './sheet.js';
import {editIntent} from './edit-intent.js';
import {redrawAll} from '../view/preview.js';
import {selected, editActive, type Selected} from './personal-select.js';
import {sketching} from './sketch.js';

type Px = {x: number; y: number};
type LL = {lat: number; lon: number};
const HANDLE = 22, MAX_HANDLES = 40, NUDGE = 4;
let hit: HTMLDivElement | null = null, cv: HTMLCanvasElement | null = null, bar: HTMLDivElement | null = null, wired = false, active = false;
/** Geste en cours : poignée tirée (`h`, rang du sommet ou 0/1 d'une flèche), ou corps entier (`h` = -1) */
let drag: {h: number; from: Px; now: Px} | null = null;

const frame = () => ({x: 0, y: 0, w: ui.slotCss.w, h: ui.slotCss.h});
const px = (ll: LL | readonly [number, number]): Px => { const [la, lo] = Array.isArray(ll) ? ll : [(ll as LL).lat, (ll as LL).lon]; return project(la as number, lo as number, frame(), doc.places); };
const toLL = (p: Px): LL => { const l = unproject(p.x, p.y, frame(), doc.places); return {lat: l.lat, lon: l.lon}; };
const local = (e: PointerEvent): Px => { const b = hit!.getBoundingClientRect(); return {x: e.clientX - b.left, y: e.clientY - b.top}; };
const dist = (a: Px, b: Px) => Math.hypot(a.x - b.x, a.y - b.y);

/** Points de l'élément en pixels : sommets d'une zone, extrémités d'une flèche, ancrage d'un mot */
function points(s: Selected): Px[] {
  if (s.k === 'zones') return (doc.places.zones[s.i]?.pts ?? []).map(px);
  const n = doc.places.notes[s.i]; if (!n) return [];
  return n.kind === 'arrow' && n.b ? [px(n.a), px(n.b)] : [px(n.a)];
}
const inPoly = (p: Px, q: Px[]) => { let c = false; for (let i = 0, j = q.length - 1; i < q.length; j = i++) if ((q[i]!.y > p.y) !== (q[j]!.y > p.y) && p.x < (q[j]!.x - q[i]!.x) * (p.y - q[i]!.y) / (q[j]!.y - q[i]!.y) + q[i]!.x) c = !c; return c; };
const segDist = (p: Px, a: Px, b: Px) => { const dx = b.x - a.x, dy = b.y - a.y, l = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l)); return dist(p, {x: a.x + t * dx, y: a.y + t * dy}); };
/** Un point touche-t-il le corps de l'élément ? */
function onBody(s: Selected, p: Px): boolean {
  const q = points(s); if (!q.length) return false;
  if (s.k === 'zones') return q.length >= 3 && (inPoly(p, q) || q.some((a, i) => segDist(p, a, q[(i + 1) % q.length]!) < HANDLE / 2));
  return q.length === 2 ? segDist(p, q[0]!, q[1]!) < HANDLE : Math.abs(p.x - q[0]!.x) < 56 && Math.abs(p.y - q[0]!.y) < 20;
}
/** Rangs des sommets qui portent une poignée (tous, ou un sur k pour un long contour) */
function handleIdx(n: number): number[] { const k = Math.ceil(n / MAX_HANDLES); return Array.from({length: n}, (_, i) => i).filter(i => i % k === 0); }
/** Élément touché hors de la sélection, le plus haut d'abord */
function pick(p: Px): Selected | null {
  for (let i = doc.places.notes.length - 1; i >= 0; i--) { const s: Selected = {k: 'notes', i}; if (!doc.places.notes[i]!.hidden && onBody(s, p)) return s; }
  for (let i = doc.places.zones.length - 1; i >= 0; i--) { const s: Selected = {k: 'zones', i}; if (!doc.places.zones[i]!.hidden && onBody(s, p)) return s; }
  return null;
}

function build() {
  if (hit) return;
  hit = document.createElement('div'); hit.id = 'hit-personal'; hit.tabIndex = 0; hit.setAttribute('role', 'application'); hit.hidden = true;
  Object.assign(hit.style, {position: 'absolute', zIndex: '6', touchAction: 'none', cursor: 'default', outline: '1.5px dashed var(--acc2)'});
  cv = document.createElement('canvas'); cv.setAttribute('aria-hidden', 'true'); Object.assign(cv.style, {position: 'absolute', inset: '0', width: '100%', height: '100%', pointerEvents: 'none'});
  hit.appendChild(cv); $('poster').appendChild(hit);
  bar = document.createElement('div'); bar.className = 'intentbar drawbar'; bar.id = 'personal-bar'; bar.hidden = true;
  const box = document.createElement('div'); box.className = 'dbtns';
  const msg = document.createElement('span'); msg.id = 'personal-hint'; msg.setAttribute('role', 'status'); msg.textContent = 'Touchez un ajout pour le choisir, glissez une poignée ou l’ajout ; Suppr le retire, Échap termine';
  const done = document.createElement('button'); done.type = 'button'; done.className = 'btn sm'; done.id = 'personal-done'; done.textContent = 'Terminer'; done.addEventListener('click', () => stopEdit());
  box.append(msg, done); bar.appendChild(box);
  const foot = document.querySelector('.foot')!; foot.insertBefore(bar, foot.querySelector('.actbar'));
  wire();
}
function place() {
  if (!hit || !active) return;
  const s = ui.slotCss; if (!s || !(s.w > 0)) return;
  Object.assign(hit.style, {left: s.x + 'px', top: s.y + 'px', width: s.w + 'px', height: s.h + 'px'});
  const d = ui.dpr || 1; if (cv!.width !== Math.round(s.w * d)) { cv!.width = Math.round(s.w * d); cv!.height = Math.round(s.h * d); }
  paint();
}
/** Contour de l'élément choisi et poignées (le geste en cours est prévisualisé ici, sans toucher au document) */
function paint() {
  const c = cv!.getContext('2d')!, d = ui.dpr || 1, s = selected.value; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cv!.width, cv!.height);
  if (!s) return;
  const q = moved(s); if (!q.length) return;
  const acc = getComputedStyle(document.documentElement).getPropertyValue('--acc').trim() || '#c5a059';
  c.setTransform(d, 0, 0, d, 0, 0); c.strokeStyle = acc; c.fillStyle = '#fff'; c.lineWidth = 2; c.lineJoin = c.lineCap = 'round'; c.setLineDash([6, 4]);
  if (s.k === 'zones') { c.beginPath(); q.forEach((p, i) => i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y)); c.closePath(); c.stroke(); }
  else if (q.length === 2) { c.beginPath(); c.moveTo(q[0]!.x, q[0]!.y); c.lineTo(q[1]!.x, q[1]!.y); c.stroke(); }
  else { c.strokeRect(q[0]!.x - 56, q[0]!.y - 16, 112, 32); }
  c.setLineDash([]);
  const idx = s.k === 'zones' ? handleIdx(q.length) : q.map((_, i) => i);
  for (const i of idx) { c.beginPath(); c.arc(q[i]!.x, q[i]!.y, 7, 0, Math.PI * 2); c.fill(); c.stroke(); }
}
/** Points de l'élément avec le geste en cours appliqué */
function moved(s: Selected): Px[] {
  const q = points(s); if (!drag) return q;
  const dx = drag.now.x - drag.from.x, dy = drag.now.y - drag.from.y;
  return q.map((p, i) => drag!.h === -1 || drag!.h === i ? {x: p.x + dx, y: p.y + dy} : p);
}
/** Enregistre le geste : un seul changement */
function commit(s: Selected, q: Px[]) {
  const ll = q.map(toLL);
  update(d => {
    if (s.k === 'zones') { const z = d.places.zones[s.i]; if (z) z.pts = ll.map(l => [l.lat, l.lon] as [number, number]); }
    else { const n = d.places.notes[s.i]; if (n) { n.a = ll[0]!; if (n.kind === 'arrow' && ll[1]) n.b = ll[1]; } }
  });
  redrawAll(); saveState();
}
function remove(s: Selected) {
  update(d => { (d.places[s.k] as unknown[]) = d.places[s.k].filter((_, j) => j !== s.i); });
  stopEdit(); selected.value = null; redrawAll(); saveState(); toast('Ajout retiré · « Annuler » pour le remettre');
}

function wire() {
  if (wired) return; wired = true;
  const el = hit!; let id = -1;
  el.addEventListener('pointerdown', e => {
    if (e.button > 0 || id >= 0) return;
    e.preventDefault(); e.stopPropagation(); el.focus({preventScroll: true});
    const p = local(e), s = selected.value;
    let h = -2;
    if (s) {
      const q = points(s), idx = s.k === 'zones' ? handleIdx(q.length) : q.map((_, i) => i);
      const best = idx.map(i => ({i, d: dist(p, q[i]!)})).filter(o => o.d <= HANDLE).sort((a, b) => a.d - b.d)[0];
      if (best) h = best.i;
    }
    if (h === -2) {   // hors des poignées : l'ajout le plus haut sous le doigt est choisi (et déplacé s'il glisse) ; à côté, la sélection se vide
      const o = pick(p); selected.value = o; if (!o) { paint(); return; }
      h = -1;
    }
    try { el.setPointerCapture(e.pointerId); } catch { /* geste simulé par les essais */ }
    id = e.pointerId; drag = {h, from: p, now: p};
  });
  el.addEventListener('pointermove', e => { if (e.pointerId !== id || !drag) return; drag.now = local(e); paint(); });
  const end = (e: PointerEvent) => {
    if (e.pointerId !== id || !drag) return;
    id = -1; const s = selected.value; drag.now = local(e);
    const far = dist(drag.from, drag.now) >= 3; const q = s ? moved(s) : []; drag = null;
    if (e.type === 'pointerup' && s && far) commit(s, q);
    paint();
  };
  el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
  el.addEventListener('keydown', e => {
    const s = selected.value;
    if (e.key === 'Escape') { stopEdit(); e.preventDefault(); return; }
    if (!s) return;
    const step = (e.shiftKey ? 5 : 1) * NUDGE, dir: Record<string, Px> = {ArrowLeft: {x: -step, y: 0}, ArrowRight: {x: step, y: 0}, ArrowUp: {x: 0, y: -step}, ArrowDown: {x: 0, y: step}};
    if (e.key === 'Delete' || e.key === 'Backspace') remove(s);
    else if (dir[e.key]) commit(s, points(s).map(p => ({x: p.x + dir[e.key]!.x, y: p.y + dir[e.key]!.y})));
    else return;
    e.preventDefault();
  });
  effect(() => { selected.value; if (active) place(); });   // la sélection change : poignées et contour suivent
  on('over:drawn', place); on('layout:changed', place);
  on('framing:changed', v => { if (!v && active) stopEdit(false); });
}

/** Ouvre la retouche sur la carte pour l'élément sélectionné */
export function startEdit() {
  if (doc.kind === 'illustration' || sketching()) return;
  build(); active = true; editActive.value = true; drag = null;
  editIntent.open('map'); hit!.hidden = false; bar!.hidden = false; $('slot').style.pointerEvents = 'none';
  hit!.setAttribute('aria-label', 'Retoucher les ajouts : toucher pour choisir, glisser une poignée ou l’élément, flèches du clavier pour le décaler, Suppr pour le retirer, Échap pour terminer.');
  place(); hit!.focus({preventScroll: true});
}
export function stopEdit(leave = true) {
  if (!active) return;
  active = false; editActive.value = false; drag = null;
  if (hit) hit.hidden = true; if (bar) bar.hidden = true; $('slot').style.pointerEvents = '';
  if (leave && ui.framing) setFraming(false);
}
/** Toucher `e` (coordonnées écran), en Modification : choisit l'ajout touché (le plus haut) et ouvre sa retouche ; faux si aucun ajout n'est là */
export function pickAt(e: PointerEvent): boolean {
  if (doc.kind === 'illustration' || sketching() || !(doc.places.zones.length || doc.places.notes.length)) return false;
  const P = $('poster').getBoundingClientRect(), s = ui.slotCss, p = {x: e.clientX - P.left - s.x, y: e.clientY - P.top - s.y};
  if (!(s.w > 0) || p.x < 0 || p.y < 0 || p.x > s.w || p.y > s.h) return false;
  const o = pick(p); if (!o) return false;
  selected.value = o; startEdit(); return true;
}
/** Rafraîchit les poignées (la sélection a changé) */
export const refreshEdit = () => { if (active) place(); };
export const editing = () => active;
