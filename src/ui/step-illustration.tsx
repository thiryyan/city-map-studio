/* City Map Studio — Section Illustration de l'étape L'allure (Horizon 2, lot 2, #126) : composition (Carte + illustration), prompt pour
 * l'IA (pistes, moment, saison, palette, langue), import de l'image, cadrage, qualité d'impression, retouches et filtre.
 * Le composant se déduit du document (signals par partie) et de l'état de l'illustration (IS), réactif (src/core/reactive.ts) :
 * chaque champ lu l'abonne. Les modules existants gardent l'import, la mémoire, les gestes sur l'aperçu. */
import {render} from 'preact';
import {useEffect, useState} from 'preact/hooks';
import * as C from '../content/enums.js';
import {doc} from '../core/doc/state.js';
import {parts, revision, update} from '../core/doc/store.js';
import {exportSpec} from '../core/geo/geo.js';
import {IS} from '../core/illustration-state.js';
import {illusError, pistesBusy} from '../core/illustration-signals.js';
import {toast} from '../core/dom.js';
import {buildPrompt, compoLine, scanPistes, scanWiki} from '../features/illustration-prompt.js';
import {cropPct, quality, ready} from '../render/illustration-image.js';
import {COL_NAMES, POS_NAMES} from './illustration-text.js';
import {titleRC, posOf} from '../render/illustration-text.js';
import {wiki} from '../services/wikipedia.js';
import {needConsent} from '../services/consent.js';
import {saveState} from '../storage/documents.js';
import {panelScroll} from '../view/preview.js';
import {Segmented} from './components/segmented.js';
import {Toggle} from './components/toggle.js';
import {Slider} from './components/slider.js';
import {applyField} from './field.js';
import {GRADES, importFile, pasteImage, recenter, redraw, removeImage, setMix, setStep, setWiki} from './illustration.js';
import {step} from './state.js';

const SHAPE_OPTS = [{value: 'circle', label: 'Rond'}, {value: 'heart', label: 'Cœur'}, {value: 'arch', label: 'Arche'}, {value: 'square', label: 'Carré'}, {value: 'rect', label: 'Rectangle'}];
const cutDefault = (M: {compo: string; split: string}) => M.compo === 'fade' ? 58 : M.compo === 'stacked' && M.split === 'two-thirds' ? 67 : 50;
const SVG = (d: preact.ComponentChildren) => <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">{d}</svg>;
const ICON_SCAN = SVG(<><circle cx="7" cy="7" r="4.5" fill="none" stroke="currentColor" stroke-width="1.6" /><path d="M10.5 10.5L14 14" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" /></>);
const ICON_WIKI = SVG(<><circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="1.6" /><path d="M2 8h12M8 2c2 2 2 10 0 12M8 2c-2 2-2 10 0 12" fill="none" stroke="currentColor" stroke-width="1.3" /></>);
const ICON_COPY = SVG(<><rect x="5" y="5" width="9" height="9" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.6" /><path d="M11 5V3.5A1.5 1.5 0 0 0 9.5 2h-6A1.5 1.5 0 0 0 2 3.5v6A1.5 1.5 0 0 0 3.5 11H5" fill="none" stroke="currentColor" stroke-width="1.6" /></>);
const ICON_PASTE = SVG(<><rect x="3" y="3" width="10" height="11.5" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.6" /><path d="M6 3V2h4v1" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" /></>);

const COMPOS: [string, string, string, preact.ComponentChildren][] = [
  ['medallion', 'Médaillon', 'Illustration en pleine page, carte dans une forme', <span class="mini" aria-hidden="true"><i class="il full" /><i class="mp med" /></span>],
  ['vignette', 'Vignette', 'Carte encadrée, illustration en arche', <span class="mini" aria-hidden="true"><i class="mp full" /><i class="il vig" /></span>],
  ['stacked', 'Haut / bas', 'Illustration en haut, carte en bas', <span class="mini" aria-hidden="true"><i class="il top" /><i class="mp bot" /></span>],
  ['side-by-side', 'Côte à côte', 'Affiche en paysage', <span class="mini land" aria-hidden="true"><i class="il left" /><i class="mp right" /></span>],
  ['fade', 'Fondu', "La carte émerge de l'illustration", <span class="mini" aria-hidden="true"><i class="il full" /><i class="mp fade" /></span>]];

/** Choix de la composition et réglages de ses formes */
function Compo(_: {rev: number}) {
  const M = parts.illustration.value.mix;
  return <div id="illustration-compo" hidden={IS.step !== 'compo'}>
    <h3>Composition</h3>
    <div class="compos" id="compo-seg" role="group" aria-label="Composition de l'affiche">
      {COMPOS.map(([k, n, d, ico]) => <button type="button" key={k} data-v={k} class={M.compo === k ? 'on' : ''} aria-pressed={M.compo === k} onClick={() => setMix('compo', k)}>{ico}{n}<small>{d}</small></button>)}
    </div>
    <div id="hb-opts" hidden={M.compo !== 'stacked'}>
      <h3>Partage de l'affiche</h3>
      <Segmented id="mix-split-seg" label="Part de l'illustration" value={M.split} onChange={v => setMix('split', v)} options={[{value: 'half', label: 'Moitié · moitié'}, {value: 'two-thirds', label: 'Deux tiers · un tiers'}]} />
    </div>
    <div id="med-opts" hidden={M.compo !== 'medallion'}>
      <h3>Forme de la carte</h3>
      <Segmented id="mix-shape-seg" label="Forme de la carte" value={M.shape} onChange={v => setMix('shape', v)} options={SHAPE_OPTS} />
      <h3>Position de la carte</h3>
      <Segmented id="mix-pos-seg" label="Position de la carte" value={M.pos} onChange={v => setMix('pos', v)} options={[{value: 'top', label: 'Haut'}, {value: 'middle', label: 'Centre'}, {value: 'bottom', label: 'Bas'}]} />
    </div>
    <div id="vig-opts" hidden={M.compo !== 'vignette'}>
      <h3>Forme de la vignette</h3>
      <Segmented id="mix-vshape-seg" label="Forme de la vignette" value={M.vshape} onChange={v => setMix('vshape', v)} options={SHAPE_OPTS} />
    </div>
    <div id="mix-free" hidden={M.compo !== 'medallion' && M.compo !== 'vignette'}>
      <Slider id="slider-mix-size" outId="out-mix-size" label={M.swap ? 'Taille de l’illustration' : M.compo === 'vignette' ? 'Taille de la vignette' : 'Taille de la carte'} min={20} max={150} step={5} value={M.size} format={v => v + ' %'} onInput={v => setMix('size', v)} />
      <Slider id="slider-mix-px" outId="out-mix-px" label="Position horizontale" min={0} max={100} value={M.px ?? (M.compo === 'vignette' ? 100 : 50)} format={v => v + ' %'} onInput={v => setMix('px', v)} />
      <Slider id="slider-mix-py" outId="out-mix-py" label="Position verticale" min={0} max={100} value={M.py ?? (M.compo === 'vignette' ? 0 : ({top: 15, middle: 50, bottom: 90} as Record<string, number>)[M.pos] ?? 50)} format={v => v + ' %'} onInput={v => setMix('py', v)} />
    </div>
    <div id="mix-cut" hidden={M.compo !== 'stacked' && M.compo !== 'side-by-side' && M.compo !== 'fade'}>
      <Slider id="slider-mix-cut" outId="out-mix-cut" label={M.compo === 'side-by-side' ? 'Ligne de jonction (largeur)' : 'Ligne de jonction (hauteur)'} min={15} max={85} value={M.cut ?? cutDefault(M)} format={v => v + ' %'} onInput={v => setMix('cut', v)} />
    </div>
    <div hidden={M.px == null && M.py == null && M.cut == null && M.size === 100}><button class="btn wide mt8" type="button" id="btn-mix-reset" onClick={() => { for (const k of ['px', 'py', 'cut']) setMix(k, null); setMix('size', 100); }}>Remettre taille et position de la composition</button></div>
    <Toggle id="mix-swap" label="Échanger carte et illustration" checked={M.swap} onChange={v => setMix('swap', v)} />
    <div class="cur mt10"><b>Transmis au prompt</b><span class="mono" id="compo-prompt">{'« ' + compoLine(doc) + ' »'}</span></div>
    <p class="hint">Couleurs de la carte d'après l'illustration : étape L'allure, « Couleurs d'après une image ». Dans l'autre sens, la palette « Thème de l'affiche » de l'étape Prompt transmet à l'IA les couleurs de la carte.</p>
    <button class="btn wide mt8" type="button" id="btn-to-prompt" onClick={() => setStep('prompt')}>Étape suivante : le prompt</button>
  </div>;
}

/** Prompt : pistes, moment, saison, palette, langue ; texte à copier */
function Prompt(_: {rev: number}) {
  const P = parts.illustration.value.prompt, [online, setOnline] = useState(navigator.onLine !== false), [draft, setDraft] = useState('');
  useEffect(() => { const on = () => setOnline(true), off = () => setOnline(false); addEventListener('online', on); addEventListener('offline', off); return () => { removeEventListener('online', on); removeEventListener('offline', off); }; }, []);
  const set = (f: string, v: string) => { update(s => { (s.illustration.prompt as Record<string, unknown>)[f] = v; }); saveState(); };
  const setHints = (h: string[]) => { update(s => { s.illustration.prompt.hints = h; }); saveState(); };
  const sug = IS.found.filter(x => !P.hints.includes(x));
  const shown = IS.step === 'prompt' && step.value === 'look';
  const text = shown ? buildPrompt(doc) : '';
  const T = posOf(), d = exportSpec(), copy = async () => {
    const msg = 'Prompt copié : collez-le dans votre IA';
    try { await navigator.clipboard.writeText(text); toast(msg); }
    catch (_) { const o = document.getElementById('prompt-out') as HTMLTextAreaElement; o.focus(); o.select(); let ok = false; try { ok = document.execCommand('copy'); } catch (__) { /* refusé */ }
      toast(ok ? msg : 'Copie refusée par le navigateur : le prompt est sélectionné, copiez-le (Ctrl + C)', !ok); }
  };
  return <div id="illustration-prompt" hidden={IS.step !== 'prompt'}>
    <p class="hint">L'illustration est créée par l'IA de votre choix : l'application rédige la demande, vous l'y collez, puis vous importez l'image obtenue à l'étape 2.</p>
    <h3>Pistes à proposer à l'IA <small class="opt">facultatif</small></h3>
    <div class="chips" id="lead-chips" role="group" aria-label="Pistes">
      <button type="button" class={'chip' + (!P.hints.length ? ' on' : '')} aria-pressed={!P.hints.length} onClick={() => setHints([])}>L’IA propose</button>
      {P.hints.map(p => <button type="button" key={p} class="chip on" aria-pressed="true" aria-label={`Retirer la piste « ${p} »`} onClick={() => setHints(P.hints.filter(x => x !== p))}>{p}<span class="x" aria-hidden="true"> ✕</span></button>)}
    </div>
    <button class="btn wide mt8" type="button" id="btn-scan-leads" disabled={pistesBusy.value} onClick={scanPistes}>{ICON_SCAN}<span>{pistesBusy.value ? 'Lecture de la carte…' : 'Trouver des pistes dans la carte'}</span></button>
    <div class="chips mt8" id="lead-sugg" role="group" aria-label="Pistes trouvées dans la carte" hidden={!sug.length}>
      {sug.map(x => <button type="button" key={x} class="chip" aria-label={`Ajouter la piste « ${x} »`}
        onClick={() => { if (P.hints.length < C.PISTES_MAX && !P.hints.includes(x)) setHints([...P.hints, x]); else toast(`${C.PISTES_MAX} pistes au plus`, true); }}>{'+ ' + x}</button>)}
    </div>
    <p class="hint">Monuments, cours d'eau, sommets et paysages autour du lieu, lus dans la carte (avec le moteur Fichier : dans les données importées). Touchez une piste pour l'ajouter.</p>
    <label class="tog mt8">Chercher aussi dans Wikipédia<input type="checkbox" id="wiki-on" checked={IS.wikiOn}
      onChange={e => { const on = (e.currentTarget as HTMLInputElement).checked;
        if (!on) { wiki.cancel(); setWiki(false); return; }
        if (needConsent(() => setWiki(true))) setWiki(true); else (e.currentTarget as HTMLInputElement).checked = false; }} /></label>
    <div id="wiki-box" hidden={!IS.wikiOn}>
      <button class="btn wide mt6" type="button" id="btn-wiki-leads" disabled={!online || IS.wikiBusy} onClick={scanWiki}>{ICON_WIKI}<span>{IS.wikiBusy ? 'Recherche dans Wikipédia…' : 'Lieux remarquables (Wikipédia)'}</span></button>
      <p class="hint" id="wiki-hint" aria-live="polite">{IS.wikiBusy ? 'Recherche en cours (10 s au plus)…' : !online ? 'Hors ligne : la recherche Wikipédia reviendra avec le réseau ; les pistes de la carte restent disponibles.' : 'Articles de Wikipédia situés autour du lieu, classés par notoriété.'}</p>
    </div>
    <p class="hint" id="wiki-priv">Option désactivée par défaut. Activée, elle envoie à Wikipédia (fr.wikipedia.org) les seules coordonnées du lieu, avec votre adresse IP ; les lieux les plus connus alentour sont proposés comme pistes.</p>
    <form class="row mt8" id="lead-form" autocomplete="off" onSubmit={e => { e.preventDefault(); const v = draft.replace(/\s+/g, ' ').trim().slice(0, 80);
      if (v && !P.hints.includes(v) && P.hints.length < C.PISTES_MAX) setHints([...P.hints, v]); setDraft(''); }}>
      <input class="grow" type="text" id="lead-in" maxLength={80} enterkeyhint="done" aria-label="Ajouter une piste" placeholder="Château, port, vignobles…" value={draft} disabled={P.hints.length >= C.PISTES_MAX} onInput={e => setDraft((e.currentTarget as HTMLInputElement).value)} />
      <button class="btn" type="submit">Ajouter</button></form>
    <h3>Moment de la journée</h3>
    <Segmented id="moment-seg" wrap label="Moment de la journée" value={P.moment} onChange={v => set('moment', v)} options={C.MOMENTS.map(([k, n]) => ({value: k, label: n}))} />
    <h3>Saison</h3>
    <Segmented id="season-seg" wrap label="Saison" value={P.season} onChange={v => set('season', v)} options={C.SEASONS.map(([k, n]) => ({value: k, label: n}))} />
    <h3>Palette</h3>
    <Segmented id="palette-seg" label="Palette" value={P.palette} onChange={v => set('palette', v)} options={[{value: 'ai', label: "Proposée par l'IA"}, {value: 'theme', label: "Thème de l'affiche"}, {value: 'photo', label: "D'une photo"}]} />
    <h3>Langue du prompt</h3>
    <Segmented id="lang-seg" label="Langue du prompt" value={P.lang} onChange={v => set('lang', v)} options={[{value: 'fr', label: 'Français'}, {value: 'en', label: 'English'}]} />
    <p class="hint" id="prompt-info" aria-live="polite">{shown ? `Format demandé : ${d.name} ${doc.output.orientation === 'landscape' ? 'paysage' : 'portrait'} · zone du titre : ${POS_NAMES[titleRC(T)[0]]}, ${COL_NAMES[titleRC(T)[1]]} (étape L’allure, Mise en page).` : ''}</p>
    <h3><label for="prompt-out">Prompt</label></h3>
    <textarea id="prompt-out" class="prompt" readOnly rows={8} value={text}></textarea>
    <button class="btn pri wide mt8" id="btn-copy-prompt" type="button" onClick={copy}>{ICON_COPY}Copier le prompt</button>
    <p class="hint">Collez-le dans votre IA et répondez à ses questions. L'IA doit livrer une image sans aucun texte ni marge : le titre est posé ensuite par l'application.</p>
    <button class="btn wide mt8" type="button" id="btn-to-image" onClick={() => { setStep('image'); setTimeout(() => panelScroll.to(document.getElementById('illustration-drop'), 'nearest'), 30); }}>J'ai mon image : l'importer</button>
  </div>;
}

const FILE_TYPES = 'image/png,image/jpeg,image/webp';
/** Image : import, cadrage, qualité d'impression, retouches */
function Image(_: {rev: number}) {
  const I = parts.illustration.value, has = ready(), want = I.img, img = IS.img, [src, setSrc] = useState('');
  const canRead = !!(window.isSecureContext && navigator.clipboard && typeof navigator.clipboard.read === 'function');
  const tag = img ? img.name + img.w : '';
  useEffect(() => {
    if (!img) { setSrc(''); return; }
    let dead = false; img.prev.toBlob(b => { if (!b || dead) return; if (img.url) URL.revokeObjectURL(img.url); img.url = URL.createObjectURL(b); setSrc(img.url); });
    return () => { dead = true; };
  }, [tag]);
  const cur = doc.output.format, q = img ? quality(doc, img.w, img.h) : [], pct = img ? cropPct(doc, img.w, img.h) : 0;
  const icon: Record<string, string> = {ok: '✓', mid: '!', bad: '✕'};
  const field = (k: string, v: unknown, el?: HTMLInputElement) => applyField(k, v, el);
  const sgn = (v: number) => (v > 0 ? '+' : '') + v;
  const set = (patch: Record<string, unknown>) => { update(s => Object.assign(s.illustration, patch)); redraw(); saveState(); };
  return <div id="illustration-image" hidden={IS.step !== 'image'}>
    <div class="drop" id="illustration-drop" hidden={has}>
      <p class="kbonly"><b>Glissez votre image ici</b><br />ou collez-la (Ctrl + V) · PNG, JPEG ou WebP</p>
      <p class="touchonly"><b>Importez l'image obtenue</b><br />copiée dans votre IA, ou enregistrée dans vos photos · PNG, JPEG ou WebP</p>
      <div class="droprow"><button class="btn" type="button" id="btn-illustration-paste" hidden={!canRead} onClick={pasteImage}>{ICON_PASTE}Coller l'image</button>
        <label class="btn">Choisir un fichier<input type="file" id="illustration-in" accept={FILE_TYPES} hidden onChange={e => { const t = e.currentTarget as HTMLInputElement; if (t.files?.[0]) void importFile(t.files[0]); t.value = ''; }} /></label></div>
    </div>
    <div class="illusfile" id="illustration-file" hidden={!has}>
      <img id="illustration-thumb" alt="Miniature de l'illustration importée" src={src || undefined} />
      <div class="grow"><span id="illustration-name">{img?.name}</span><small id="illustration-info">{img ? `${img.w} × ${img.h} px · ${Math.max(1, Math.round(img.size / 1024)).toLocaleString('fr-FR')} Ko` : ''}</small></div>
      <label class="btn sm">Remplacer<input type="file" id="illustration-in2" accept={FILE_TYPES} hidden onChange={e => { const t = e.currentTarget as HTMLInputElement; if (t.files?.[0]) void importFile(t.files[0]); t.value = ''; }} /></label>
      <button class="btn sm" type="button" id="btn-illustration-del" aria-label="Retirer l'image" onClick={removeImage}>✕</button>
    </div>
    <p class="fitnote" id="illustration-missing" role="status" hidden={!(IS.missing && want)}>{IS.missing && want ? `Illustration introuvable dans ce navigateur : « ${want.name} » (${want.w} × ${want.h} px). Réimportez-la : elle a pu être effacée par le navigateur, ou l’affiche vient d’un autre appareil.` : ''}</p>
    <p class="fitnote" id="illustration-err" role="alert">{illusError.value}</p>
    <div id="illustration-tools" hidden={!has}>
      <h3>Qualité d'impression</h3>
      <ul class="quality" id="illustration-quality" aria-label="Qualité d'impression par format">
        {q.map(f => <li key={f.key} class={'q ' + f.grade + (f.key === cur ? ' cur' : '')}><span class="qi" aria-hidden="true">{icon[f.grade]}</span><b>{f.name}</b>
          <span>{`${GRADES[f.grade]} · ${f.dpi} ppp${I.upscale ? ' (lissée ×2)' : ''}${f.key === cur ? ' · format choisi' : ''}`}</span></li>)}
      </ul>
      <Toggle dataK="illustration.upscale" label="Agrandir ×2 dans le navigateur" checked={!!I.upscale} onChange={(v, el) => field('illustration.upscale', v, el)} />
      <p class="hint" id="illustration-ratio">{img ? (I.fit === 'cover' ? (pct > 1 ? `Recadrage automatique : ${pct} % de l'image hors de l'affiche.` : 'Proportions de l’image conformes à l’affiche.')
        : (pct > 1 ? `Image entière : bandes de ${pct} % de la couleur du fond.` : 'Proportions de l’image conformes à l’affiche.')) + ' Agrandir ne crée pas de détails : pour un grand format, demandez à l’IA sa plus haute résolution.' : ''}</p>
      <h3 id="h-illustration-crop">Cadrage</h3>
      <Segmented id="illustration-fit-seg" label="Cadrage de l'image" value={I.fit} onChange={v => set({fit: v, ox: 0, oy: 0})} options={[{value: 'cover', label: "Remplir l'affiche"}, {value: 'contain', label: 'Image entière'}]} />
      <Slider id="slider-illustration-zoom" outId="out-illustration-zoom" dataK="illustration.zoom" label="Zoom" min={30} max={300} step={5} value={I.zoom} format={v => v + ' %'} onInput={v => field('illustration.zoom', v)} />
      <div class="row"><p class="hint grow">Glissez l'image sur l'aperçu pour la déplacer.</p><button class="btn sm" type="button" id="btn-illustration-center" onClick={recenter}>Recentrer</button></div>
      <h3 id="h-illustration-fx">Retouches</h3>
      <Slider id="slider-illustration-bright" outId="out-illustration-bright" dataK="illustration.bright" label="Luminosité" min={-50} max={50} value={I.bright} format={sgn} onInput={v => field('illustration.bright', v)} />
      <Slider id="slider-illustration-contrast" outId="out-illustration-contrast" dataK="illustration.contrast" label="Contraste" min={-50} max={50} value={I.contrast} format={sgn} onInput={v => field('illustration.contrast', v)} />
      <Slider id="slider-illustration-satur" outId="out-illustration-satur" dataK="illustration.satur" label="Saturation" min={-50} max={50} value={I.satur} format={sgn} onInput={v => field('illustration.satur', v)} />
      <h3>Filtre vintage</h3>
      <Segmented id="illustration-vintage-seg" label="Filtre vintage" value={I.vintage} onChange={v => set({vintage: v})} options={[{value: 'none', label: 'Aucun'}, {value: 'light', label: 'Léger'}, {value: 'strong', label: 'Marqué'}]} />
      <Toggle dataK="illustration.grain" label="Grain" checked={!!I.grain} onChange={(v, el) => field('illustration.grain', v, el)} />
      <Toggle dataK="illustration.flat" label="Aplats (couleurs réduites)" checked={!!I.flat} onChange={(v, el) => field('illustration.flat', v, el)} />
    </div>
  </div>;
}

export function IllustrationSection() {
  const rev = revision.value;   // état de l'illustration (IS) et réglages dépendants du type d'affiche ; passé aux blocs pour qu'ils se redessinent
  const sub = IS.step;
  return <>
    <Segmented id="illustration-step-seg" label="Étape de l'illustration" value={sub} onChange={v => setStep(v)}
      options={[{value: 'compo', label: 'Composition', class: 'mixonly'}, {value: 'prompt', label: 'Prompt'}, {value: 'image', label: 'Image'}]} />
    <Compo rev={rev} /><Prompt rev={rev} /><Image rev={rev} />
  </>;
}

export function mountIllustration(): void {
  render(<IllustrationSection />, document.getElementById('illustration-root')!);
}
