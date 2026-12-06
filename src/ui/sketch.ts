/* City Map Studio — Dessin sur la carte (#187, lots 20 et 21) : halo tracé au doigt, zone teintée dessinée, flèches et mots manuscrits.
 * Chargé à la demande (import() au premier usage). Ouvre la Modification, pose une zone de prise sur la carte (la carte devient inerte) et
 * une barre de consigne ; tout est enregistré en latitudes et longitudes (jamais en pixels) : le dessin suit le cadrage et le format.
 *   · halo, zone : un contour d'un seul geste, refermé, simplifié (Douglas-Peucker) ; la Modification se referme ensuite ;
 *   · flèche : glisser du départ vers la pointe (plusieurs flèches de suite) ; mot : toucher l'endroit du mot.
 * Clavier : Entrée pose une forme par défaut (cercle autour du repère, flèche vers le repère, mot au centre), Échap termine. */
import {$, toast} from '../core/dom.js';
import {on} from '../core/events.js';
import {doc, ui} from '../core/doc/state.js';
import {update} from '../core/doc/store.js';
import {project, unproject} from '../core/geo/geo.js';
import {scheduleOver} from '../core/port.js';
import {NOTES_MAX, OUTLINE_MAX, ZONES_MAX} from '../content/enums.js';
import {simplifyTo, type LatLng} from '../core/route-draw.js';
import {saveState} from '../storage/documents.js';
import {setFraming} from './sheet.js';
import {editIntent} from './edit-intent.js';
import {redrawAll} from '../view/preview.js';
import {selected, editActive} from './personal-select.js';

export type SketchKind = 'halo' | 'zone' | 'arrow' | 'word';
type Px = {x: number; y: number};
const HINTS: Record<SketchKind, string> = {
  halo: 'Tracez d’un seul geste le contour du halo autour du lieu',
  zone: 'Tracez d’un seul geste le contour de la zone à teinter',
  arrow: 'Glissez du départ de la flèche vers sa pointe',
  word: 'Touchez l’endroit où écrire le mot'};
/** Écart minimal entre deux points d'un contour (px), taille minimale d'un contour et d'une flèche (px) */
const STEP = 3, MIN_SHAPE = 24, MIN_ARROW = 16;

let kind: SketchKind | null = null, text = '', hit: HTMLDivElement | null = null, cv: HTMLCanvasElement | null = null, bar: HTMLDivElement | null = null;
let stroke: Px[] = [], wired = false;

const frame = () => ({x: 0, y: 0, w: ui.slotCss.w, h: ui.slotCss.h});
const toLL = (p: Px): LatLng => { const ll = unproject(p.x, p.y, frame(), doc.places); return [ll.lat, ll.lon]; };
const local = (e: PointerEvent): Px => { const b = hit!.getBoundingClientRect(); return {x: e.clientX - b.left, y: e.clientY - b.top}; };

/** Zone de prise (sur la carte), canevas du geste en cours, barre de consigne : créés une fois */
function build() {
  if (hit) return;
  hit = document.createElement('div'); hit.id = 'hit-sketch'; hit.tabIndex = 0; hit.setAttribute('role', 'application'); hit.hidden = true;
  Object.assign(hit.style, {position: 'absolute', zIndex: '6', touchAction: 'none', cursor: 'crosshair', outline: '1.5px dashed var(--acc2)'});
  cv = document.createElement('canvas'); cv.setAttribute('aria-hidden', 'true'); Object.assign(cv.style, {position: 'absolute', inset: '0', width: '100%', height: '100%', pointerEvents: 'none'});
  hit.appendChild(cv); $('poster').appendChild(hit);
  bar = document.createElement('div'); bar.className = 'intentbar drawbar'; bar.id = 'sketch-bar'; bar.hidden = true;
  const box = document.createElement('div'); box.className = 'dbtns';
  const msg = document.createElement('span'); msg.id = 'sketch-hint'; msg.setAttribute('role', 'status');
  const done = document.createElement('button'); done.type = 'button'; done.className = 'btn sm'; done.id = 'sketch-done'; done.textContent = 'Terminer'; done.addEventListener('click', () => stopSketch());
  box.append(msg, done); bar.appendChild(box);
  const foot = document.querySelector('.foot')!; foot.insertBefore(bar, foot.querySelector('.actbar'));
  wire();
}
/** La zone de prise suit le cadre de la carte */
function place() {
  if (!hit || !kind) return;
  const s = ui.slotCss; if (!s || !(s.w > 0)) return;
  Object.assign(hit.style, {left: s.x + 'px', top: s.y + 'px', width: s.w + 'px', height: s.h + 'px'});
  const d = ui.dpr || 1; if (cv!.width !== Math.round(s.w * d)) { cv!.width = Math.round(s.w * d); cv!.height = Math.round(s.h * d); }
  paint();
}
/** Geste en cours (contour ou flèche), à la couleur d'accent */
function paint() {
  const c = cv!.getContext('2d')!, d = ui.dpr || 1; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cv!.width, cv!.height);
  if (stroke.length < 2) return;
  c.setTransform(d, 0, 0, d, 0, 0); c.strokeStyle = getComputedStyle(document.documentElement).getPropertyValue('--acc').trim() || '#c5a059';
  c.lineWidth = 2.5; c.lineJoin = c.lineCap = 'round'; c.setLineDash(kind === 'arrow' ? [] : [6, 4]);
  c.beginPath(); stroke.forEach((p, i) => i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y)); c.stroke();
}

// ---------- Ce que le geste enregistre ----------
function commitOutline(pts: LatLng[]) {
  const s = simplifyTo(pts, OUTLINE_MAX, 0.000005) ?? pts.slice(0, OUTLINE_MAX);
  if (s.length < 3) return false;
  if (kind === 'halo') { update(d => { d.places.haloPts = s; d.style.halo.shape = 'drawn'; d.style.effects.halo = true; }); toast('Halo tracé · « Annuler » pour revenir au précédent'); }
  else {
    if ((doc.places.zones || []).length >= ZONES_MAX) { toast(`${ZONES_MAX} zones au plus : retirez-en une d'abord`, true); return false; }
    update(d => { d.places.zones = [...(d.places.zones || []), {pts: s, name: ''}]; }); selected.value = {k: 'zones', i: doc.places.zones.length - 1}; toast('Zone teintée ajoutée');
  }
  redrawAll(); saveState(); return true;
}
function addNote(n: {kind: 'arrow' | 'word'; a: Px; b?: Px}) {
  if ((doc.places.notes || []).length >= NOTES_MAX) { toast(`${NOTES_MAX} annotations au plus`, true); return false; }
  const ll = (p: Px) => { const [lat, lon] = toLL(p); return {lat, lon}; };
  update(d => { d.places.notes = [...(d.places.notes || []), {kind: n.kind, a: ll(n.a), b: n.b ? ll(n.b) : undefined, text: n.kind === 'word' ? text : ''}]; });
  selected.value = {k: 'notes', i: doc.places.notes.length - 1};
  scheduleOver(); saveState(); return true;
}
/** Forme par défaut (clavier) : cercle autour du repère, flèche vers le repère, mot au centre de la carte */
function byKeyboard() {
  const f = frame(), m = project(doc.places.marker.lat, doc.places.marker.lon, f, doc.places), R = Math.min(f.w, f.h) * 0.2;
  if (kind === 'halo' || kind === 'zone') { if (commitOutline(Array.from({length: 24}, (_, i) => toLL({x: m.x + R * Math.cos(i / 24 * 2 * Math.PI), y: m.y + R * Math.sin(i / 24 * 2 * Math.PI)})))) stopSketch(); }
  else if (kind === 'arrow') addNote({kind: 'arrow', a: {x: m.x - R, y: m.y - R}, b: {x: m.x - R * 0.25, y: m.y - R * 0.25}});
  else if (addNote({kind: 'word', a: {x: f.w / 2, y: f.h / 2}})) stopSketch();
}

// ---------- Gestes ----------
function wire() {
  if (wired) return; wired = true;
  const el = hit!; let id = -1, start: Px | null = null;
  el.addEventListener('pointerdown', e => {
    if (e.button > 0 || id >= 0) return;
    e.preventDefault(); e.stopPropagation(); el.focus({preventScroll: true});
    try { el.setPointerCapture(e.pointerId); } catch { /* geste simulé par les essais */ }
    id = e.pointerId; start = local(e); stroke = [start];
  });
  el.addEventListener('pointermove', e => {
    if (e.pointerId !== id || !start) return;
    const p = local(e);
    if (kind === 'arrow') stroke = [start, p];
    else if (kind !== 'word') { const l = stroke[stroke.length - 1]!; if (Math.hypot(p.x - l.x, p.y - l.y) >= STEP) stroke.push(p); }
    paint();
  });
  const end = (e: PointerEvent) => {
    if (e.pointerId !== id) return;
    id = -1; const p = local(e), pts = stroke, s = start!; stroke = []; start = null; paint();
    if (e.type !== 'pointerup') return;
    if (kind === 'word') { if (addNote({kind: 'word', a: p})) stopSketch(); return; }
    if (kind === 'arrow') { if (Math.hypot(p.x - s.x, p.y - s.y) >= MIN_ARROW) addNote({kind: 'arrow', a: s, b: p}); return; }
    const xs = pts.map(q => q.x), ys = pts.map(q => q.y);
    if (pts.length < 6 || Math.max(...xs) - Math.min(...xs) < MIN_SHAPE || Math.max(...ys) - Math.min(...ys) < MIN_SHAPE) { toast('Contour trop petit : tracez un tour plus large', true); return; }
    if (commitOutline(pts.map(toLL))) stopSketch();
  };
  el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
  el.addEventListener('keydown', e => {
    if (e.key === 'Enter') byKeyboard(); else if (e.key === 'Escape') stopSketch(); else return;
    e.preventDefault();
  });
  on('over:drawn', place); on('layout:changed', place);
  on('framing:changed', v => { if (!v && kind) stopSketch(false); });
}

// ---------- Entrée et sortie ----------
/** Ouvre le dessin : `word` porte le mot à écrire */
export function startSketch(k: SketchKind, word = '') {
  if (doc.kind === 'illustration') return;
  if (editActive.value) void import('./personal-edit.js').then(m => m.stopEdit(false));   // la retouche cède la place au dessin
  build(); kind = k; text = word.trim().slice(0, 40); stroke = [];
  editIntent.open('map');
  hit!.hidden = false; bar!.hidden = false; $('slot').style.pointerEvents = 'none';
  hit!.setAttribute('aria-label', HINTS[k] + '. Entrée : ' + (k === 'arrow' ? 'une flèche vers le repère' : k === 'word' ? 'le mot au centre de la carte' : 'un cercle autour du repère') + '. Échap : terminer.');
  $('sketch-hint').textContent = HINTS[k];
  place(); hit!.focus({preventScroll: true}); toast(HINTS[k], false, undefined, 3500);
}
/** Referme le dessin ; `leave` : quitte aussi la Modification (sinon elle se referme d'elle-même) */
export function stopSketch(leave = true) {
  if (!kind) return;
  kind = null; stroke = [];
  if (hit) hit.hidden = true; if (bar) bar.hidden = true; $('slot').style.pointerEvents = '';
  if (leave && ui.framing) setFraming(false);
}
export const sketching = () => kind;
