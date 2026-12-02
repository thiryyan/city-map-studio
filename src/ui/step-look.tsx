/* City Map Studio — Étape 3 · L'allure : « À quoi doit-elle ressembler ? » (Horizon 2, lot 2, #126).
 * Composants montés dans deux emplacements de l'étape (le reste du balisage — ambiances, thème, gabarit, polices, illustration, mise en
 * page des textes, plaques, couleurs — reste dans index.html et dans les modules existants, qui gardent leurs identifiants) :
 *   - `#look-paper-root` : plis, dorure, papier jauni sur l'illustration ;
 *   - `#look-map-root`   : mise en page (marge, contour), touche d'or, tracé, effets, halo et quartier, ornements, calques, 12 teintes,
 *                          mention des sources, avec les notes « Sans effet… » des réglages dépendants (§ 6.1 du dossier technique). */
import {Component, render, type ComponentChildren} from 'preact';
import {doc} from '../core/doc/state.js';
import {parts, revision} from '../core/doc/store.js';
import {lum} from '../core/color.js';
import {Slider} from './components/slider.js';
import {Toggle} from './components/toggle.js';
import {applyField} from './field.js';
import {Colors12} from './look-pickers.js';
import {panelScroll} from '../view/preview.js';
import {traitsOf} from '../content/layouts/index.js';
import {Fold} from './components/section.js';

/** Balisage hébergé : rendu une seule fois, rempli par les modules existants */
class Once extends Component<{children?: ComponentChildren}> { shouldComponentUpdate() { return false; } render() { return this.props.children; } }

const flag = (k: string, label: string, checked: boolean, cls?: string) =>
  <Toggle key={k} dataK={k} label={label} checked={checked} class={cls} onChange={(v, el) => applyField(k, v, el)} />;

function DepNote({text, label, onClick}: {text: string; label: string; onClick: () => void}) {
  return <p class="depnote"><span>{text} </span><button type="button" class="lnk" onClick={onClick}>{label}</button></p>;
}
const set = (k: string, v: boolean) => applyField(k, v);

/** Notes sur un effet activé mais empêché par un autre choix */
function EffectNote({id}: {id: 'parkHatch' | 'outline' | 'dots' | 'glow'}) {
  const {effects: fx, layers: ly, colors} = parts.style.value;
  if (id === 'parkHatch' && fx.parkHatch && !ly.parks) return <DepNote text="Sans effet : le calque « Parcs et espaces verts » est masqué." label="Afficher les parcs" onClick={() => set('style.layers.parks', true)} />;
  if (id === 'outline' && fx.outline && !ly.buildings) return <DepNote text="Sans effet : le calque « Bâtiments » est masqué." label="Afficher les bâtiments" onClick={() => set('style.layers.buildings', true)} />;
  if (id === 'dots' && fx.dots && (!ly.buildings || fx.outline))
    return ly.buildings ? <DepNote text="Sans effet avec « Bâtiments en contour », qui l'emporte." label="Retirer le contour" onClick={() => set('style.effects.outline', false)} />
      : <DepNote text="Sans effet : le calque « Bâtiments » est masqué." label="Afficher les bâtiments" onClick={() => set('style.layers.buildings', true)} />;
  if (id === 'glow' && fx.glow && lum(colors.paper) >= 0.3)
    return <DepNote text="Peu visible sur ce fond clair : la lueur est pensée pour les thèmes sombres." label="Voir les thèmes sombres"
      onClick={() => { document.querySelector<HTMLElement>('#theme-cats [data-v=sombre]')?.click(); panelScroll.to(document.getElementById('theme-cats'), 'start', true); }} />;
  return null;
}

/** Papier : plis, dorure et, sur une illustration, papier jauni */
function Paper() {
  const st = parts.style.value, il = parts.illustration.value;
  return <>
    <Toggle dataK="illustration.paper" class="illusonly" label="Papier jauni sur l'illustration" checked={!!il.paper} onChange={(v, el) => applyField('illustration.paper', v, el)} />
    {flag('style.folds', "Plis d'une carte dépliée", !!st.folds)}
    {flag('style.effects.foil', 'Dorure (reflets métalliques des textes, filets et repères)', !!st.effects.foil)}
  </>;
}

const GOLD = [['water', 'Fleuve'], ['roadMajor', 'Grands axes'], ['marker', 'Repère'], ['frame', 'Filets']];
const GoldAndColors = () => <Once>
  <h3>Touche d'or</h3>
  <div class="chips">{GOLD.map(([k, n]) => <button class="chip" type="button" data-gold={k} key={k}>{n}</button>)}</div>
</Once>;
const ColorsBox = () => <Once>
  <details class="adv" id="colors-box">
    <summary><span>Personnaliser les couleurs</span><small>12 teintes</small><b class="chg" id="chg-colors-box" hidden></b></summary>
    <Colors12 />
  </details>
</Once>;

/** Réglages de la carte : tout ce qui agit sur le tracé et sa mise en page */
function MapLook() {
  const st = parts.style.value, fx = st.effects, ly = st.layers, on = st.ornaments;
  revision.value;   // type d'affiche et composition
  const mix = doc.kind === 'map-illustration', cp = doc.illustration.mix?.compo, L = st.layout;
  const ringHidden = mix ? cp !== 'medallion' : !traitsOf(L).ring;
  const marginHidden = mix && cp !== 'vignette', formHidden = mix && cp !== 'medallion' && cp !== 'vignette';
  const hint = cp === 'medallion' ? 'Médaillon : trait autour de la forme de la carte.' : cp === 'vignette' ? 'Vignette : marge autour de la carte et de sa bande de texte.' : '';
  return <>
    {/* Marge et contour de la forme (#77) : gabarits de la Carte, et compositions de la Carte + illustration où ils agissent */}
    <h3 class="mixonly" id="mix-form-h" hidden={formHidden}>Mise en page</h3>
    <Slider id="slider-margin" outId="out-margin" dataK="style.margin" label="Marge (passe-partout)" min={3} max={12} step={0.5} value={st.margin} format={v => v + ' %'}
      onInput={v => applyField('style.margin', v)} hidden={marginHidden} wrapId="margin-box" />
    <Toggle id="ring-tog" dataK="style.ring" label="Contour de la forme" checked={!!st.ring} hidden={ringHidden} onChange={(v, el) => applyField('style.ring', v, el)} />
    <p class="hint mixonly" id="mix-form-hint" hidden={formHidden}>{hint}</p>
    <GoldAndColors />
    <h3 id="h-trace">Tracé</h3>
    <Slider id="slider-stroke" outId="out-stroke" dataK="style.stroke" label="Épaisseur des rues" min={0.5} max={2.5} step={0.05} value={st.stroke} format={v => '× ' + v.toFixed(2)} onInput={v => applyField('style.stroke', v)} />
    <Slider id="slider-water" outId="out-water" dataK="style.waterScale" label="Mise en valeur des cours d'eau" min={0.5} max={3} step={0.1} value={st.waterScale} format={v => '× ' + v.toFixed(1)} onInput={v => applyField('style.waterScale', v)} />
    <h3 id="h-fx">Effets de tracé</h3>
    {flag('style.effects.hatch', 'Eau hachurée', !!fx.hatch)}
    {flag('style.effects.outline', 'Bâtiments en contour', !!fx.outline)}<EffectNote id="outline" />
    {flag('style.effects.pencil', 'Trait crayon (rues tracées deux fois, légèrement décalées)', !!fx.pencil)}
    {flag('style.effects.glow', 'Lueur (rues lumineuses, pour les thèmes sombres)', !!fx.glow)}<EffectNote id="glow" />
    {flag('style.effects.waterlines', "Lignes d'eau gravées autour des rives", !!fx.waterlines)}
    {flag('style.effects.dots', 'Bâtiments pointillés', !!fx.dots)}<EffectNote id="dots" />
    {flag('style.effects.parkHatch', 'Parcs hachurés', !!fx.parkHatch)}<EffectNote id="parkHatch" />
    {flag('style.effects.riso', 'Surimpression riso (eau imprimée à part, décalée)', !!fx.riso)}
    <h3>Autour du repère</h3>
    {flag('style.effects.halo', "Halo du souvenir (la ville s'efface autour du lieu)", !!fx.halo)}
    {flag('style.effects.quarter', 'Quartier en relief (rues proches à la couleur du repère)', !!fx.quarter)}
    {(fx.halo || fx.quarter) && <Slider id="slider-focus" outId="out-focus" dataK="style.focusRadius" label="Rayon autour du repère" min={10} max={60} step={1} value={st.focusRadius} format={v => v + ' %'} onInput={v => applyField('style.focusRadius', v)} />}
    <h3 id="h-orn">Ornements</h3>
    {flag('style.ornaments.scale', 'Échelle graphique', !!on.scale)}
    {flag('style.ornaments.compass', 'Rose des vents', !!on.compass)}
    {flag('style.ornaments.grid', 'Graduations (latitude et longitude)', !!on.grid)}
    <h3>Calques</h3>
    {flag('style.layers.parks', 'Parcs et espaces verts', !!ly.parks)}
    {flag('style.layers.buildings', 'Bâtiments', !!ly.buildings)}
    {flag('style.layers.rail', 'Voies ferrées', !!ly.rail)}
    <ColorsBox />
    {flag('style.attribution', 'Mention complète des sources sur l\'affiche', !!st.attribution, 'mt8')}
    <p class="hint">« © OpenStreetMap » (et « © OpenMapTiles » avec le moteur Vectoriel GPU) reste toujours inscrit : les licences ODbL et CC-BY l'exigent.</p>
  </>;
}

/** Groupe « Réglages de l'allure » (#151) : ambiances, thème, gabarit et polices, replié par défaut (état mémorisé par appareil, comme les autres
 *  groupes) ; il héberge les emplacements que monte `mountPickers` (src/ui/look-pickers.tsx), qui gardent leurs identifiants */
const LookCore = () => <Fold id="fold-look-core" title="Réglages de l'allure">
  <Once>
    <div id="look-ambiances-root"></div>
    <div id="look-theme-root"></div>
    <div class="layoutonly"><div id="look-layouts-root"></div></div>
    <div id="look-duos-root"></div>
  </Once>
</Fold>;

/** Monte les composants de l'étape dans leurs emplacements */
export function mountLook(): void {
  render(<LookCore />, document.getElementById('look-core-root')!);
  render(<Paper />, document.getElementById('look-paper-root')!);
  render(<MapLook />, document.getElementById('look-map-root')!);
}
