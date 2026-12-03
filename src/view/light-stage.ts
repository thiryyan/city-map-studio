/* City Map Studio — Scène de la lumière (H5, #169, bloc B) : l'affiche éclairée, ses commandes, son repli.
 * Chargé à la demande (import()), précaché. Utilisée par la fenêtre « Lumière » de l'atelier et par le Présentoir (#view=gift). */
import {h, pressed, setStatus} from '../core/dom.js';
import {exportSpec} from '../core/geo/geo.js';
import {perf} from '../core/perf.js';
import {BACKGROUNDS, EFFECTS, type LightEffect, type LightLayers, buildLightLayers, freeLayers} from './light-layers.js';
import {type LightState, LightGL} from './light-gl.js';
import {LightCss} from './light-css.js';
import {REST, bindInput, hasSensor, needsSensorPermission, reducedMotion} from './light-input.js';
import {needConsent} from '../services/consent.js';
import {ui} from '../core/doc/state.js';

export type Stage = {
  readonly el: HTMLElement; mode: 'webgl' | 'css'; readonly layers: LightLayers; readonly state: LightState;
  set(fx: LightEffect, on: boolean): void; setNight(t: number): void; setWall(i: number): void; enableSensor(): Promise<boolean>; recalibrate(): void; dispose(): void;
};
const fxAll = (L: LightLayers): Record<LightEffect, boolean> => ({lights: L.available.has('lights'), night: L.available.has('night'), foil: L.available.has('foil'), water: L.available.has('water')});
const forceCss = () => { try { return new URLSearchParams(location.search).get('lumiere') === 'css'; } catch { return false; } };

/** Monte la scène dans `host` : un cadre à la proportion de l'affiche sur le fond choisi, le palier WebGL (ou CSS en repli) et les commandes */
export function mountStage(host: HTMLElement, L: LightLayers, wall = 0): Stage {
  const state: LightState = {...REST, night: 0, fx: fxAll(L)}, target = {...REST};
  const frame = h('div', {className: 'light-poster'}); frame.style.setProperty('--ar', String(L.W / L.H));
  host.append(frame); host.style.backgroundColor = BACKGROUNDS[wall].color;
  let gl: LightGL | null = null, css: LightCss | null = null, raf = 0, disposed = false, mode: 'webgl' | 'css' = 'css';
  const still = reducedMotion();
  const useCss = () => { gl?.dispose(); gl = null; frame.querySelectorAll('canvas').forEach(c => c.remove()); css ??= new LightCss(L); frame.append(css.root); mode = 'css'; st.mode = 'css'; frame.dataset.mode = 'css'; draw(); };
  try {
    if (forceCss()) throw new Error('palier CSS demandé');
    const cv = h('canvas', {className: 'light-cv', width: L.W, height: L.H}); cv.setAttribute('aria-hidden', 'true');
    gl = new LightGL(cv, L, () => { if (!disposed) useCss(); }); gl.setStill(still); gl.resize(L.W, L.H); frame.append(cv); mode = 'webgl';
  } catch { gl = null; css = new LightCss(L); frame.append(css.root); mode = 'css'; }
  frame.dataset.mode = mode;
  const t0 = performance.now();
  function draw() { const t = still ? 0 : (performance.now() - t0) / 1000; if (gl) gl.draw(state, t); else css?.draw(state, t); }
  function tick() {
    raf = 0; if (disposed) return;
    if (!still) { state.x += (target.x - state.x) * 0.22; state.y += (target.y - state.y) * 0.22; draw(); raf = requestAnimationFrame(tick); }
  }
  const input = bindInput(frame, p => { target.x = p.x; target.y = p.y; });
  perf.watchFrames(frame);   // budget « geste » : 95e centile ≤ 20 ms
  const st: Stage = {
    el: frame, mode, layers: L, state,
    set(fx, on) { state.fx[fx] = on && L.available.has(fx); draw(); },
    setNight(t) { state.night = Math.min(1, Math.max(0, t)); draw(); },
    setWall(i) { host.style.backgroundColor = BACKGROUNDS[i].color; },
    enableSensor: () => input.enableSensor(), recalibrate: () => input.recalibrate(),
    dispose() { disposed = true; cancelAnimationFrame(raf); input.dispose(); gl?.dispose(); css?.dispose(); frame.remove(); },
  };
  draw(); if (!still) raf = requestAnimationFrame(tick);
  return st;
}

/** Commandes : un interrupteur par effet (cumul libre), le curseur jour–nuit, le fond, le bouton du capteur (iPhone, dans un geste) */
export function lightControls(st: Stage, onWall?: (i: number) => void): HTMLElement {
  const L = st.layers, bar = h('div', {className: 'light-bar', role: 'toolbar'}); bar.setAttribute('aria-label', 'Effets de lumière');
  const slider = h('input', {type: 'range', min: '0', max: '100', value: '0', id: 'light-night', className: 'light-night'});
  const sliderRow = h('label', {className: 'light-night-row', htmlFor: 'light-night'}, h('span', {}, 'Jour'), slider, h('span', {}, 'Nuit'));
  slider.addEventListener('input', () => st.setNight(+slider.value / 100));
  for (const e of EFFECTS) {
    const ok = L.available.has(e.id), b = h('button', {type: 'button', className: 'chip', disabled: !ok, title: ok ? '' : e.id === 'foil' ? 'Activez le réglage « Dorure » de l\'affiche' : 'Cet effet suppose une carte'}, e.label);
    pressed(b, st.state.fx[e.id]);
    b.addEventListener('click', () => { const on = b.getAttribute('aria-pressed') !== 'true'; pressed(b, on); st.set(e.id, on); if (e.id === 'night') sliderRow.hidden = !on; });
    bar.append(b);
  }
  sliderRow.hidden = !st.state.fx.night; bar.append(sliderRow);
  const walls = h('div', {className: 'light-walls', role: 'group'}); walls.setAttribute('aria-label', 'Fond');
  BACKGROUNDS.forEach((w, i) => { const b = h('button', {type: 'button', className: 'chip'}, w.label); pressed(b, i === 0);
    b.addEventListener('click', () => { walls.querySelectorAll('button').forEach(x => pressed(x, x === b)); st.setWall(i); onWall?.(i); }); walls.append(b); });
  bar.append(walls);
  if (!reducedMotion() && (needsSensorPermission() || (hasSensor() && matchMedia('(pointer: coarse)').matches))) {
    const s = h('button', {type: 'button', className: 'btn sm'}, 'Activer l\'effet de lumière');
    s.addEventListener('click', async () => { const ok = await st.enableSensor(); s.textContent = ok ? 'Recalibrer' : 'Capteur indisponible : glissez le doigt';
      if (ok) s.onclick = () => st.recalibrate(); });
    bar.append(s);
  } else if (reducedMotion()) bar.append(h('p', {className: 'hint'}, 'Mouvement réduit : l\'effet est figé sur une image fixe.'));
  return bar;
}

/** Fenêtre « Lumière » de l'atelier : l'affiche en cours, éclairée, sur un mur */
let dlg: HTMLDialogElement | null = null;
export async function openLight() {
  if (ui.engine === 'maplibre' && !needConsent(() => void openLight())) return;
  dlg?.remove();
  const status = h('p', {className: 'light-status', role: 'status'}, 'Préparation de la lumière…');
  const stageHost = h('div', {className: 'light-wall'});
  const close = h('button', {type: 'button', className: 'btn sm light-close'}, 'Fermer');
  const d = dlg = h('dialog', {className: 'modal light', id: 'light-dialog'}, stageHost, status, close); d.setAttribute('aria-label', 'Lumière sur l\'affiche');
  document.body.append(d);
  let st: Stage | null = null, L: LightLayers | null = null;
  const done = () => { st?.dispose(); if (L) freeLayers(L); d.close(); d.remove(); dlg = null; };
  close.addEventListener('click', done); d.addEventListener('cancel', e => { e.preventDefault(); done(); });
  d.showModal(); close.focus();
  try {
    const spec = exportSpec(), dpr = Math.min(2, window.devicePixelRatio || 1), ar = spec.W / spec.H;
    const maxCssH = Math.min(innerHeight * 0.74, innerWidth * 0.92 / ar), H = Math.min(1500, Math.round(maxCssH * dpr)), W = Math.round(H * ar);
    L = await buildLightLayers(W, H, EFFECTS.map(e => e.id), t => { status.textContent = t; });
    if (!d.isConnected) { freeLayers(L); return; }
    st = mountStage(stageHost, L); status.textContent = '';
    d.insertBefore(lightControls(st), status);
    setStatus('Prêt');
  } catch (e) { status.textContent = 'Lumière impossible : ' + ((e as Error).message || e); }
}
