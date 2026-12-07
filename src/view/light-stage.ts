/* City Map Studio — Scène de la lumière (H5, #169, bloc B) : l'affiche éclairée, ses commandes, son repli.
 * Chargé à la demande (import()), précaché. Utilisée par la fenêtre « Lumière » de l'atelier et par le Présentoir (#view=gift). */
import {h, pressed, setStatus} from '../core/dom.js';
import {exportSpec} from '../core/geo/geo.js';
import {perf} from '../core/perf.js';
import {EFFECTS, type LightEffect, type LightLayers, buildLightLayers, freeLayers} from './light-layers.js';
import {type LightState, LightGL} from './light-gl.js';
import {LightCss} from './light-css.js';
import {REST, bindInput, hasSensor, needsSensorPermission, reducedMotion} from './light-input.js';
import {needConsent} from '../services/consent.js';
import {ui} from '../core/doc/state.js';

export type Stage = {
  readonly el: HTMLElement; mode: 'webgl' | 'css'; readonly layers: LightLayers; readonly state: LightState;
  set(fx: LightEffect, on: boolean): void;
  /** Ambiance : sur une affiche claire, l'assombrit vers sa nuit et allume la ville ; sur une affiche sombre, l'éclaircit et éteint la ville */
  setTone(on: boolean): void; readonly toned: boolean;
  enableSensor(): Promise<boolean>; recalibrate(): void; dispose(): void;
};
const fxAll = (L: LightLayers): Record<LightEffect, boolean> => ({lights: L.available.has('lights') && L.dark, night: L.available.has('night'), foil: false, water: L.available.has('water')});
const forceCss = () => { try { return new URLSearchParams(location.search).get('lumiere') === 'css'; } catch { return false; } };
/** Taille de rendu de la scène (px de l'affiche) : tout l'écran moins une marge, densité 2 au plus, 2 000 px de haut au plus */
export function sceneSize(ar: number): {W: number; H: number} {
  const dpr = Math.min(2, window.devicePixelRatio || 1), maxCssH = Math.min(innerHeight * 0.86, innerWidth * 0.92 / ar), H = Math.min(2000, Math.round(maxCssH * dpr));
  return {W: Math.round(H * ar), H};
}

/** Monte la scène dans `host` : l'affiche encadrée sur le mur noir, le palier WebGL (ou CSS en repli). `reveal` : l'affiche s'allume peu à peu. */
export function mountStage(host: HTMLElement, L: LightLayers, reveal = false): Stage {
  const state: LightState = {...REST, night: 0, lift: 0, fx: fxAll(L)}, target = {...REST};
  const frame = h('div', {className: 'light-poster' + (reveal ? ' reveal' : '')}); frame.style.setProperty('--ar', String(L.W / L.H));
  host.append(frame);
  let gl: LightGL | null = null, css: LightCss | null = null, raf = 0, disposed = false, mode: 'webgl' | 'css' = 'css', toneT = 0, lastInput = -1e9;
  const still = reducedMotion();
  const useCss = () => { gl?.dispose(); gl = null; frame.querySelectorAll('canvas').forEach(c => c.remove()); css ??= new LightCss(L); frame.append(css.root); mode = 'css'; st.mode = 'css'; frame.dataset.mode = 'css'; draw(); };
  try {
    if (forceCss()) throw new Error('palier CSS demandé');
    const cv = h('canvas', {className: 'light-cv', width: L.W, height: L.H}); cv.setAttribute('aria-hidden', 'true');
    gl = new LightGL(cv, L, () => { if (!disposed) useCss(); }); gl.setStill(still); gl.resize(L.W, L.H); frame.append(cv); mode = 'webgl';
  } catch { gl = null; css = new LightCss(L); frame.append(css.root); mode = 'css'; }
  frame.dataset.mode = mode;
  const t0 = performance.now();
  function draw() {
    const t = still ? 0 : (performance.now() - t0) / 1000;
    if (gl) gl.draw(state, t); else css?.draw(state, t);
  }
  /** Sans main sur l'affiche, la source dérive lentement : l'effet se voit même sans souris ni capteur */
  const drift = (t: number) => { target.x = 0.5 + 0.3 * Math.sin(t * 0.33); target.y = 0.36 + 0.2 * Math.sin(t * 0.47 + 1); };
  function tick() {
    raf = 0; if (disposed) return;
    const now = performance.now(), t = (now - t0) / 1000;
    if (now - lastInput > 2500) drift(t);
    state.x += (target.x - state.x) * 0.08; state.y += (target.y - state.y) * 0.08;
    const k = L.dark ? 'lift' : 'night'; state[k] += (toneT - state[k]) * 0.07; if (Math.abs(toneT - state[k]) < 0.002) state[k] = toneT;
    draw(); raf = requestAnimationFrame(tick);
  }
  const input = bindInput(frame, p => { target.x = p.x; target.y = p.y; lastInput = performance.now(); });
  perf.watchFrames(frame);   // budget « geste » : 95e centile ≤ 20 ms
  const st: Stage = {
    el: frame, mode, layers: L, state, toned: false,
    set(fx, on) { state.fx[fx] = on && L.available.has(fx); draw(); },
    setTone(on) {
      (st as {toned: boolean}).toned = on; toneT = on ? 1 : 0;
      if (L.dark) state.fx.lights = L.available.has('lights') && !on;   // éclaircie : la ville n'est plus allumée
      else if (L.available.has('lights')) state.fx.lights = on;          // assombrie : la ville s'allume
      if (still) { state[L.dark ? 'lift' : 'night'] = toneT; } draw();
    },
    enableSensor: () => input.enableSensor(), recalibrate: () => input.recalibrate(),
    dispose() { disposed = true; cancelAnimationFrame(raf); input.dispose(); gl?.dispose(); css?.dispose(); frame.remove(); },
  };
  draw(); if (!still) raf = requestAnimationFrame(tick);
  return st;
}

/** Commandes, cachées derrière un bouton discret : Eau, Lumières de la ville, ambiance (assombrir ou éclaircir), capteur de mouvement (iPhone, dans un geste) */
export function lightControls(st: Stage): HTMLElement {
  const L = st.layers, root = h('div', {className: 'light-ui'});
  const gear = h('button', {type: 'button', className: 'light-gear', id: 'light-gear'}, h('span', {'aria-hidden': 'true'}, '⚙'));
  gear.setAttribute('aria-label', 'Options de lumière'); gear.setAttribute('aria-expanded', 'false'); gear.setAttribute('aria-controls', 'light-opts');
  const bar = h('div', {className: 'light-bar', role: 'toolbar', id: 'light-opts', hidden: true}); bar.setAttribute('aria-label', 'Effets de lumière');
  gear.addEventListener('click', () => { const open = bar.hidden; bar.hidden = !open; gear.setAttribute('aria-expanded', String(open)); root.classList.toggle('open', open); });
  const chips = new Map<string, HTMLButtonElement>();
  const chip = (id: string, label: string, on: boolean, ok: boolean, click: (on: boolean) => void) => {
    const b = h('button', {type: 'button', className: 'chip', disabled: !ok, title: ok ? '' : 'Cet effet suppose une carte'}, label); pressed(b, on); chips.set(id, b);
    b.addEventListener('click', () => { const next = b.getAttribute('aria-pressed') !== 'true'; pressed(b, next); click(next); sync(); }); bar.append(b);
  };
  const sync = () => { for (const e of EFFECTS) pressed(chips.get(e.id)!, st.state.fx[e.id]); };
  for (const e of EFFECTS) chip(e.id, e.label, st.state.fx[e.id], L.available.has(e.id), on => st.set(e.id, on));
  chip('tone', L.dark ? 'Éclaircir l\'affiche' : 'Assombrir et allumer la ville', false, L.dark || L.available.has('night'), on => st.setTone(on));
  if (!reducedMotion() && (needsSensorPermission() || (hasSensor() && matchMedia('(pointer: coarse)').matches))) {
    const s = h('button', {type: 'button', className: 'btn sm'}, 'Activer l\'effet de lumière');
    s.addEventListener('click', async () => { const ok = await st.enableSensor(); s.textContent = ok ? 'Recalibrer' : 'Capteur indisponible : glissez le doigt';
      if (ok) s.onclick = () => st.recalibrate(); });
    bar.append(s);
  } else if (reducedMotion()) bar.append(h('p', {className: 'hint'}, 'Mouvement réduit : l\'effet est figé sur une image fixe.'));
  root.append(bar, gear); return root;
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
    const spec = exportSpec(), {W, H} = sceneSize(spec.W / spec.H);
    L = await buildLightLayers(W, H, EFFECTS.map(e => e.id), t => { status.textContent = t; });
    if (!d.isConnected) { freeLayers(L); return; }
    st = mountStage(stageHost, L); status.textContent = '';
    d.append(lightControls(st));
    setStatus('Prêt');
  } catch (e) { status.textContent = 'Lumière impossible : ' + ((e as Error).message || e); }
}
