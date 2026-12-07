/* City Map Studio — Panneau « Ondes de distance » (#187, lot 17 ; options d'espacement, d'étiquettes et de style) : cercles autour du repère
 * principal. Espacement visible d'abord (mode, pas, nombre) ; « Étiquettes » et « Style » sont deux sous-groupes repliés. */
import {doc, ui} from '../core/doc/state.js';
import {RING_FADES, ZONE_INKS, ZONE_COLOR_LABELS, RING_FADE_LABELS, RING_FILLS, RING_FILL_LABELS, RING_LABEL_POS, RING_LABEL_POS_LABELS, RING_MODES, RING_MODE_LABELS, RING_STARTS, RING_STEPS, RING_WALK_STEPS} from '../content/enums.js';
import {revision, update} from '../core/doc/store.js';
import type {MapView} from '../render/poster-types.js';
import {ringCount, ringLabel} from '../render/rings.js';
import {distancesText, parseDistances, ringsClipped} from '../render/rings-tools.js';
import {changed} from '../view/preview.js';
import {Fold} from './components/section.js';
import {ColorField} from './components/color-field.js';
import {Segmented} from './components/segmented.js';
import {Slider} from './components/slider.js';
import {Toggle} from './components/toggle.js';
import {setField} from './field.js';

const HINTS: Record<string, string> = {
  auto: 'Pas rond choisi pour que la dernière onde tienne dans la carte : zoomer change les distances.',
  walk: 'Minutes à pied, à 5 km/h : 5 min ≈ 420 m, 15 min ≈ 1,25 km.',
  custom: 'Séparez par des espaces ou des points-virgules : « 300 m 1 km 2,5 km ». Sans unité, moins de 20 : km, sinon m. Six au plus.',
};
/** Vrai si la plus grande onde sort du cadre de la carte (elle est tracée et coupée) */
function clipped(o: typeof doc.style.rings) {
  const g = ui.slotCss, p = doc.places; if (!g?.w || !g.h) return false;
  return ringsClipped({x: 0, y: 0, w: g.w, h: g.h}, {center: p.center, zoom: p.zoom, marker: p.marker, bearing: p.bearing, pitch: p.pitch} as MapView, o);
}
/** Distances saisies : appliquées à la sortie du champ ou à Entrée ; une saisie sans distance valide est abandonnée */
function Custom({o}: {o: typeof doc.style.rings}) {
  const text = distancesText(o.dists);
  const commit = (el: HTMLInputElement) => { const a = parseDistances(el.value); if (a.length) setField('style.rings.dists', a); else el.value = text; };
  return <>
    <label class="f" for="rings-dists">Distances</label>
    <input type="text" id="rings-dists" key={text} defaultValue={text} aria-describedby="rings-hint"
      onChange={e => commit(e.currentTarget as HTMLInputElement)} onKeyDown={e => { if (e.key === 'Enter') (e.currentTarget as HTMLInputElement).blur(); }} />
  </>;
}
/** Corps du pli « Ondes de distance », chargé à son ouverture (import dynamique, src/ui/step-place.tsx) : espacement, étiquettes et style */
export function RingsBody() {
  revision.value;
  const o = doc.style.rings, set = (f: (r: typeof o) => void) => { update(s => f(s.style.rings)); changed(); }, n = ringCount(o);
  const num = (k: string) => (v: string) => setField(`style.rings.${k}`, +v);
  return <>      <h3>Espacement</h3>
      <Segmented id="rings-mode" wrap label="Espacement des ondes" value={o.mode} onChange={v => setField('style.rings.mode', v)} options={RING_MODES.map(k => ({value: k, label: RING_MODE_LABELS[k]!}))} />
      {o.mode === 'fixed' && <Segmented id="rings-step" wrap label="Pas entre les ondes" value={String(o.step)} onChange={num('step')} options={RING_STEPS.map(m => ({value: String(m), label: ringLabel(m)}))} />}
      {o.mode === 'growing' && <Segmented id="rings-start" wrap label="Première onde" value={String(o.start)} onChange={num('start')} options={RING_STARTS.map(m => ({value: String(m), label: ringLabel(m)}))} />}
      {o.mode === 'walk' && <Segmented id="rings-walk" wrap label="Pas en minutes à pied" value={String(o.walk)} onChange={num('walk')} options={RING_WALK_STEPS.map(m => ({value: String(m), label: `${m} min`}))} />}
      {o.mode === 'custom' && <Custom o={o} />}
      {o.mode !== 'custom' && <Slider id="slider-rings" outId="out-rings" dataK="style.rings.count" label="Nombre d'ondes" min={1} max={6} step={1} value={o.count} format={v => String(v)} onInput={v => setField('style.rings.count', v)} />}
      {HINTS[o.mode] && <p class="hint" id="rings-hint">{HINTS[o.mode]}</p>}
      {clipped(o) && <p class="hint err" id="rings-clip" role="status">La dernière onde dépasse la carte : elle est coupée par le cadre.</p>}
      <Fold id="fold-rings-labels" headId="h-rings-labels" title="Étiquettes" current={o.labels ? RING_LABEL_POS_LABELS[o.lblPos]!.toLowerCase() : 'sans distances'}>
        <Toggle id="rings-labels" dataK="style.rings.labels" label="Écrire les distances" checked={o.labels} onChange={v => set(r => (r.labels = v))} />
        {o.labels && <>
          <Segmented id="rings-lblpos" wrap label="Place des distances" value={o.lblPos} onChange={v => setField('style.rings.lblPos', v)} options={RING_LABEL_POS.map(k => ({value: k, label: RING_LABEL_POS_LABELS[k]!}))} />
          {o.lblPos === 'angle' && <Slider id="slider-rings-angle" dataK="style.rings.lblAngle" label="Angle (0° : haut, sens horaire)" min={0} max={359} step={1} value={o.lblAngle} format={v => v + '°'} onInput={v => setField('style.rings.lblAngle', v)} />}
        </>}
      </Fold>
      <Fold id="fold-rings-style" headId="h-rings-style" title="Style des ondes" current={o.dash ? 'pointillés' : 'trait plein'}>
        <h3>Couleur</h3>
        <Segmented id="rings-color" wrap label="Couleur des ondes" value={o.color} onChange={v => setField('style.rings.color', v)} options={ZONE_INKS.map(k => ({value: k, label: ZONE_COLOR_LABELS[k]!}))} />
        {o.color === 'custom' && <ColorField id="rings-ink" label="Teinte des ondes" value={o.ink} onChange={v => setField('style.rings.ink', v)} />}
        <Toggle id="rings-dash" dataK="style.rings.dash" label="Pointillés" checked={o.dash} onChange={v => set(r => (r.dash = v))} />
        <Slider id="slider-rings-width" dataK="style.rings.width" label="Épaisseur du trait" min={0.5} max={4} step={0.5} value={o.width} format={v => '× ' + String(v).replace('.', ',')} onInput={v => setField('style.rings.width', v)} />
        <h3>Opacité</h3>
        <Segmented id="rings-fade" wrap label="Opacité des ondes" value={o.fade} onChange={v => setField('style.rings.fade', v)} options={RING_FADES.map(k => ({value: k, label: RING_FADE_LABELS[k]!}))} />
        <h3>Remplissage entre les ondes</h3>
        <Segmented id="rings-fill" wrap label="Remplissage entre les ondes" value={o.fill} onChange={v => setField('style.rings.fill', v)} options={RING_FILLS.map(k => ({value: k, label: RING_FILL_LABELS[k]!}))} />
        <Slider id="slider-rings-accent" dataK="style.rings.accent" label="Onde mise en valeur" min={0} max={n} step={1} value={Math.min(o.accent, n)} format={v => v ? `n° ${v}` : 'aucune'} onInput={v => setField('style.rings.accent', v)} />
      </Fold>
  </>;
}
