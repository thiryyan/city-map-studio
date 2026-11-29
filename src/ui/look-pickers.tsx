/* City Map Studio — Sélecteurs visuels de l'étape L'allure et du repère (Horizon 2, lot 2, #126) : ambiances, thème, gabarit, duos et
 * polices, papier, 12 teintes, cartes et couleur du repère. Chaque choix se déduit du document (signals par partie) ; les vignettes
 * se redessinent quand l'étape est affichée et que le document ou `thumbEpoch` change (plus de commandes refreshCards, refreshColors,
 * syncFonts). */
import {render} from 'preact';
import {useEffect, useRef, useState} from 'preact/hooks';
import {AMBIANCES, COLOR_LABELS, DUOS, FONTS, FONT_CATS, FONT_LIST, LAYOUTS, MARKERS, MARKER_COLORS, TEXTURES, THEMES, THEME_CATS} from '../content/config.js';
import {contrast} from '../core/color.js';
import {doc} from '../core/doc/state.js';
import {parts, revision, update} from '../core/doc/store.js';
import {emit} from '../core/events.js';
import {thumbEpoch} from '../core/thumbs.js';
import {cmpSnap, noteChange} from '../features/compare.js';
import {applyAmbiance, setLayout} from '../features/presets.js';
import {drawMarker} from '../render/poster.js';
import {textStyle} from '../render/illustration-text.js';
import {loadFonts} from '../render/fonts.js';
import {saveState} from '../storage/documents.js';
import {changed, drawTexture, scheduleOver} from '../view/preview.js';
import {thumb} from '../view/thumbnails.js';
import {colorChanged} from './panel.js';
import {step, type StepId} from './state.js';

/** Vignette : dessinée une fois l'étape affichée, 120 ms après le dernier changement du document */
function Thumb({on, w = 70, h = 99, draw}: {on: StepId; w?: number; h?: number; draw: (cv: HTMLCanvasElement) => void}) {
  const ref = useRef<HTMLCanvasElement>(null), visible = step.value === on;
  const key = visible ? `${revision.value}|${thumbEpoch.value}` : '';
  useEffect(() => {
    if (!visible || !ref.current) return;
    const cv = ref.current, t = setTimeout(() => draw(cv), 120);
    return () => clearTimeout(t);
  }, [key, visible]);
  return <canvas ref={ref} width={w} height={h} />;
}

/** Couleurs ou papier changés par un choix : papier redessiné, auditeurs prévenus (couleur « Auto » des textes) */
const colorsApplied = () => { drawTexture(); emit('colors:changed'); };
const themeMarker = () => (THEMES[doc.style.theme]?.c.marker || doc.style.colors.marker).toUpperCase();

export function Ambiances() {
  const st = parts.style.value, ty = st.typography, land = parts.output.value.orientation === 'landscape';
  return <div class="fonts ambs" id="ambiances" role="group" aria-label="Ambiances">
    {AMBIANCES.map(([k, n, p]) => {
      const on = st.theme === p.theme && st.layout === p.layout && ty.font === p.font && (ty.fontTitle || '') === p.fontTitle && st.markerStyle === p.markerStyle;
      return <button type="button" key={k} data-v={k} class={(on ? 'on' : '') + (land ? ' land' : '')} aria-pressed={on} onClick={() => applyAmbiance(k)}>
        <Thumb on="look" draw={cv => thumb(cv, {'style.layout': p.layout, 'style.colors': THEMES[p.theme].c, 'style.typography.font': p.font, 'style.typography.fontTitle': p.fontTitle, 'style.markerStyle': p.markerStyle})} />
        <small>{n}</small></button>;
    })}
  </div>;
}

export function Layouts() {
  const cur = parts.style.value.layout;
  return <div class="cards" id="layouts" role="group" aria-label="Gabarits">
    {LAYOUTS.map(([k, n]) => <button type="button" key={k} data-v={k} class={'card' + (k === cur ? ' on' : '')} aria-pressed={k === cur} onClick={() => setLayout(k)}>
      <Thumb on="look" draw={cv => thumb(cv, {'style.layout': k})} />{n}</button>)}
  </div>;
}

/** Thème : section repliée par défaut (état mémorisé, cms:themeOpen), catégories et cartes de thèmes ; avertissement de contraste */
export function ThemeBox() {
  const st = parts.style.value, [cat, setCat] = useState('');
  const open = useRef<HTMLDetailsElement>(null);
  useEffect(() => { try { if (localStorage.getItem('cms:themeOpen') === '1' && open.current) open.current.open = true; } catch (_) { /* sans localStorage */ } }, []);
  return <>
    <details class="adv" id="themeBox" ref={open} onToggle={e => { try { (e.currentTarget as HTMLDetailsElement).open ? localStorage.setItem('cms:themeOpen', '1') : localStorage.removeItem('cms:themeOpen'); } catch (_) { /* sans localStorage */ } }}>
      <summary><span>Thème</span><small id="themeCur">{THEMES[st.theme]?.name || ''}</small></summary>
      <div class="chips fcats" id="themeCats" role="group" aria-label="Catégories de thèmes">
        {THEME_CATS.map(([k, n]) => <button type="button" key={k} data-v={k} class={'chip' + (k === cat ? ' on' : '')} aria-pressed={k === cat} onClick={() => setCat(k)}>{n}</button>)}
      </div>
      <div class="themes" id="themes" role="group" aria-label="Thèmes">
        {Object.entries(THEMES).map(([k, t]) => <button type="button" key={k} data-v={k} data-cat={t.cat} class={'theme' + (k === st.theme ? ' on' : '')} aria-pressed={k === st.theme}
          hidden={!!cat && t.cat !== cat}
          onClick={() => { const before = cmpSnap(); update(s => (s.style.theme = k)); update(s => (s.style.colors = {...t.c})); noteChange(before, {theme: true}); colorsApplied(); changed({all: true, cards: true}); }}>
          <span class="sw">{(['paper', 'land', 'water', 'roadMajor', 'marker'] as const).map(c => <i key={c} style={{background: t.c[c]}} />)}</span><span class="n">{t.name}</span></button>)}
      </div>
      <p class="hint illusonly">Le thème donne le papier et la couleur « Auto » des textes (étape L'allure, Plus de réglages).</p>
    </details>
    <ContrastWarn />
  </>;
}
function ContrastWarn() {
  const c = parts.style.value.colors, w: string[] = [];
  if (contrast(c.roadMajor, c.land) < 3) w.push('les rues principales ressortent peu sur la terre');
  if (contrast(c.text, c.paper) < 4.5) w.push('le texte manque de contraste avec le papier');
  if (contrast(c.marker, c.land) < 1.8) w.push('le repère se distingue mal de la carte');
  return <p class="fitnote" id="contrastWarn" aria-live="polite">{w.length ? `⚠ À l'impression, ${w.join(' ; ')}.` : ''}</p>;
}

export function Textures() {
  const cur = parts.style.value.texture;
  return <div class="chips" id="textures">
    {TEXTURES.map(([k, n]) => <button type="button" key={k} data-v={k} class={'chip' + (k === cur ? ' on' : '')} aria-pressed={k === cur}
      onClick={() => { const before = cmpSnap(); update(s => (s.style.texture = k)); noteChange(before, `le papier « ${n} »`); drawTexture(); saveState(); }}>{n}</button>)}
  </div>;
}

export function Colors12() {
  const c = parts.style.value.colors as Record<string, string>;
  return <div class="colors" id="colors">
    {Object.entries(COLOR_LABELS).map(([k, n]) => <label key={k}><input type="color" data-c={k} value={c[k]}
      onInput={e => { update(s => ((s.style.colors as Record<string, string>)[k] = (e.currentTarget as HTMLInputElement).value.toUpperCase())); colorChanged(k); }} /><span>{n}</span></label>)}
  </div>;
}

/** Polices : un choix rejoue le chargement des polices puis redessine */
const picked = async () => { saveState(); await loadFonts(); scheduleOver(); };
const SAMPLE = (k: string) => (k ? {fontFamily: FONTS[k].fam, fontSize: FONTS[k].scale ? (1.25 * FONTS[k].scale!).toFixed(2) + 'rem' : ''} : {});

export function Duos() {
  const ty = parts.style.value.typography; revision.value;
  const title = (doc.texts.title || '').trim() || 'Blois', x = (doc.texts.names || '').trim() || (doc.texts.dedication || '').trim() || 'Aa';
  const vint = !!textStyle().vint, duo = DUOS.find(([, , ft, fx]) => fx === ty.font && (ty.fontTitle || ty.font) === ft), cur = vint ? '*vintage' : duo ? duo[0] : '—';
  const auto = ty.illusText.style === 'auto';
  return <>
    <div class="fonts duos" id="duos" role="radiogroup" aria-label="Duo de polices">
      {DUOS.map(([k, n, ft, fx]) => <button type="button" role="radio" key={k} data-v={k} class={k === cur ? 'on' : ''} aria-checked={k === cur}
        onClick={() => { update(s => (s.style.typography.fontTitle = ft === fx ? '' : ft)); update(s => (s.style.typography.font = fx)); update(s => (s.style.typography.illusText.style = 'font')); void picked(); }}>
        <span class="t" style={{fontFamily: FONTS[ft].fam}}>{title}</span><span class="d" style={{fontFamily: FONTS[fx].fam}}>{x}</span><small>{n}</small></button>)}
      <button type="button" role="radio" data-v="*vintage" class={cur === '*vintage' ? 'on' : ''} aria-checked={cur === '*vintage'}
        onClick={() => { update(s => (s.style.typography.illusText.style = 'vintage')); emit('state:synced'); void picked(); }}>
        <span class="t" style={{fontFamily: FONTS.bebas.fam}}>{title}</span><span class="d" style={{fontFamily: FONTS[ty.font].fam}}>{x}</span><small>Vintage</small></button>
    </div>
    <p class="hint" id="titleAuto" aria-live="polite" hidden={!auto}>{auto ? `Titre automatique : ${doc.kind === 'map' ? 'police choisie sur une carte (Vintage sur une affiche illustrée)' : 'Vintage sur une affiche illustrée (police choisie sur une carte)'}. Touchez une police ou Vintage pour le fixer dans les trois types d’affiche.` : ''}</p>
  </>;
}

/** Police du titre et du texte, par catégories */
export function Fonts() {
  const ty = parts.style.value.typography, [cat, setCat] = useState(''); revision.value;
  const title = (doc.texts.title || '').trim() || 'Blois', x = (doc.texts.names || '').trim() || (doc.texts.dedication || '').trim() || 'Aa';
  const vint = !!textStyle().vint, curTitle = vint ? '*vintage' : ty.fontTitle || '';
  const hide = (c?: string) => !!cat && !!c && c !== cat;
  const FBtn = ({v, c, sample, on, onClick, label}: {v: string; c?: string; sample: string; on: boolean; onClick: () => void; label: string}) =>
    <button type="button" role="radio" data-v={v} data-cat={c} class={on ? 'on' : ''} aria-checked={on} hidden={hide(c)} onClick={onClick}>
      <span class="smp" style={SAMPLE(v === '*vintage' ? 'bebas' : v)}>{sample}</span><small>{label}</small></button>;
  return <>
    <h3 id="hFonts">Polices</h3>
    <div class="chips fcats" id="fontCats" role="group" aria-label="Catégories de polices">
      {FONT_CATS.map(([k, n]) => <button type="button" key={k} class={'chip' + (k === cat ? ' on' : '')} aria-pressed={k === cat} onClick={() => setCat(k)}>{n}</button>)}
    </div>
    <p class="sublbl">Police du titre</p>
    <div class="fonts" id="fontTitleSeg" role="radiogroup" aria-label="Police du titre">
      <FBtn v="*vintage" sample={title} on={curTitle === '*vintage'} label="Vintage" onClick={() => { update(s => (s.style.typography.illusText.style = 'vintage')); emit('state:synced'); void picked(); }} />
      <FBtn v="" sample="= texte" on={curTitle === ''} label="Comme le texte" onClick={() => { update(s => (s.style.typography.fontTitle = '')); update(s => (s.style.typography.illusText.style = 'font')); void picked(); }} />
      {FONT_LIST.map(([k, n, c]) => <FBtn key={k} v={k} c={c} sample={title} on={curTitle === k} label={n}
        onClick={() => { update(s => (s.style.typography.fontTitle = k === doc.style.typography.font ? '' : k)); update(s => (s.style.typography.illusText.style = 'font')); void picked(); }} />)}
    </div>
    <p class="sublbl">Police du texte</p>
    <div class="fonts" id="fontSeg" role="radiogroup" aria-label="Police du texte">
      {FONT_LIST.map(([k, n, c]) => <FBtn key={k} v={k} c={c} sample={x} on={ty.font === k} label={n}
        onClick={() => { if (!doc.style.typography.fontTitle && FONTS[k].script) update(s => (s.style.typography.fontTitle = doc.style.typography.font)); update(s => (s.style.typography.font = k)); if (doc.style.typography.fontTitle === k) update(s => (s.style.typography.fontTitle = '')); void picked(); }} />)}
    </div>
    <p class="hint">Une police manuscrite n'est jamais mise en capitales : réservez-la à la dédicace et aux noms.</p>
  </>;
}

/** Repère : cartes de styles (vignettes), couleur (puces et sélecteur) */
export function MarkerCards() {
  const cur = parts.style.value.markerStyle;
  return <div class="marks cards" id="marks" role="group" aria-label="Styles de repère">
    {MARKERS.map(([k, n]) => <button type="button" key={k} data-v={k} class={'card' + (k === cur ? ' on' : '')} aria-pressed={k === cur}
      onClick={() => { update(s => (s.style.markerStyle = k)); changed({cards: true}); }}>
      <Thumb on="place" w={96} h={96} draw={cv => { const col = doc.style.colors.marker.toUpperCase() === '#FFFFFF' ? '#999' : doc.style.colors.marker, ctx = cv.getContext('2d')!;
        ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, 96, 96); drawMarker(ctx, 48, k === 'pin' ? 72 : 50, k === 'pin' ? 42 : 58, {style: k, color: col, fill: doc.style.markerFill, opacity: 1, facet: '#fff'}); }} />{n}</button>)}
  </div>;
}
export function MarkerColors() {
  const mk = parts.style.value.colors.marker.toUpperCase(); let any = false;
  const chips = [['Auto', 'auto', 'Auto : couleur Repère du thème'], ...MARKER_COLORS] as string[][];
  return <>
    <h3>Couleur</h3>
    <div class="row">
      <div class="chips grow" id="mColors">
        {chips.map(([n, v, t]) => { const on = !any && (v === 'auto' ? themeMarker() === mk : v.toUpperCase() === mk); any = any || on;
          return <button type="button" key={v} data-v={v} title={t || n} class={'chip' + (on ? ' on' : '')} aria-pressed={on}
            onClick={() => { update(s => (s.style.colors.marker = v === 'auto' ? themeMarker() : v)); colorsApplied(); changed({cards: true}); }}>{n}</button>; })}
      </div>
      <input type="color" id="mColor" aria-label="Couleur personnalisée du repère" value={parts.style.value.colors.marker}
        onInput={e => { update(s => (s.style.colors.marker = (e.currentTarget as HTMLInputElement).value.toUpperCase())); colorChanged('marker'); }} />
    </div>
  </>;
}

/** Monte les sélecteurs dans leurs emplacements (index.html) */
export function mountPickers(): void {
  for (const [id, C] of [['look-ambiances-root', Ambiances], ['look-theme-root', ThemeBox], ['look-layouts-root', Layouts], ['look-duos-root', Duos],
    ['look-textures-root', Textures], ['look-fonts-root', Fonts]] as const)
    render(<C />, document.getElementById(id)!);
}
