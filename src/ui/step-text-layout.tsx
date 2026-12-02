/* City Map Studio — Mise en page des textes, ombre et contour, plaques, de l'étape L'allure (Horizon 2, lot 2, #126) : mises en page prêtes,
 * position, zone, présentation et mise en forme du titre et des lignes du bas, couleur des lettres, ombre, contour, plaques (fond et trait).
 * Tout se déduit du document (signals par partie) ; les gestes sur l'aperçu (glisser un bloc) passent par update() et suffisent à redessiner. */
import {render} from 'preact';
import {useEffect} from 'preact/hooks';
import * as C from '../content/enums.js';
import {doc} from '../core/doc/state.js';
import {parts, revision, update} from '../core/doc/store.js';
import {textWarn} from '../core/illustration-signals.js';
import {splitPos} from '../core/position.js';
import {toast} from '../core/dom.js';
import {arcShape, decoOf, decoWhy, mapMoved, posOf, textStyle, zoneOf} from '../render/illustration-text.js';
import {saveState} from '../storage/documents.js';
import {panelScroll, scheduleOver} from '../view/preview.js';
import {Fold} from './components/section.js';
import {Segmented} from './components/segmented.js';
import {Slider} from './components/slider.js';
import {applyField} from './field.js';
import {COL_NAMES, DECO_HINTS, DECO_NAMES, DECO_TIPS, POS_ARROWS, POS_NAMES, PRESETS, SW_FILL, SW_OUTLINE, SW_PLATE, SW_SHADOW, SW_TEXT, TPL_NAMES, TPL_TIPS, setDeco, setPos, setTpl, setZone} from './illustration-text.js';
import {syncMore} from './more-sections.js';
import {traitsOf} from '../content/layouts/index.js';

const wrote = () => { scheduleOver(); saveState(); };
const setTyp = (f: string, v: string) => { update(s => { (s.style.typography.illusText as unknown as Record<string, string>)[f] = v; }); wrote(); };
const setPlate = (f: string, v: unknown) => { update(s => (s.style.typography.illusText.plate = {...doc.style.typography.illusText.plate, [f]: v})); wrote(); };

/** Pastilles de couleur : « Auto » (avec la couleur qu'elle donne), choix de la liste, couleur libre */
function Swatches({id, labelId, list, current, onPick, autoBg, labelPrefix = '', custom}:
  {id: string; labelId: string; list: string[][]; current: string; onPick: (v: string) => void; autoBg?: string; labelPrefix?: string;
   custom?: {label: string; value: string; on: boolean; onInput: (v: string) => void}}) {
  return <div class="swatches" id={id} role="group" aria-labelledby={labelId}>
    {list.map(([hex, name]) => { const auto = hex === 'auto', on = hex === current;
      return <button type="button" key={hex} data-v={hex} title={name} aria-label={labelPrefix + name} aria-pressed={on}
        class={'sw' + (auto ? ' auto' : hex ? '' : ' none') + (on ? ' on' : '')} style={hex && !auto ? {background: hex} : undefined} onClick={() => onPick(hex)}>
        {auto && <span>Auto</span>}{auto && autoBg !== undefined && <i aria-hidden="true" style={{background: autoBg}} />}</button>; })}
    {custom && <label class={'sw custom' + (custom.on ? ' on' : '')} title="Autre couleur"><input type="color" aria-label={custom.label} value={custom.value} onInput={e => custom.onInput((e.currentTarget as HTMLInputElement).value.toUpperCase())} /></label>}
  </div>;
}

/** Position d'un bloc, rappelée sur la ligne du groupe replié */
const posName = (free: unknown, pos: string, auto: boolean) => free ? 'Placé librement' : auto ? 'Dans le gabarit' : `${POS_NAMES[splitPos(pos)[0]]}, ${COL_NAMES[splitPos(pos)[1]]}`;

/** Position, présentation (et mise en forme) d'un bloc : « title » ou « foot » */
function Block({k, top, bottom}: {k: 'title' | 'foot'; top?: preact.ComponentChildren; bottom?: preact.ComponentChildren}) {
  const P = posOf(), map = doc.kind === 'map', mix = doc.kind === 'map-illustration', title = k === 'title';
  const vig = mix && doc.illustration.mix.compo === 'vignette', cur = P.deco?.[k] || 'plain', why = decoWhy(k, cur);
  const free = title ? P.free : P.ffree, pos = title ? P.pos : P.fpos, auto = !free && (title ? map && pos === 'auto' : pos === 'auto');
  const inLay = map && !mapMoved()[k] && !(title && traitsOf(doc.style.layout).letters);
  const note = why ? `« ${DECO_NAMES[cur]} » sans effet : ${why}.` : inLay && cur === 'plain' ? 'Choisir une présentation pose ce bloc sur l’affiche, hors du gabarit.'
    : vig && zoneOf(k) === 'illustration' ? 'Dans la bande de la vignette, le texte reste seul ; une présentation pose le bloc sur la carte.' : title ? DECO_HINTS[cur] || '' : '';
  const back = map ? '« Dans le gabarit » ou une position' : 'une position';
  const freeNote = free ? (title ? `Titre placé librement (glissé sur l’aperçu) : touchez ${back} pour revenir à la grille. ` : `Lignes du bas placées librement : touchez ${map ? back : '« Auto » ou une position'} pour revenir à la grille. `) : '';
  const decos = (title ? C.DECOS : C.FOOT_DECOS) as readonly string[];
  const tpl = P.ftpl || 'classic';
  const tplNote = !title ? (map && !mapMoved().foot ? 'Choisir une mise en forme pose ce bloc sur l’affiche, hors du gabarit.'
    : vig && zoneOf('foot') === 'illustration' ? 'Dans la bande de la vignette, la mise en forme reste classique ; une autre pose le bloc sur la carte.' : '') : '';
  const zl = (v: string) => v === 'illustration' && vig ? 'Dans la bande' : v === 'illustration' ? "Sur l'illustration" : v === 'map' ? 'Sur la carte' : "Toute l'affiche";
  const lbl = title ? 'Titre' : 'Lignes du bas', id = title ? 't' : 'f';
  return <Fold id={title ? 'fold-title-pos' : 'fold-foot-pos'} headId={title ? 'hTextPos' : 'hFootPos'} title={title ? 'Titre et sous-titre' : 'Lignes du bas'}
    current={posName(free, pos, auto)}><div class="tcard">
    {top}
    {!title && <p class="hint">Dédicace, noms, date et coordonnées, en un bloc.</p>}
    <Segmented id={id + '-zone-seg'} class="mixonly zseg" label={title ? 'Zone du titre' : 'Zone des lignes du bas'} value={zoneOf(k)} onChange={v => setZone(k, v)}
      options={['illustration', 'map', 'poster'].map(v => ({value: v, label: zl(v)}))} />
    <div class={'row' + (title ? ' layoutonly' : '')}>
      <button class={'chip' + (auto ? ' on' : '')} type="button" id={title ? 'tLayBtn' : 'fAutoBtn'} aria-pressed={auto} onClick={() => setPos(k, 'auto')}>{title ? 'Dans le gabarit' : map ? 'Dans le gabarit' : 'Auto : à l’opposé du titre'}</button></div>
    <div class="posgrid mt8" id={id + '-pos-seg'} role="group" aria-label={title ? 'Position du titre' : 'Position des lignes du bas'}>
      {C.POSITIONS.map((p, i) => { const [r, c] = splitPos(p), on = !free && pos === p;
        return <button type="button" key={p} data-v={p} class={on ? 'on' : ''} aria-pressed={on} aria-label={`${lbl} ${POS_NAMES[r]}, ${COL_NAMES[c]}`} title={`${POS_NAMES[r]}, ${COL_NAMES[c]}`} onClick={() => setPos(k, p)}>{POS_ARROWS[i]}</button>; })}
    </div>
    <p class="hint" id={id + '-free-note'}><span>{freeNote}</span>
      {title ? <>Le titre se glisse aussi directement sur l'aperçu (aimanté sur ces positions et sur les axes du centre), ou au clavier (Tab puis flèches).<span class="illusonly"> La position est reprise dans le prompt : l'IA laisse cette zone calme.</span><span class="layoutonly"> Hors du gabarit, le titre et le sous-titre sont posés sur l'affiche, au-dessus de la carte ; leur place dans le gabarit reste vide. Gabarit Lettres : le titre forme la carte et reste en place.</span></>
        : <>Ce bloc se glisse aussi sur l'aperçu.<span class="mixonly"> Vignette : titre et lignes se placent à gauche, au centre ou à droite de la bande.</span></>}</p>
    {!title && <>
      <p class="sublbl" id="f-template-label">Mise en forme</p>
      <div class="chips decos" id="f-template-seg" role="group" aria-labelledby="f-template-label">
        {C.FOOT_TEMPLATES.map(v => <button type="button" key={v} data-v={v} class={'chip' + (v === tpl ? ' on' : '')} aria-pressed={v === tpl} title={TPL_TIPS[v]} onClick={() => setTpl(v)}>{TPL_NAMES[v]}</button>)}
      </div>
      <p class="hint" id="f-template-note" aria-live="polite" hidden={!tplNote}>{tplNote}</p></>}
    <p class="sublbl" id={id + '-deco-label'}>Présentation</p>
    <div class="chips decos" id={id + '-deco-seg'} role="group" aria-labelledby={id + '-deco-label'}>
      {decos.map(d => <button type="button" key={d} data-v={d} class={'chip' + (d === cur ? ' on' : '')} aria-pressed={d === cur} title={DECO_TIPS[d]}
        hidden={d !== 'plain' && ((d === 'arc' && !arcShape()) || (title && map && traitsOf(doc.style.layout).letters))} onClick={() => setDeco(k, d)}>{DECO_NAMES[d]}</button>)}
    </div>
    <p class="hint" id={id + '-deco-note'} aria-live="polite" hidden={!note}>{note}</p>
    {bottom}
  </div></Fold>;
}

/** Mises en page des textes : prêtes, par bloc, avertissement, couleur des lettres */
export function TextLayout() {
  parts.style.value; parts.illustration.value; revision.value;
  const R = textStyle(), T = doc.style.typography.illusText, list = PRESETS.filter(([, on]) => on(doc));
  useEffect(() => { syncMore(); });   // « Plus de réglages » s'ouvre d'office quand un de ses réglages est actif
  const plates = ['title', 'foot'].some(k => ['cartouche', 'banner', 'label', 'capsule', 'rules'].includes(decoOf(k)));
  return <>
    <Block k="title" top={<>
      <p class="hint">Sur la carte ou sur une illustration chargée, une plaque (cartouche, bandeau, étiquette, capsule, cachet) garde les lettres lisibles.</p>
      <div class="chips mb8" id="text-presets" role="group" aria-label="Mises en page prêtes" hidden={!list.length}>
        {list.map(([name, , apply]) => <button type="button" class="chip" key={name}
          onClick={() => { update(() => apply(posOf())); wrote(); toast(`Mise en page « ${name} » appliquée · « Annuler » pour revenir`); }}>{name}</button>)}
      </div></>} />
    <Block k="foot" bottom={
      <div class="swrow"><span id="sw-text-label">Lettres</span>
        <Swatches id="sw-text" labelId="sw-text-label" list={SW_TEXT} current={T.color} autoBg={R.color || 'transparent'} onPick={v => setTyp('color', v)}
          custom={{label: 'Autre couleur des lettres', value: R.color, on: !SW_TEXT.some(([x]) => x === T.color), onInput: v => setTyp('color', v)}} /></div>} />
    <div class="row end"><button class="lnk" type="button" id="btn-plate-opts" hidden={!plates}
      onClick={() => { const d = document.getElementById('more-look') as HTMLDetailsElement; d.open = true; panelScroll.to(document.getElementById('h-plate'), 'start', true); }}>Fond, transparence et trait des plaques…</button></div>
    <p class="fitnote" id="text-warn" aria-live="polite">{textWarn.value}</p>
  </>;
}

/** Ombre, contour et plaques (fond et trait) */
export function TextFx() {
  parts.style.value; revision.value;
  const T = doc.style.typography.illusText, R = textStyle(), P = T.plate, c = doc.style.colors;
  const fillOwn = P.fill !== 'auto' && !SW_FILL.some(([x]) => x === P.fill), colOwn = P.color !== 'auto' && !SW_PLATE.some(([x]) => x === P.color);
  const k1 = (v: number) => '× ' + String(v).replace('.', ',');
  return <>
    <h3 id="h-text-fx">Ombre et contour</h3>
    <div class="swrow"><span id="sw-shadow-label">Ombre</span><Swatches id="sw-shadow" labelId="sw-shadow-label" list={SW_SHADOW} current={T.shadow} autoBg={R.shadow || 'transparent'} onPick={v => setTyp('shadow', v)} /></div>
    <div class="swrow"><span id="sw-outline-label">Contour</span><Swatches id="sw-outline" labelId="sw-outline-label" list={SW_OUTLINE} current={T.outline} onPick={v => setTyp('outline', v)} /></div>
    <Slider id="slider-shadow-off" outId="out-shadow-off" dataK="style.typography.illusText.off" label="Décalage de l'ombre" min={1} max={12} step={1} value={T.off} hidden={!R.shadow} onInput={v => applyField('style.typography.illusText.off', v)} />
    <p class="hint">« Auto » suit le thème (étape L'allure). Ombre et contour gardent les lettres lisibles sur une illustration ou sur la carte.</p>
    <h3 id="h-plate">Plaques : fond et trait</h3>
    <p class="hint">Fond : cartouche, bandeau et étiquette. Trait : ces trois plaques, la capsule et les filets art déco. Le cachet garde ses filets.</p>
    <div class="swrow"><span id="sw-plate-fill-label">Fond</span>
      <Swatches id="sw-plate-fill" labelId="sw-plate-fill-label" list={SW_FILL} current={P.fill} autoBg={c.paper} labelPrefix="Fond : " onPick={v => setPlate('fill', v)}
        custom={{label: 'Autre couleur du fond', value: fillOwn ? P.fill : '#ffffff', on: fillOwn, onInput: v => setPlate('fill', v)}} /></div>
    <Slider id="slider-plate-alpha" outId="out-plate-alpha" dataK="style.typography.illusText.plate.alpha" label="Opacité du fond" min={0} max={1} step={0.05} value={P.alpha} format={v => Math.round(v * 100) + ' %'} onInput={v => applyField('style.typography.illusText.plate.alpha', v)} />
    <p class="sublbl">Trait</p>
    <Segmented id="plate-line-seg" wrap label="Style du trait" value={P.line} onChange={v => setPlate('line', v)}
      options={[{value: 'solid', label: 'Plein'}, {value: 'double', label: 'Double'}, {value: 'dashed', label: 'Tirets'}, {value: 'dotted', label: 'Pointillés'}, {value: 'none', label: 'Aucun'}]} />
    <Slider id="slider-plate-w" outId="out-plate-w" dataK="style.typography.illusText.plate.w" label="Épaisseur du trait" min={0.5} max={3} step={0.25} value={P.w} hidden={P.line === 'none'} format={k1} onInput={v => applyField('style.typography.illusText.plate.w', v)} />
    <Slider id="slider-plate-gap" outId="out-plate-gap" dataK="style.typography.illusText.plate.gap" label="Éloignement du trait et du texte" min={0.5} max={2.5} step={0.25} value={P.gap} format={k1} onInput={v => applyField('style.typography.illusText.plate.gap', v)} />
    <div class="swrow" hidden={P.line === 'none'}><span id="sw-plate-label">Couleur du trait</span>
      <Swatches id="sw-plate" labelId="sw-plate-label" list={SW_PLATE} current={P.color} onPick={v => setPlate('color', v)}
        custom={{label: 'Autre couleur du trait', value: colOwn ? P.color : '#ffffff', on: colOwn, onInput: v => setPlate('color', v)}} /></div>
  </>;
}

export function mountTextLayout(): void {
  render(<TextLayout />, document.getElementById('look-textlayout-root')!);
  render(<TextFx />, document.getElementById('look-textfx-root')!);
}
