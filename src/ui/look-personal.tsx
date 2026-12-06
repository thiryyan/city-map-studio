/* City Map Studio — Réglages de L'allure ajoutés au lot 3 de #187 : autour du repère (forme du halo, couleur en dégradé, lots 19 et 20) et
 * calques personnels (zones teintées, annotations, lot 21 ; « Mes ajouts » : liste unique, réglages par élément, retouche sur la carte). Le dessin sur la carte (src/ui/sketch.ts) est chargé au premier usage. */
import {useState} from 'preact/hooks';
import {doc} from '../core/doc/state.js';
import {parts, update} from '../core/doc/store.js';
import {toast} from '../core/dom.js';
import {HALO_SHAPES, HALO_SHAPE_LABELS, NOTE_COLORS, NOTE_COLOR_LABELS, NOTE_INKS, ZONE_INKS, ARROW_CURVES, ARROW_CURVE_LABELS, ARROW_DASHES, ARROW_DASH_LABELS, ARROW_HEADS, ARROW_HEAD_LABELS, NOTE_TEXT_MAX, NOTES_MAX, ZONE_COLORS, ZONE_COLOR_LABELS, ZONE_TREATMENTS, ZONE_TREATMENT_LABELS, ZONES_MAX} from '../content/enums.js';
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
import {selected, isSel, type AddKind} from './personal-select.js';
import {noteLook, personalInk, zoneLook} from '../render/personal-layers.js';
import {ColorField} from './components/color-field.js';

const sketch = (k: SketchKind, word = '') => { selected.value = null; void import('./sketch.js').then(m => m.startSketch(k, word)); };
/** Retouche sur la carte de l'ajout choisi (chargée à la demande) */
const retouch = () => { void import('./personal-edit.js').then(m => m.startEdit()); };
/** Choisir un ajout montre ses réglages ; les poignées sur la carte s'ouvrent avec « Retoucher sur la carte » (la Modification replie le panneau sur mobile) */
const pickAdd = (k: AddKind, i: number) => { selected.value = {k, i}; };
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
const removeAt = (k: AddKind, i: number) => {
  update(d => { (d.places[k] as unknown[]) = d.places[k].filter((_, j) => j !== i); });
  const s = selected.value; if (s && s.k === k) selected.value = s.i === i ? null : s.i > i ? {k, i: s.i - 1} : s;
  changed();
};
/** Réglages propres d'un ajout (les autres suivent les réglages communs) */
const patchAdd = (k: AddKind, i: number, p: Record<string, unknown>) => { update(d => { Object.assign(d.places[k][i]!, p); }); changed(); };
const resetAdd = (k: AddKind, i: number, keys: string[]) => { update(d => { const o = d.places[k][i] as Record<string, unknown>; for (const key of keys) delete o[key]; }); changed(); };
/** Copie d'un ajout, décalée d'environ 24 px (un peu plus bas et à droite) */
function duplicate(k: AddKind, i: number) {
  const max = k === 'zones' ? ZONES_MAX : NOTES_MAX;
  if (doc.places[k].length >= max) { toast(`${max} ${k === 'zones' ? 'zones' : 'annotations'} au plus : retirez-en une d'abord`, true); return; }
  const dg = 24 * 360 / (256 * 2 ** doc.places.zoom);
  update(d => {
    const o = structuredClone(d.places[k][i]!) as Record<string, any>;
    if (k === 'zones') { o.pts = o.pts.map((p: [number, number]) => [p[0] - dg, p[1] + dg]); o.name = (o.name ? o.name + ' ' : '') + '(copie)'; }
    else { o.a = {lat: o.a.lat - dg, lon: o.a.lon + dg}; if (o.b) o.b = {lat: o.b.lat - dg, lon: o.b.lon + dg}; }
    (d.places[k] as unknown[]).push(o);
  });
  selected.value = {k, i: doc.places[k].length - 1}; changed();
}
/** Teinte choisie « Personnalisée » : part de la couleur actuelle de l'ajout, pour ne pas la changer d'un coup */
const inkOf = (color: string, ink?: string) => ink || personalInk(color as never);
const OWN_ZONE = ['color', 'ink', 'alpha', 'outline', 'treatment', 'label'], OWN_NOTE = ['color', 'ink', 'size', 'width', 'dash', 'head', 'curve'];
const zoneName = (z: {name: string}, i: number) => z.name || `Zone dessinée ${i + 1}`;
const noteName = (n: {kind: string; text: string}, i: number, ns: {kind: string}[]) => n.kind === 'word' ? `« ${n.text} »` : `Flèche ${ns.slice(0, i + 1).filter(x => x.kind === 'arrow').length}`;

/** Réglages de l'ajout choisi : une zone (nom, traitement, encre, opacité, contour, nom écrit) ou une annotation (mot, encre, taille) */
function Detail({k, i}: {k: AddKind; i: number}) {
  const z = k === 'zones' ? doc.places.zones[i] : undefined, n = k === 'notes' ? doc.places.notes[i] : undefined;
  if (!z && !n) return null;
  const own = (z ? OWN_ZONE : OWN_NOTE).some(x => ((z ?? n) as Record<string, unknown>)[x] !== undefined);
  const ZL = z && zoneLook(z), NL = n && noteLook(n);
  return <div class="add-detail" id="add-detail" role="group" aria-label="Réglages de l’ajout choisi">
    {z && ZL && <>
      <label class="f" for="sel-name">Nom de la zone</label>
      <input type="text" id="sel-name" value={z.name} maxLength={80} placeholder="Montmartre" onChange={e => patchAdd('zones', i, {name: (e.currentTarget as HTMLInputElement).value})} />
      <Segmented id="sel-treatment" label="Traitement de la zone" value={ZL.treatment as (typeof ZONE_TREATMENTS)[number]} onChange={v => patchAdd('zones', i, {treatment: v})}
        options={ZONE_TREATMENTS.map(t => ({value: t, label: ZONE_TREATMENT_LABELS[t]!}))} />
      <Segmented id="sel-zone-color" wrap label="Couleur de la zone" value={ZL.color as string} onChange={v => patchAdd('zones', i, v === 'custom' ? {color: v, ink: inkOf(ZL.color, ZL.ink)} : {color: v})} options={ZONE_INKS.map(c => ({value: c, label: ZONE_COLOR_LABELS[c]!}))} />
      {ZL.color === 'custom' && <ColorField id="sel-zone-ink" label="Teinte de la zone" value={ZL.ink || '#d0312d'} onChange={v => patchAdd('zones', i, {ink: v})} />}
      {ZL.treatment !== 'outline' && <Slider id="sel-zone-alpha" label="Opacité de la teinte" min={0.1} max={0.8} step={0.05} value={ZL.alpha} format={v => Math.round(v * 100) + ' %'} onInput={v => patchAdd('zones', i, {alpha: v})} />}
      {ZL.treatment !== 'outline' && <Toggle id="sel-zone-outline" label="Contour de la zone" checked={!!ZL.outline} onChange={v => patchAdd('zones', i, {outline: v})} />}
      <Toggle id="sel-zone-label" label="Écrire le nom sur la carte" checked={!!z.label} onChange={v => patchAdd('zones', i, {label: v})} />
    </>}
    {n && NL && <>
      {n.kind === 'word' && <><label class="f" for="sel-text">Mot écrit</label>
        <input type="text" id="sel-text" value={n.text} maxLength={NOTE_TEXT_MAX} onChange={e => { const t = (e.currentTarget as HTMLInputElement).value.trim(); if (t) patchAdd('notes', i, {text: t}); else toast('Un mot ne peut pas être vide : retirez-le plutôt', true); }} /></>}
      <Segmented id="sel-note-color" wrap label="Couleur de l’annotation" value={NL.color as string} onChange={v => patchAdd('notes', i, v === 'custom' ? {color: v, ink: inkOf(NL.color, NL.ink)} : {color: v})} options={NOTE_INKS.map(c => ({value: c, label: NOTE_COLOR_LABELS[c]!}))} />
      {NL.color === 'custom' && <ColorField id="sel-note-ink" label="Teinte de l’annotation" value={NL.ink || '#d0312d'} onChange={v => patchAdd('notes', i, {ink: v})} />}
      <Slider id="sel-note-size" label="Taille de l’annotation" min={0.6} max={2} step={0.05} value={NL.size} format={v => '× ' + v.toFixed(2)} onInput={v => patchAdd('notes', i, {size: v})} />
      {n.kind === 'arrow' && <>
        <Slider id="sel-arrow-width" label="Épaisseur du trait" min={0.5} max={3} step={0.1} value={NL.width} format={v => '× ' + v.toFixed(1)} onInput={v => patchAdd('notes', i, {width: v})} />
        <Segmented id="sel-arrow-dash" label="Trait de la flèche" value={NL.dash as (typeof ARROW_DASHES)[number]} onChange={v => patchAdd('notes', i, {dash: v})} options={ARROW_DASHES.map(d => ({value: d, label: ARROW_DASH_LABELS[d]!}))} />
        <Segmented id="sel-arrow-head" label="Pointe de la flèche" value={NL.head as (typeof ARROW_HEADS)[number]} onChange={v => patchAdd('notes', i, {head: v})} options={ARROW_HEADS.map(d => ({value: d, label: ARROW_HEAD_LABELS[d]!}))} />
        <Segmented id="sel-arrow-curve" label="Courbure de la flèche" value={NL.curve as (typeof ARROW_CURVES)[number]} onChange={v => patchAdd('notes', i, {curve: v})} options={ARROW_CURVES.map(d => ({value: d, label: ARROW_CURVE_LABELS[d]!}))} />
      </>}
    </>}
    <div class="row wrapbtns">
      <button type="button" class="btn sm" id="btn-add-retouch" onClick={retouch}>Retoucher sur la carte</button>
      <button type="button" class="btn sm" id="btn-add-dup" onClick={() => duplicate(k, i)}>Dupliquer</button>
      {own && <button type="button" class="btn sm" id="btn-add-reset" onClick={() => resetAdd(k, i, z ? OWN_ZONE : OWN_NOTE)}>Reprendre les réglages communs</button>}
    </div>
  </div>;
}

/** « Mes ajouts » : une seule liste pour les zones teintées, les flèches et les mots ; un ajout choisi montre ses réglages et ses poignées sur la carte */
export function PersonalLayers() {
  const pl = parts.places.value, st = parts.style.value, zs = pl.zones || [], ns = pl.notes || [], sel = selected.value;
  const [quarter, setQuarter] = useState(''), [word, setWord] = useState(''), [adding, setAdding] = useState<'quarter' | 'word' | null>(null);
  const full = zs.length >= ZONES_MAX, notesFull = ns.length >= NOTES_MAX, none = !zs.length && !ns.length;
  const eye = (k: AddKind, i: number, hidden: boolean | undefined, name: string) =>
    <button type="button" class="btn sm add-eye" aria-pressed={!hidden} aria-label={`${hidden ? 'Afficher' : 'Masquer'} ${name}`} title={hidden ? 'Masqué : absent de l’affiche' : 'Visible'}
      onClick={() => patchAdd(k, i, {hidden: !hidden})}>{hidden ? 'Masqué' : 'Visible'}</button>;
  return <div class="personal-layers" id="personal-layers">
    <div class="row wrapbtns">
      <button type="button" class="btn sm" id="btn-zone-draw" disabled={full} onClick={() => sketch('zone')}>+ Zone dessinée</button>
      <button type="button" class="btn sm" id="btn-zone-open" aria-expanded={adding === 'quarter'} disabled={full} onClick={() => setAdding(adding === 'quarter' ? null : 'quarter')}>+ Quartier par son nom</button>
      <button type="button" class="btn sm" id="btn-note-arrow" disabled={notesFull} onClick={() => sketch('arrow')}>+ Flèche</button>
      <button type="button" class="btn sm" id="btn-note-open" aria-expanded={adding === 'word'} disabled={notesFull} onClick={() => setAdding(adding === 'word' ? null : 'word')}>+ Mot</button>
      {!none && <button type="button" class="btn sm" id="btn-add-pickmap" onClick={retouch}>Choisir sur la carte</button>}
    </div>
    {adding === 'quarter' && <><label class="f" for="zone-name">Quartier à teinter</label>
      <div class="row"><input type="text" id="zone-name" class="grow" placeholder="Montmartre, Paris" value={quarter} maxLength={120}
        onInput={e => setQuarter((e.currentTarget as HTMLInputElement).value)} onKeyDown={e => { if (e.key === 'Enter') void chooseQuarter(quarter, () => { setQuarter(''); setAdding(null); }); }} />
        <button type="button" class="btn sm" id="btn-zone-find" disabled={!quarter.trim() || full} onClick={() => void chooseQuarter(quarter, () => { setQuarter(''); setAdding(null); })}>Chercher</button></div></>}
    {adding === 'word' && <><label class="f" for="note-word">Mot à écrire</label>
      <div class="row"><input type="text" id="note-word" class="grow" placeholder="Notre café" value={word} maxLength={NOTE_TEXT_MAX}
        onInput={e => setWord((e.currentTarget as HTMLInputElement).value)} />
        <button type="button" class="btn sm" id="btn-note-word" disabled={!word.trim() || notesFull} onClick={() => { sketch('word', word); setWord(''); setAdding(null); }}>Placer</button></div></>}
    {none && <p class="hint" id="adds-empty">Rien d'ajouté. Teintez un quartier, pointez un lieu d'une flèche, écrivez un mot : trois zones et douze annotations au plus.</p>}
    {!none && <ul class="adds" id="adds-list" aria-label="Mes ajouts">
      {zs.map((z, i) => { const name = zoneName(z, i), on = isSel(sel, 'zones', i);
        return <li key={'z' + i} class={(on ? 'on ' : '') + (z.hidden ? 'off' : '')}>
          <button type="button" class="add-pick grow" id={`add-z${i}`} aria-pressed={on} onClick={() => on ? (selected.value = null) : pickAdd('zones', i)}><small>Zone</small> {name}</button>
          {eye('zones', i, z.hidden, name)}
          <button type="button" class="btn sm" aria-label={`Retirer la zone « ${name} »`} onClick={() => removeAt('zones', i)}>Retirer</button></li>; })}
      {ns.map((n, i) => { const name = noteName(n, i, ns), on = isSel(sel, 'notes', i);
        return <li key={'n' + i} class={(on ? 'on ' : '') + (n.hidden ? 'off' : '')}>
          <button type="button" class="add-pick grow" id={`add-n${i}`} aria-pressed={on} onClick={() => on ? (selected.value = null) : pickAdd('notes', i)}><small>{n.kind === 'word' ? 'Mot' : 'Flèche'}</small> {n.kind === 'word' ? name : ''}</button>
          {eye('notes', i, n.hidden, name)}
          <button type="button" class="btn sm" aria-label={`Retirer ${n.kind === 'word' ? 'le mot ' + name : 'la ' + name.toLowerCase()}`} onClick={() => removeAt('notes', i)}>Retirer</button></li>; })}
    </ul>}
    {sel && <Detail k={sel.k} i={sel.i} />}
    {!none && <details class="adv common" id="adds-common">
      <summary><span>Réglages communs</span><small>valeurs des ajouts sans réglage propre</small></summary>
      {!!zs.length && <>
        <Segmented id="zone-color" wrap label="Couleur des zones" value={st.zoneStyle.color as ZoneColor} onChange={v => applyField('style.zoneStyle.color', v)}
          options={ZONE_COLORS.map(k => ({value: k, label: ZONE_COLOR_LABELS[k]!}))} />
        <Slider id="slider-zone-alpha" dataK="style.zoneStyle.alpha" label="Opacité de la teinte" min={0.1} max={0.8} step={0.05} value={st.zoneStyle.alpha}
          format={v => Math.round(v * 100) + ' %'} onInput={v => applyField('style.zoneStyle.alpha', v)} />
        <Toggle id="zone-outline" dataK="style.zoneStyle.outline" label="Contour de la zone" checked={!!st.zoneStyle.outline} onChange={v => applyField('style.zoneStyle.outline', v)} />
      </>}
      {!!ns.length && <>
        <Segmented id="note-color" label="Couleur des annotations" value={st.noteStyle.color as NoteColor} onChange={v => applyField('style.noteStyle.color', v)}
          options={NOTE_COLORS.map(k => ({value: k, label: NOTE_COLOR_LABELS[k]!}))} />
        <Slider id="slider-note-size" dataK="style.noteStyle.size" label="Taille des annotations" min={0.6} max={2} step={0.05} value={st.noteStyle.size}
          format={v => '× ' + v.toFixed(2)} onInput={v => applyField('style.noteStyle.size', v)} />
      </>}
    </details>}
  </div>;
}
