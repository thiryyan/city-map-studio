/* City Map Studio — Lieux multiples et itinéraire (étape Le lieu, Plus de réglages, #126) : liste des lieux, import du GPX (fichier, presse-papiers,
 * texte collé), contrôle de vraisemblance, préparation de l'itinéraire avec une IA (type de parcours, étapes, boucle, langue, prompt). */
import {useState} from 'preact/hooks';
import {doc, ui} from '../core/doc/state.js';
import {parts, revision, update} from '../core/doc/store.js';
import {routeWarning} from '../core/ui-signals.js';
import {toast} from '../core/dom.js';
import {importGpx} from '../features/gpx.js';
import {addPlace, fitPlaces, movePlace} from '../features/places.js';
import {MAX_EXTRA_PLACES} from '../core/doc/schema.js';
import {routeModule} from '../features/route.js';
import {setPlacing} from '../core/port.js';
import {saveState} from '../storage/documents.js';
import {changed} from '../view/preview.js';
import {Segmented} from './components/segmented.js';
import {CLIP, COPY} from './icons.js';
import {needsPlace2} from '../content/layouts/index.js';

/** Liste des lieux (Chronologie, #152) : nom et date courte de chaque lieu, ordre modifiable, placer, retirer ; « + Ajouter un lieu » (6 au plus) ;
 *  « Cadrer tous les lieux » recadre la carte en une étape annulable */
export function PlacesList() {
  const pl = parts.places.value, extra = pl.markers2 || [], total = extra.length + 1;
  const row = (n: number, label: string, date: string, onLabel: (v: string) => void, onDate: (v: string) => void, more?: preact.ComponentChildren) =>
    <div class="prow" key={n}><b>{n}</b>
      <input type="text" value={label} placeholder={n === 1 ? 'Lieu principal (ex. Rencontre)' : 'Nom du lieu (ex. Mariage)'} aria-label={`Nom du lieu ${n}`}
        onInput={e => { onLabel((e.currentTarget as HTMLInputElement).value); changed(); }} />
      <input type="text" class="pdate" maxLength={20} value={date} placeholder="Date" aria-label={`Date du lieu ${n}`}
        onInput={e => { onDate((e.currentTarget as HTMLInputElement).value); changed(); }} />
      {total > 1 && <>
        <button type="button" class="btn sm" aria-label={`Monter le lieu ${n}`} disabled={n === 1} onClick={() => movePlace(n - 1, -1)}>↑</button>
        <button type="button" class="btn sm" aria-label={`Descendre le lieu ${n}`} disabled={n === total} onClick={() => movePlace(n - 1, 1)}>↓</button></>}
      {more}</div>;
  return <>
    <div id="m-list" class="plist">
      {row(1, pl.markerLabel || '', pl.markerDate || '', v => update(s => (s.places.markerLabel = v)), v => update(s => (s.places.markerDate = v)))}
      {extra.map((p, k) => row(k + 2, p.label || '', p.date || '', v => update(s => { s.places.markers2[k].label = v; }), v => update(s => { s.places.markers2[k].date = v; }), <>
        <button type="button" class="btn sm" onClick={() => setPlacing(true, k + 1)}>Placer</button>
        <button type="button" class="btn sm" aria-label={`Retirer le lieu ${k + 2}`} onClick={() => { update(s => { s.places.markers2.splice(k, 1); }); changed(); }}>✕</button></>))}
    </div>
    <div class="row mt6">
      <button class="btn grow" type="button" id="btn-add-place" disabled={extra.length >= MAX_EXTRA_PLACES} onClick={addPlace}>+ Ajouter un lieu</button>
      <button class="btn grow" type="button" id="btn-fit-places" disabled={!extra.length} onClick={fitPlaces}>Cadrer tous les lieux</button>
    </div>
    {extra.length >= MAX_EXTRA_PLACES && <p class="hint" id="places-max">Six lieux au plus sur une carte.</p>}
  </>;
}

const canRead = () => !!(window.isSecureContext && navigator.clipboard && typeof navigator.clipboard.readText === 'function');

/** Import du tracé et préparation avec une IA */
export function RouteImport() {
  parts.places.value; revision.value;
  const [text, setText] = useState(''), [open, setOpen] = useState(false), P = doc.places.routePrompt, warn = routeWarning.value;
  const setP = (f: string, v: unknown) => { update(s => { (s.places.routePrompt as Record<string, unknown>)[f] = v; }); saveState(); };
  const places = open ? routeModule.placesOf(doc) : [], prompt = open ? routeModule.buildRoutePrompt(doc) : '';
  const doImport = () => {
    if (!text.trim()) { toast('Collez d’abord le GPX (ou toute la réponse de l’IA) dans la zone de texte', true); document.getElementById('gpx-text')?.focus(); return; }
    if (routeModule.importGpxText(text, true)) setText('');
  };
  const paste = async () => {
    let t: string;
    try { t = await navigator.clipboard.readText(); } catch (_) { toast('Presse-papiers illisible : collez le GPX dans la zone de texte, puis « Importer »', true); document.getElementById('gpx-text')?.focus(); return; }
    if (!t || !t.trim()) { toast('Presse-papiers vide : copiez la réponse de l’IA, ou collez-la dans la zone de texte', true); return; }
    setText(t.slice(0, 2e6)); if (routeModule.importGpxText(t, true)) setText('');
  };
  const copy = async () => {
    const ok = 'Prompt copié : collez-le dans votre IA, puis rapportez le GPX';
    try { await navigator.clipboard.writeText(prompt); toast(ok); }
    catch (_) { const o = document.getElementById('route-prompt-out') as HTMLTextAreaElement; o.focus(); o.select(); let done = false; try { done = document.execCommand('copy'); } catch (__) { /* refusé */ }
      toast(done ? ok : 'Copie refusée par le navigateur : le prompt est sélectionné, copiez-le (Ctrl + C)', !done); }
  };
  const canDraw = doc.kind !== 'illustration' && !needsPlace2(doc.style.layout);   // jamais avec le gabarit Deux lieux : l'itinéraire n'y est pas dessiné
  return <>
    <button class="btn wide mb8" type="button" id="btn-route-draw" hidden={!canDraw} onClick={() => { void import('./edit-intent.js').then(m => m.editIntent.open('draw')); }}>Dessiner le tracé à la main</button>
    <label class="btn wide">Importer un tracé GPX<input type="file" id="gpx-in" accept=".gpx,application/gpx+xml,application/xml,text/xml" hidden
      onChange={e => { const t = e.currentTarget as HTMLInputElement; if (t.files?.[0]) void importGpx(t.files[0]); t.value = ''; }} /></label>
    <div class="row mt8"><button class="btn grow" type="button" id="btn-gpx-paste" hidden={!canRead()} onClick={paste}>{CLIP}Coller le GPX</button></div>
    <textarea id="gpx-text" class="prompt gpxtext mt8" rows={3} spellcheck={false} aria-label="GPX à coller (texte)" placeholder="… ou collez ici le GPX, ou toute la réponse de l'IA"
      value={text} onInput={e => setText((e.currentTarget as HTMLTextAreaElement).value)}></textarea>
    <button class="btn wide mt6" type="button" id="btn-gpx-import" onClick={doImport}>Importer le GPX collé</button>
    <p class="hint" id="route-warn" role="status" hidden={!warn}>{warn}</p>
    <details class="adv" id="route-ai" open={open} onToggle={e => setOpen((e.currentTarget as HTMLDetailsElement).open)}>
      <summary><span>Préparer l'itinéraire avec une IA</span><small>pas de GPX ? décrivez les étapes</small></summary>
      <p class="hint">L'application rédige le prompt ; collez-le dans votre IA, validez les étapes, puis rapportez le GPX (Coller le GPX).</p>
      <h3>Type de parcours</h3>
      <Segmented id="rp-kind" wrap label="Type de parcours" value={P.kind} onChange={v => setP('kind', v)} options={routeModule.KIND_NAMES.map(([value, label]) => ({value: value as 'walk', label}))} />
      <h3>Étapes</h3>
      <div id="rp-places" class="plist" role="group" aria-label="Lieux de l'affiche à reprendre comme étapes">
        {places.map((p, i) => <label class="tog" key={i}>{`${p.name} · ${p.lat.toFixed(4)}, ${p.lon.toFixed(4)}`}
          <input type="checkbox" checked={!(P.off as number[] || []).includes(i)}
            onChange={e => { const off = new Set<number>(P.off as number[]); (e.currentTarget as HTMLInputElement).checked ? off.delete(i) : off.add(i); setP('off', [...off].sort()); }} /></label>)}
      </div>
      <textarea id="rp-extra" class="prompt gpxtext plain mt8" rows={2} maxLength={400} aria-label="Autres étapes souhaitées" placeholder="Pont des Arts, puis le Marais, dîner rue…"
        value={P.extra} onInput={e => setP('extra', (e.currentTarget as HTMLTextAreaElement).value.slice(0, routeModule.EXTRA_MAX))}></textarea>
      <h3>Parcours</h3>
      <Segmented id="rp-loop" label="Boucle ou aller simple" value={P.loop ? '1' : '0'} onChange={v => setP('loop', v === '1')} options={[{value: '0', label: 'Aller simple'}, {value: '1', label: 'Boucle'}]} />
      <h3>Langue du prompt</h3>
      <Segmented id="rp-lang" label="Langue du prompt d'itinéraire" value={P.lang} onChange={v => setP('lang', v)} options={[{value: 'fr', label: 'Français'}, {value: 'en', label: 'English'}]} />
      <h3><label for="route-prompt-out">Prompt</label></h3>
      <textarea id="route-prompt-out" class="prompt" readOnly rows={8} value={prompt}></textarea>
      <button class="btn pri wide mt8" id="btn-copy-route" type="button" onClick={copy}>{COPY}Copier le prompt</button>
      <p class="hint">Les tracés des IA restent approximatifs. Pour un tracé exact, préférez un calculateur d'itinéraire qui exporte un GPX (par exemple Komoot, Visorando, OpenRouteService, BRouter ou uMap), puis « Importer un tracé GPX ».</p>
    </details>
  </>;
}
void ui;
