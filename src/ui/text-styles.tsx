/* City Map Studio — Typographie type et réglage détaillé de chaque texte (#197) : un type règle d'un coup police, ombre et contour de tous les textes ;
 * chaque texte (titre, sous-titre, coordonnées, dédicace, noms, date, légendes de la chronologie) peut ensuite s'en écarter : police, graisse, italique,
 * couleur, opacité, ombre (avec flou) et contour. Les écarts se lisent dans `typography.lines`, le réglage commun du type dans `typography.all`
 * (résolus par `lineFx`, src/render/poster-text.ts). Le panneau se déduit du document : un geste passe par update() et redessine l'affiche. */
import {render} from 'preact';
import {useState} from 'preact/hooks';
import {FONTS, FONT_CATS, FONT_LIST} from '../content/config.js';
import {TEXT_STYLE_KEYS} from '../content/enums.js';
import {TYPO_TYPES, typoType} from '../content/typo-types.js';
import {doc} from '../core/doc/state.js';
import type {LineStyle} from '../core/doc/schema.js';
import {parts, revision, update} from '../core/doc/store.js';
import {toast} from '../core/dom.js';
import {loadFonts} from '../render/fonts.js';
import {lineFx} from '../render/poster-text.js';
import {saveState} from '../storage/documents.js';
import {scheduleOver} from '../view/preview.js';
import {Segmented} from './components/segmented.js';
import {Slider} from './components/slider.js';

type Key = (typeof TEXT_STYLE_KEYS)[number];
const NAMES: Record<Key, string> = {title: 'Titre', subtitle: 'Sous-titre', coords: 'Coordonnées', dedication: 'Dédicace', names: 'Noms', date: 'Date', legend: 'Légendes'};
const INKS = [['#111111', 'Noir'], ['#2C2A29', 'Encre'], ['#24365A', 'Bleu nuit'], ['#B5654B', 'Terracotta'], ['#C5A059', 'Or'], ['#F3EAD8', 'Crème'], ['#FFFFFF', 'Blanc']];
const FX_INKS = [['#000000', 'Noir'], ['#2C2A29', 'Encre'], ['#8B6B4A', 'Sépia'], ['#C5A059', 'Or'], ['#36E3FF', 'Cyan'], ['#FF4FD8', 'Rose'], ['#FFFFFF', 'Blanc']];
const done = () => { saveState(); void loadFonts().then(scheduleOver); scheduleOver(); };
const lines = () => doc.style.typography.lines as Record<string, LineStyle | undefined>;

/** Écrit un écart d'un texte (valeur `undefined` : retour à l'héritage) ; un texte sans écart disparaît de la liste */
export function setLine(k: Key, patch: Partial<LineStyle>): void {
  update(s => {
    const L = s.style.typography.lines as Record<string, LineStyle | undefined>, cur: Record<string, unknown> = {...(L[k] || {}), ...patch};
    for (const f of Object.keys(cur)) if (cur[f] === undefined) delete cur[f];
    if (Object.keys(cur).length) L[k] = cur as LineStyle; else delete L[k];
  });
  done();
}
/** Applique une typographie type : polices du titre et du texte, réglage commun, et efface les écarts par texte (« Annuler » les rend) */
export function applyTypoType(id: string): void {
  const t = typoType(id); if (!t) return;
  update(s => {
    const ty = s.style.typography;
    ty.type = t.id; ty.fontTitle = t.title === t.font ? '' : t.title; ty.font = t.font; ty.all = {...t.all} as LineStyle; ty.lines = {};
    ty.illusText.style = 'font';
  });
  done(); toast(`Typographie « ${t.name} » appliquée · « Annuler » pour revenir`);
}
const eff = (k: Key, f: keyof LineStyle) => lineFx(k)?.[f];
const fmt = (v: number) => String(Math.round(v * 10) / 10).replace('.', ',');

function Ink({id, label, list, value, onPick, auto}: {id: string; label: string; list: string[][]; value: string | undefined; onPick: (v: string | undefined) => void; auto: string}) {
  const own = value !== undefined && !list.some(([h]) => h.toLowerCase() === value.toLowerCase());
  return <div class="swrow"><span id={id + '-l'}>{label}</span>
    <div class="swatches" id={id} role="group" aria-labelledby={id + '-l'}>
      <button type="button" class={'sw auto' + (value === undefined ? ' on' : '')} aria-pressed={value === undefined} title={auto} aria-label={label + ' : ' + auto} onClick={() => onPick(undefined)}><span>Auto</span></button>
      {list.map(([hex, name]) => { const on = value?.toLowerCase() === hex.toLowerCase();
        return <button type="button" key={hex} data-v={hex} class={'sw' + (on ? ' on' : '')} title={name} aria-label={`${label} : ${name}`} aria-pressed={on} style={{background: hex}} onClick={() => onPick(hex)} />; })}
      <label class={'sw custom' + (own ? ' on' : '')} title="Autre couleur"><input type="color" aria-label={`${label} : autre couleur`} value={value ?? '#000000'} onInput={e => onPick((e.currentTarget as HTMLInputElement).value.toUpperCase())} /></label>
    </div></div>;
}

/** Ombre ou contour d'un texte : hérité, aucun ou personnalisé (couleur, décalage, flou, épaisseur) */
function FxEditor({k, kind}: {k: Key; kind: 'shadow' | 'stroke'}) {
  const own = lines()[k]?.[kind], inh = doc.style.typography.all?.[kind], mode = own === undefined ? 'inherit' : own === null ? 'none' : 'custom', cur = own ?? inh ?? undefined;
  const shadow = kind === 'shadow', id = `ts-${kind}`, label = shadow ? 'Ombre' : 'Contour';
  const base = shadow ? {color: '#000000', dx: 4, dy: 4, blur: 0} : {color: '#FFFFFF', w: 3};
  const set = (patch: Record<string, unknown>) => setLine(k, {[kind]: {...(cur || base), ...patch}} as Partial<LineStyle>);
  const c = cur as Record<string, number | string> | undefined;
  return <>
    <Segmented id={id + '-mode'} label={label + ' : ' + NAMES[k]} value={mode} onChange={v => v === 'inherit' ? setLine(k, {[kind]: undefined} as Partial<LineStyle>) : v === 'none' ? setLine(k, {[kind]: null} as Partial<LineStyle>) : set({})}
      options={[{value: 'inherit', label: inh ? `${label} du type` : 'Comme les autres'}, {value: 'none', label: 'Aucun'}, {value: 'custom', label: 'Réglé'}]} />
    {mode === 'custom' && c && <>
      <Ink id={id + '-ink'} label={'Couleur : ' + label.toLowerCase()} list={FX_INKS} value={c.color as string} auto="Noir" onPick={v => set({color: v ?? base.color})} />
      {shadow ? <>
        <Slider id={id + '-dx'} label="Décalage horizontal" min={-15} max={15} step={0.5} value={c.dx as number} format={fmt} unit=" %" onInput={v => set({dx: v})} />
        <Slider id={id + '-dy'} label="Décalage vertical" min={-15} max={15} step={0.5} value={c.dy as number} format={fmt} unit=" %" onInput={v => set({dy: v})} />
        <Slider id={id + '-blur'} label="Flou" min={0} max={30} step={0.5} value={c.blur as number} format={fmt} unit=" %" onInput={v => set({blur: v})} />
      </> : <Slider id={id + '-w'} label="Épaisseur du contour" min={0.5} max={15} step={0.5} value={c.w as number} format={fmt} unit=" %" onInput={v => set({w: v})} />}
    </>}
  </>;
}

/** Typographies types : préréglages nommés (un toucher règle polices, ombre et contour de tous les textes) */
export function TypoTypes() {
  parts.style.value; revision.value;
  const ty = doc.style.typography, cur = typoType(ty.type), title = (doc.texts.title || '').trim() || 'Blois';
  return <>
    <div class="fonts typos" id="typo-types" role="radiogroup" aria-label="Typographies types">
      {TYPO_TYPES.map(t => <button type="button" role="radio" key={t.id} data-v={t.id} class={t.id === cur?.id ? 'on' : ''} aria-checked={t.id === cur?.id} title={t.hint} onClick={() => applyTypoType(t.id)}>
        <span class="t" style={{fontFamily: FONTS[t.title].fam}}>{title}</span><span class="d" style={{fontFamily: FONTS[t.font].fam}}>Aa</span><small>{t.name}</small></button>)}
    </div>
    <p class="hint" id="typo-types-hint">{cur ? `« ${cur.name} » : ${cur.hint}. ` : ''}Un type règle les polices, l'ombre et le contour de tous les textes ; chaque texte peut ensuite s'en écarter (« Réglage par texte »).</p>
    {cur && <div class="row"><button class="lnk" type="button" id="typo-type-reset" onClick={() => applyTypoType(cur.id)}>Revenir au type « {cur.name} » pour tous les textes</button></div>}
  </>;
}

/** Réglage détaillé d'un texte, choisi parmi les textes de l'affiche */
export function LineStyles() {
  parts.style.value; revision.value;
  const [k, setK] = useState<Key>('title'), L = lines(), own = L[k], n = Object.keys(own || {}).length, t = typoType(doc.style.typography.type);
  const dirty = (x: Key) => Object.keys(L[x] || {}).length > 0;
  const fontNow = eff(k, 'font') as string | undefined, wNow = own?.weight, italicNow = own?.italic, alpha = own?.alpha ?? eff(k, 'alpha') as number | undefined ?? 1;
  const fontOpts = FONT_CATS.filter(([c]) => c).map(([c, name]) => <optgroup key={c} label={name}>{FONT_LIST.filter(f => f[2] === c).map(([f, fn]) => <option key={f} value={f}>{fn}</option>)}</optgroup>);
  return <>
    <div class="chips" id="ts-keys" role="group" aria-label="Texte à régler">
      {TEXT_STYLE_KEYS.map(x => <button type="button" key={x} data-v={x} class={'chip' + (x === k ? ' on' : '')} aria-pressed={x === k} onClick={() => setK(x)}>{NAMES[x]}{dirty(x) ? ' •' : ''}</button>)}
    </div>
    <p class="hint" id="ts-hint">{n ? `« ${NAMES[k]} » s'écarte ${t ? `du type « ${t.name} »` : 'des autres textes'} (${n} réglage${n > 1 ? 's' : ''}).` : `« ${NAMES[k]} » suit ${t ? `le type « ${t.name} »` : 'la police et le style des autres textes'}.`}
      {k === 'legend' ? ' Légendes : lieux de la chronologie et de la frise.' : ''}</p>
    <div class="field"><label for="ts-font">Police</label>
      <select id="ts-font" value={fontNow ?? ''} onChange={e => { const v = (e.currentTarget as HTMLSelectElement).value; setLine(k, {font: v || undefined}); }}>
        <option value="">Comme le {k === 'title' ? 'titre de l\'affiche' : 'texte de l\'affiche'}</option>{fontOpts}</select></div>
    <Segmented id="ts-weight" label="Graisse" value={wNow === undefined ? 'auto' : String(wNow)} onChange={v => setLine(k, {weight: v === 'auto' ? undefined : (+v as 400 | 700)})}
      options={[{value: 'auto', label: 'Auto'}, {value: '400', label: 'Normale'}, {value: '700', label: 'Grasse'}]} />
    <Segmented id="ts-italic" label="Italique" value={italicNow === undefined ? 'auto' : italicNow ? 'on' : 'off'} onChange={v => setLine(k, {italic: v === 'auto' ? undefined : v === 'on'})}
      options={[{value: 'auto', label: 'Auto'}, {value: 'off', label: 'Droit'}, {value: 'on', label: 'Italique'}]} />
    {k !== 'legend' && <Slider id="ts-size" label="Taille" min={30} max={250} step={5} value={(doc.style.typography.textScale as Record<string, number>)[k] ?? 100} format={v => v + ' %'}
      onInput={v => { update(s => { (s.style.typography.textScale as Record<string, number>)[k] = v; }); done(); }} />}
    <Ink id="ts-color" label="Couleur" list={INKS} value={own?.color ?? eff(k, 'color') as string | undefined} auto="Couleur Texte du thème" onPick={v => setLine(k, {color: v})} />
    <Slider id="ts-alpha" label="Opacité" min={0.1} max={1} step={0.05} value={alpha} format={v => Math.round(v * 100) + ' %'} onInput={v => setLine(k, {alpha: v >= 1 ? undefined : v})} />
    <p class="sublbl">Ombre</p><FxEditor k={k} kind="shadow" />
    <p class="sublbl">Contour</p><FxEditor k={k} kind="stroke" />
    <div class="row"><button class="lnk" type="button" id="ts-reset" hidden={!n} onClick={() => { update(s => { delete (s.style.typography.lines as Record<string, unknown>)[k]; }); done(); }}>
      {t ? `Revenir au type « ${t.name} »` : 'Revenir au réglage commun'} pour « {NAMES[k]} »</button></div>
  </>;
}

export function mountTextStyles(): void {
  const a = document.getElementById('look-typotype-root'), b = document.getElementById('look-textstyle-root');
  if (a) render(<TypoTypes />, a);
  if (b) render(<LineStyles />, b);
}
