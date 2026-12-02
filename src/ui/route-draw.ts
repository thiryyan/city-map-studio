/* City Map Studio — Tracé manuel (Horizon 5, lot 2, #167) : choix « Tracé » de « Que déplacer ? » (src/ui/edit-intent.ts). Chargé à la demande
 * (import() à la première entrée dans ce choix). Toucher ajoute un point, glisser un point le déplace, appui long le retire, « Terminer » sort.
 * Les points sont des latitudes et longitudes (jamais des pixels) : le tracé survit au changement de format et d'orientation.
 *
 * Gestes : une zone de prise `#hit-draw` couvre la carte et la rend inerte (CSS `#app[data-intent=draw] #slot`). Un doigt posé sur un point le saisit ;
 * un doigt posé ailleurs cadre la carte (glisser) ou ajoute un point (simple toucher) ; deux doigts pincent pour zoomer, sans jamais ajouter de point.
 * Les points saisis sont repérés par des poignées (éléments DOM inertes : la zone de prise fait seule le test de proximité).
 * Un tracé importé (GPX, IA) n'est remplacé qu'après confirmation (D11). Un seul point ne fait pas un itinéraire : il reste un brouillon local
 * tant que le deuxième n'est pas posé (le schéma exige deux points). */
import {$, toast} from '../core/dom.js';
import {on} from '../core/events.js';
import {doc, ui} from '../core/doc/state.js';
import {update} from '../core/doc/store.js';
import {clamp, imerc, merc, project, unproject, worldSize} from '../core/geo/geo.js';
import {renderMap, scheduleOver} from '../core/port.js';
import {DRAWN_MAX, hitVertex, insertIndex, toPt, withMoved, withoutPoint, withPoint, type LatLng, type Px} from '../core/route-draw.js';
import {saveState} from '../storage/documents.js';

/** Rayon de saisie d'un point (px) : 22 px, soit une cible de 44 px au doigt */
const GRAB = 22, LONG_PRESS_MS = 600, MOVE_SLOP = 6, NEAR_SEGMENT = 14;

let active = false, wired = false, done: () => void = () => {}, smooth = false, pendingReplace = false;
/** Premier point posé, avant que le deuxième ne crée l'itinéraire */
let draft: LatLng | null = null;
let handles: HTMLElement[] = [];

const hit = () => $('hit-draw');
const route = () => doc.places.route;
const points = (): LatLng[] => { const r = route(); return r && r.mode === 'drawn' ? (r.pts as LatLng[]) : draft ? [draft] : []; };
/** Rectangle de la carte, en pixels CSS de la zone de prise (même repère que le canevas vectoriel) */
const frame = () => ({x: 0, y: 0, w: ui.slotCss.w, h: ui.slotCss.h});
const toPx = (p: LatLng): Px => project(p[0], p[1], frame(), doc.places);
const local = (e: PointerEvent): Px => { const b = hit().getBoundingClientRect(); return {x: e.clientX - b.left, y: e.clientY - b.top}; };

/** Écrit les points : deux ou plus forment l'itinéraire dessiné, un seul reste un brouillon, aucun retire l'itinéraire dessiné */
function setPoints(pts: LatLng[]): void {
  update(d => {
    if (pts.length >= 2) d.places.route = {name: d.places.route?.mode === 'drawn' ? d.places.route.name : '', pts, show: true, mode: 'drawn', smooth, wpts: undefined};
    else if (d.places.route?.mode === 'drawn') d.places.route = null;
  });
  draft = pts.length === 1 ? pts[0] : null;
  scheduleOver(); paint();
}

// ---------- Poignées ----------
function paint(): void {
  const el = hit(), pts = active && !pendingReplace ? points() : [];
  while (handles.length > pts.length) handles.pop()!.remove();
  while (handles.length < pts.length) { const h = document.createElement('div'); h.className = 'dhandle'; h.setAttribute('aria-hidden', 'true'); el.appendChild(h); handles.push(h); }
  pts.forEach((p, i) => {
    const q = toPx(p), h = handles[i];
    h.style.left = q.x + 'px'; h.style.top = q.y + 'px';
  });
  const n = pts.length;
  el.setAttribute('aria-label', `Tracé : ${n} point${n > 1 ? 's' : ''}. Entrée : ajouter un point au centre de la carte. Retour arrière : retirer le dernier. Échap : terminer.`);
  $('draw-straight').setAttribute('aria-pressed', String(!smooth)); $('draw-smooth').setAttribute('aria-pressed', String(smooth));
  $('draw-confirm').hidden = !pendingReplace; $('draw-tools').hidden = pendingReplace;
}
/** La zone de prise suit la carte (position et taille de la zone de la carte dans l'affiche) */
function place(): void {
  const el = hit(), s = ui.slotCss;
  el.hidden = !active || !s || !(s.w > 0);
  if (el.hidden) return;
  Object.assign(el.style, {left: s.x + 'px', top: s.y + 'px', width: s.w + 'px', height: s.h + 'px'});
  paint();
}

// ---------- Gestes ----------
type VertexGesture = {kind: 'vertex'; id: number; i: number; start: Px; moved: boolean; timer: number; removed: boolean};
type Gesture = VertexGesture | {kind: 'map'; id: number; start: Px; last: Px; moved: boolean};
function wire(): void {
  if (wired) return; wired = true;
  const el = hit(), fingers = new Map<number, Px>();
  let g: Gesture | null = null, pinch: {d: number; z: number; mid?: {x: number; y: number}} | null = null;
  const drop = () => { if (g?.kind === 'vertex') clearTimeout(g.timer); g = null; };
  el.addEventListener('pointerdown', e => {
    if (e.button > 0 || pendingReplace) return;
    e.preventDefault(); el.focus({preventScroll: true});
    try { el.setPointerCapture(e.pointerId); } catch { /* geste simulé par les essais : aucun pointeur réel à capturer */ }
    fingers.set(e.pointerId, {x: e.clientX, y: e.clientY});
    if (fingers.size === 2) {   // pincement : le geste en cours est abandonné, aucun point n'est ajouté ni déplacé
      drop(); const [a, b] = [...fingers.values()]; pinch = {d: Math.hypot(a.x - b.x, a.y - b.y), z: doc.places.zoom, mid: {x: (a.x + b.x) / 2, y: (a.y + b.y) / 2}}; return;
    }
    if (fingers.size > 2) return;
    const p = local(e), pts = points().map(toPx), i = hitVertex(p, pts, GRAB);
    if (i >= 0) {
      const v: VertexGesture = {kind: 'vertex', id: e.pointerId, i, start: p, moved: false, removed: false,
        timer: window.setTimeout(() => {   // appui long immobile : le point est retiré
          if (g !== v || v.moved) return;
          v.removed = true; navigator.vibrate?.(15); setPoints(withoutPoint(points(), v.i)); saveState();
        }, LONG_PRESS_MS)};
      g = v; el.classList.add('dragging');
    } else g = {kind: 'map', id: e.pointerId, start: p, last: p, moved: false};
  });
  el.addEventListener('pointermove', e => {
    if (!fingers.has(e.pointerId)) return; fingers.set(e.pointerId, {x: e.clientX, y: e.clientY});
    if (fingers.size === 2 && pinch) {
      const [a, b] = [...fingers.values()], d = Math.hypot(a.x - b.x, a.y - b.y);
      const mid = {x: (a.x + b.x) / 2, y: (a.y + b.y) / 2}, S = worldSize(ui.slotCss.w, doc.places.zoom);
      if (pinch.d > 0) update(s => {
        s.places.zoom = clamp(pinch!.z + Math.log2(d / pinch!.d), 10, 18);
        if (pinch!.mid) s.places.center = {lon: doc.places.center.lon - (mid.x - pinch!.mid.x) / S * 360, lat: imerc(merc(doc.places.center.lat) + (mid.y - pinch!.mid.y) * 2 * Math.PI / S)};   // deux doigts : cadrer
        pinch!.mid = mid;
      });
      renderMap(true); paint(); return;
    }
    if (!g || g.id !== e.pointerId) return;
    const p = local(e);
    if (!g.moved && Math.hypot(p.x - g.start.x, p.y - g.start.y) > MOVE_SLOP) { g.moved = true; if (g.kind === 'vertex') clearTimeout(g.timer); }
    if (!g.moved) return;
    if (g.kind === 'vertex') {
      if (g.removed) return;
      const ll = unproject(p.x, p.y, frame(), doc.places);
      setPoints(withMoved(points(), g.i, toPt(ll.lat, ll.lon)));
    }
    // Un doigt posé hors d'un point ne cadre plus la carte : le tracé ne doit pas entraîner les repères avec lui ; « Carte » ou deux doigts cadrent
  });
  const end = (e: PointerEvent) => {
    if (!fingers.delete(e.pointerId)) return;
    if (fingers.size < 2) pinch = null;
    const cur = g; el.classList.remove('dragging');
    if (cur && cur.id === e.pointerId) {
      if (cur.kind === 'vertex') { clearTimeout(cur.timer); if (cur.moved || cur.removed) saveState(); }
      else if (!cur.moved && e.type === 'pointerup') addAt(cur.start);   // simple toucher : un point de plus
    }
    g = null; if (fingers.size === 0) { renderMap(true); paint(); }
  };
  el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
  // Clavier : Entrée pose un point au centre de la carte, Retour arrière retire le dernier, Échap termine
  el.addEventListener('keydown', e => {
    if (e.key === 'Enter') addAt({x: ui.slotCss.w / 2, y: ui.slotCss.h / 2});
    else if (e.key === 'Backspace' || e.key === 'Delete') { const p = points(); if (p.length) { setPoints(withoutPoint(p, p.length - 1)); saveState(); } }
    else if (e.key === 'Escape') { finish(); }
    else return;
    e.preventDefault();
  });
  // Boutons de la barre
  const setSmooth = (v: boolean) => { smooth = v; const r = route(); if (r?.mode === 'drawn') { update(d => { d.places.route!.smooth = v; }); scheduleOver(); saveState(); } paint(); };
  $('draw-straight').addEventListener('click', () => setSmooth(false));
  $('draw-smooth').addEventListener('click', () => setSmooth(true));
  $('draw-done').addEventListener('click', finish);
  // Apparence du tracé (#167) : couleur, épaisseur, pointillés, comme dans le panneau Lieu (style.routeStyle) ; boutons créés ici (budget du balisage)
  const tools = $('draw-tools'), COLORS: [string, string][] = [['marker', 'Repère'], ['road-major', 'Rues'], ['frame', 'Filets']];
  const mk = (id: string, label: string, title: string, fn: () => void) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'btn sm'; b.id = id; b.textContent = label; b.title = title; b.addEventListener('click', fn); tools.insertBefore(b, $('draw-done')); return b; };
  const look = (f: (r: typeof doc.style.routeStyle) => void) => { update(d => f(d.style.routeStyle)); scheduleOver(); saveState(); sync(); };
  const bColor = mk('draw-color', '', 'Couleur du tracé', () => look(r => { r.color = COLORS[(COLORS.findIndex(c => c[0] === r.color) + 1) % COLORS.length][0] as typeof r.color; }));
  const bThin = mk('draw-thinner', '−', 'Tracé plus fin', () => look(r => { r.width = Math.max(0.5, r.width - 0.25); }));
  const bThick = mk('draw-thicker', '+', 'Tracé plus épais', () => look(r => { r.width = Math.min(3, r.width + 0.25); }));
  const bDash = mk('draw-dash', 'Pointillés', 'Tracé en pointillés', () => look(r => { r.dash = !r.dash; }));
  const sync = () => { const r = doc.style.routeStyle; bColor.textContent = 'Couleur : ' + (COLORS.find(c => c[0] === r.color)?.[1] ?? ''); bThin.disabled = r.width <= 0.5; bThick.disabled = r.width >= 3; bDash.setAttribute('aria-pressed', String(!!r.dash)); bThin.title = `Tracé plus fin (× ${r.width})`; bThick.title = `Tracé plus épais (× ${r.width})`; };
  sync(); on('history:applied', sync);
  $('draw-replace').addEventListener('click', () => { pendingReplace = false; update(d => { d.places.route = null; }); draft = null; scheduleOver(); saveState(); paint(); });
  $('draw-keep').addEventListener('click', () => { pendingReplace = false; finish(); });
  on('over:drawn', () => { if (active) place(); });
  on('history:applied', () => { draft = null; if (active) { const r = route(); if (r?.mode === 'drawn') smooth = r.smooth; place(); } });   // annuler / rétablir : les poignées suivent
}
/** Ajoute un point en `p` (pixels de la carte) : en bout de tracé, ou entre deux points si le toucher tombe sur un segment */
function addAt(p: Px): void {
  const ll = unproject(p.x, p.y, frame(), doc.places), pts = points(), at = insertIndex(p, pts.map(toPx), NEAR_SEGMENT);
  const next = withPoint(pts, at, toPt(ll.lat, ll.lon));
  if (!next) { toast(`${DRAWN_MAX} points au plus sur un tracé`, true); return; }
  setPoints(next); saveState();
}
function finish(): void { done(); }

// ---------- Entrée et sortie ----------
/** Active ou désactive le choix « Tracé » ; `onDone` : appelé par « Terminer » (retour au choix Carte) */
export function setActive(on: boolean, onDone?: () => void): void {
  if (onDone) done = onDone;
  if (on === active) { if (on) place(); return; }
  wire(); active = on;
  if (on) {
    const r = route(); smooth = r?.mode === 'drawn' ? r.smooth : smooth; draft = null;
    pendingReplace = !!r && r.mode === 'gpx';   // un tracé importé : confirmation avant de le remplacer
  } else { pendingReplace = false; draft = null; }
  $('draw-bar').hidden = !on;
  place(); if (!on) paint();
}
export const isActive = (): boolean => active;
/** Pour les tests et la console : points du tracé en cours */
export const drawnPoints = (): LatLng[] => points();
