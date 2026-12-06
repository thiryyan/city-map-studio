/* City Map Studio — Réglages de L'allure ajoutés au lot 3 de #187 : autour du repère (forme du halo, couleur en dégradé, lots 19 et 20) et
 * calques personnels (zones teintées, annotations, lot 21). Le dessin sur la carte (src/ui/sketch.ts) est chargé au premier usage. */
import {useState} from 'preact/hooks';
import {doc} from '../core/doc/state.js';
import {parts, update} from '../core/doc/store.js';
import {toast} from '../core/dom.js';
import {HALO_SHAPES, HALO_SHAPE_LABELS, NOTE_COLORS, NOTE_COLOR_LABELS, NOTE_TEXT_MAX, NOTES_MAX, ZONE_COLORS, ZONE_COLOR_LABELS, ZONES_MAX} from '../content/enums.js';
import {geocoder} from '../services/geocoder.js';
import {needConsent} from '../services/consent.js';
import {GEO_MSG} from './panel-search.js';
import {Segmented} from './components/segmented.js';
import {Slider} from './components/slider.js';
import {Toggle} from './components/toggle.js';
import {applyField} from './field.js';
import {changed, redrawAll} from '../view/preview.js';
import {goTo} from '../features/places.js';
import type {SketchKind} from './sketch.js';

const sketch = (k: SketchKind, word = '') => { void import('./sketch.js').then(m => m.startSketch(k, word)); };
type HaloShape = (typeof HALO_SHAPES)[number]; type ZoneColor = (typeof ZONE_COLORS)[number]; type NoteColor = (typeof NOTE_COLORS)[number];

/** Halo du souvenir : forme (cercle, cœur, tracé au doigt) ; « Tracé au doigt » sans contour ouvre le dessin */
export function HaloShapeRow() {
  const st = parts.style.value, pts = parts.places.value.haloPts;
  if (!st.effects.halo) return null;
  const choose = (v: HaloShape) => { if (v === 'drawn' && !pts.length) { sketch('halo'); return; } applyField('style.halo.shape', v); };
  return <>
    <Segmented id="halo-shape" label="Forme du halo" value={st.halo.shape as HaloShape} onChange={choose}
      options={HALO_SHAPES.map(k => ({value: k, label: HALO_SHAPE_LABELS[k]!}))} />
    {st.halo.shape === 'drawn' && <div class="row"><button type="button" class="btn sm" id="btn-halo-draw" onClick={() => sketch('halo')}>Retracer le halo au doigt</button></div>}
  </>;
}
/** Couleur en dégradé du repère vers le neutre */
export function GradientFlag() {
  const fx = parts.style.value.effects;
  return <>
    <Toggle id="fx-gradient" dataK="style.effects.gradient" label="Couleur en dégradé (la teinte du repère autour du lieu, gris neutre au loin)" checked={!!fx.gradient}
      onChange={(v, el) => applyField('style.effects.gradient', v, el)} />
    {fx.gradient && <p class="hint" id="gradient-hint">La carte prend la couleur du repère autour du lieu, puis passe au gris en s'éloignant. Avec un tirage, le dégradé est appliqué avant.</p>}
  </>;
}

/** Zone d'un quartier par son nom (Nominatim, à la demande, après l'accord réseau) */
async function chooseQuarter(q: string, done: () => void) {
  q = q.trim(); if (!q) return;
  if ((doc.places.zones || []).length >= ZONES_MAX) { toast(`${ZONES_MAX} zones au plus : retirez-en une d'abord`, true); return; }
  if (!needConsent(() => void chooseQuarter(q, done))) return;
  toast('Recherche du contour…');
  try {
    const o = await geocoder.outline(q);
    if (!o) { toast(`Aucun contour trouvé pour « ${q} » : essayez « Quartier, Ville », ou dessinez la zone`, true); return; }
    update(d => { d.places.zones = [...(d.places.zones || []), {pts: o.pts, name: o.name || q}]; });
    const lat = o.pts.reduce((a, p) => a + p[0], 0) / o.pts.length, lon = o.pts.reduce((a, p) => a + p[1], 0) / o.pts.length;
    goTo(lat, lon, doc.places.zoom); redrawAll(); done();
    toast(`Zone « ${o.name || q} » ajoutée · « Annuler » pour la retirer`);
  } catch (e) {
    if ((e as CmsError).code === 'ABORTED') return;
    toast((GEO_MSG[(e as CmsError).code]?.(e as CmsError) ?? 'Recherche indisponible.') + ' Vous pouvez dessiner la zone.', true);
  }
}
const removeAt = (k: 'zones' | 'notes', i: number) => { update(d => { (d.places[k] as unknown[]) = d.places[k].filter((_, j) => j !== i); }); changed(); };

/** Calques personnels : zones teintées et annotations, avec leur style */
export function PersonalLayers() {
  const pl = parts.places.value, st = parts.style.value, zs = pl.zones || [], ns = pl.notes || [];
  const [quarter, setQuarter] = useState(''), [word, setWord] = useState('');
  return <div class="personal-layers" id="personal-layers">
    <h3 id="h-personal">Calques personnels</h3>
    <p class="sublbl">Zone teintée</p>
    <p class="hint">Un quartier dessiné au doigt, ou choisi par son nom ; trois zones au plus.</p>
    <div class="row"><button type="button" class="btn sm grow" id="btn-zone-draw" disabled={zs.length >= ZONES_MAX} onClick={() => sketch('zone')}>Dessiner une zone</button></div>
    <label class="f" for="zone-name">Choisir un quartier par son nom</label>
    <div class="row"><input type="text" id="zone-name" class="grow" placeholder="Montmartre, Paris" value={quarter} maxLength={120}
      onInput={e => setQuarter((e.currentTarget as HTMLInputElement).value)} onKeyDown={e => { if (e.key === 'Enter') void chooseQuarter(quarter, () => setQuarter('')); }} />
      <button type="button" class="btn sm" id="btn-zone-find" disabled={!quarter.trim() || zs.length >= ZONES_MAX} onClick={() => void chooseQuarter(quarter, () => setQuarter(''))}>Chercher</button></div>
    {zs.length > 0 && <>
      <ul class="changes" id="zone-list">{zs.map((z, i) => <li key={i}><span class="grow">{z.name || `Zone dessinée ${i + 1}`}</span>
        <button type="button" class="btn sm" aria-label={`Retirer la zone « ${z.name || 'dessinée ' + (i + 1)} »`} onClick={() => removeAt('zones', i)}>Retirer</button></li>)}</ul>
      <Segmented id="zone-color" wrap label="Couleur des zones" value={st.zoneStyle.color as ZoneColor} onChange={v => applyField('style.zoneStyle.color', v)}
        options={ZONE_COLORS.map(k => ({value: k, label: ZONE_COLOR_LABELS[k]!}))} />
      <Slider id="slider-zone-alpha" dataK="style.zoneStyle.alpha" label="Opacité de la teinte" min={0.1} max={0.8} step={0.05} value={st.zoneStyle.alpha}
        format={v => Math.round(v * 100) + ' %'} onInput={v => applyField('style.zoneStyle.alpha', v)} />
      <Toggle id="zone-outline" dataK="style.zoneStyle.outline" label="Contour de la zone" checked={!!st.zoneStyle.outline} onChange={v => applyField('style.zoneStyle.outline', v)} />
    </>}
    <p class="sublbl mt8">Annotations</p>
    <p class="hint">Flèches à main levée et mots manuscrits, posés sur la carte ; douze au plus.</p>
    <div class="row"><button type="button" class="btn sm grow" id="btn-note-arrow" disabled={ns.length >= NOTES_MAX} onClick={() => sketch('arrow')}>Ajouter une flèche</button></div>
    <label class="f" for="note-word">Mot à écrire</label>
    <div class="row"><input type="text" id="note-word" class="grow" placeholder="Notre café" value={word} maxLength={NOTE_TEXT_MAX}
      onInput={e => setWord((e.currentTarget as HTMLInputElement).value)} />
      <button type="button" class="btn sm" id="btn-note-word" disabled={!word.trim() || ns.length >= NOTES_MAX} onClick={() => { sketch('word', word); setWord(''); }}>Placer</button></div>
    {ns.length > 0 && <>
      <ul class="changes" id="note-list">{ns.map((n, i) => { const name = n.kind === 'word' ? `« ${n.text} »` : `Flèche ${ns.slice(0, i + 1).filter(x => x.kind === 'arrow').length}`;
        return <li key={i}><span class="grow">{name}</span><button type="button" class="btn sm" aria-label={`Retirer ${n.kind === 'word' ? 'le mot ' + name : 'la ' + name.toLowerCase()}`} onClick={() => removeAt('notes', i)}>Retirer</button></li>; })}</ul>
      <Segmented id="note-color" label="Couleur des annotations" value={st.noteStyle.color as NoteColor} onChange={v => applyField('style.noteStyle.color', v)}
        options={NOTE_COLORS.map(k => ({value: k, label: NOTE_COLOR_LABELS[k]!}))} />
      <Slider id="slider-note-size" dataK="style.noteStyle.size" label="Taille des annotations" min={0.6} max={2} step={0.05} value={st.noteStyle.size}
        format={v => '× ' + v.toFixed(2)} onInput={v => applyField('style.noteStyle.size', v)} />
    </>}
  </div>;
}
