/* City Map Studio — Étape 3 · L'allure : « À quoi doit-elle ressembler ? » (Horizon 2, lot 2, #126).
 * Composants montés dans deux emplacements de l'étape (le reste du balisage — ambiances, thème, gabarit, polices, illustration, mise en
 * page des textes, plaques, couleurs — reste dans index.html et dans les modules existants, qui gardent leurs identifiants) :
 *   - `#look-paper-root` : plis, dorure, papier jauni sur l'illustration ;
 *   - `#look-map-root`   : groupe « Éléments de la carte » : mise en page (marge, contour), tracé, mention des sources ;
 *   - `#look-layers-root`: groupe « Calques » au premier niveau (eau, parcs, bâtiments, rail, ordre, « Mes ajouts ») ;
 *   - `#look-more-root`  : « Plus de réglages » en groupes nommés (#182) : Couleurs, Papier, Effets (tracé, halo et quartier, ornements), Textes,
 *                          avec les notes « Sans effet… » des réglages dépendants (§ 6.1 du dossier technique). */
import {typoType} from '../content/typo-types.js';
import {CARD_LINES, CARD_LINE_LABELS} from '../content/enums.js';
import {Component, render, type ComponentChildren} from 'preact';
import {doc} from '../core/doc/state.js';
import {parts, revision} from '../core/doc/store.js';
import {conflicts, type ConflictFix} from '../core/conflicts.js';
import {Slider} from './components/slider.js';
import {Segmented} from './components/segmented.js';
import {COMPASS_STYLES, COMPASS_STYLE_LABELS, PRINT_TONES, PRINT_TONE_LABELS, LAYER_ORDER, LAYER_ORDER_LABELS, DENSITIES, DENSITY_LABELS, HALFTONE_FROM, HALFTONE_FROM_LABELS, LINE_CAPS, LINE_CAP_LABELS, TUNNEL_LABELS, TUNNEL_STYLES} from '../content/enums.js';
import {DENSITY_HIDES} from '../render/trace.js';
import {shadowDirText} from '../render/shadows.js';
import {TREATMENTS, TREATMENT_LABELS, treatmentOf, treatmentPatch, type Layer, type PaintedLayer, type Treatment} from '../render/layer-paint.js';
import {ColorField} from './components/color-field.js';
import {colorChanged} from './panel.js';
import {update} from '../core/doc/store.js';
import type {Colors} from '../content/config.js';
import {Toggle} from './components/toggle.js';
import {applyField} from './field.js';
import {Colors12} from './look-pickers.js';
import {panelScroll} from '../view/preview.js';
import {traitsOf} from '../content/layouts/index.js';
import {Fold} from './components/section.js';
import {GradientFlag, HaloShapeRow, PersonalLayers} from './look-personal.js';

/** Balisage hébergé : rendu une seule fois, rempli par les modules existants */
class Once extends Component<{children?: ComponentChildren}> { shouldComponentUpdate() { return false; } render() { return this.props.children; } }

const flag = (k: string, label: string, checked: boolean, cls?: string) =>
  <Toggle key={k} dataK={k} label={label} checked={checked} class={cls} onChange={(v, el) => applyField(k, v, el)} />;

function DepNote({text, label, onClick}: {text: string; label: string; onClick: () => void}) {
  return <p class="depnote"><span>{text} </span><button type="button" class="lnk" onClick={onClick}>{label}</button></p>;
}
const set = (k: string, v: boolean) => applyField(k, v);

/** Exécute la correction proposée par un conflit (champ à écrire, ou commande de l'interface) */
export function applyFix(f: ConflictFix): void {
  if ('field' in f) { set(f.field, f.value as boolean); return; }
  if (f.cmd === 'themes:dark') { document.querySelector<HTMLElement>('#theme-cats [data-v=sombre]')?.click(); panelScroll.to(document.getElementById('theme-cats'), 'start', true); }
}

/** Note sur un effet activé mais empêché par un autre choix : lue dans conflicts(doc) (src/core/conflicts.ts), comme les badges */
function EffectNote({id}: {id: 'parkHatch' | 'outline' | 'dots' | 'glow' | 'hatch' | 'parkOutline' | 'shadows' | 'watercolor'}) {
  revision.value;   // type d'affiche
  const st = parts.style.value, c = conflicts({kind: doc.kind, style: st}).find(x => x.id === 'look.effects.' + id);
  return c ? <DepNote text={c.message} label={c.fix.label} onClick={() => applyFix(c.fix)} /> : null;
}

/** Papier : plis, dorure et, sur une illustration, papier jauni */
function Paper() {
  const st = parts.style.value;
  return <>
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

/** Cadre de la carte (#197) : trait (celui du gabarit, aucun, simple, double, pointillé…), épaisseur, éloignement, couleur, ombre portée, fondu des bords */
type CardLine = (typeof CARD_LINES)[number];
function CardFrame() {
  const cf = parts.style.value.cardFrame, drawn = cf.line !== 'auto' && cf.line !== 'none', fmt = (v: number) => '× ' + String(v).replace('.', ',');
  return <>
    <h3 id="h-card-frame">Cadre de la carte</h3>
    <Segmented id="card-line" wrap label="Trait du cadre" value={cf.line as CardLine} onChange={v => applyField('style.cardFrame.line', v)}
      options={CARD_LINES.map(k => ({value: k, label: CARD_LINE_LABELS[k]!}))} />
    <Slider id="slider-card-width" outId="out-card-width" dataK="style.cardFrame.width" label="Épaisseur du trait" min={0.4} max={4} step={0.1} value={cf.width} hidden={!drawn} format={fmt} onInput={v => applyField('style.cardFrame.width', v)} />
    <Slider id="slider-card-gap" outId="out-card-gap" dataK="style.cardFrame.gap" label="Éloignement de la carte" min={0.3} max={3} step={0.1} value={cf.gap} hidden={!drawn} format={fmt} onInput={v => applyField('style.cardFrame.gap', v)} />
    <div class="row" hidden={!drawn}>
      <ColorField id="card-color" dataC="cardFrame" label="Couleur du trait" value={cf.color === 'auto' ? doc.style.colors.frame : cf.color} onChange={v => applyField('style.cardFrame.color', v.toUpperCase())} />
      <button type="button" class={'chip' + (cf.color === 'auto' ? ' on' : '')} id="card-color-auto" aria-pressed={cf.color === 'auto'} onClick={() => applyField('style.cardFrame.color', 'auto')}>Auto : couleur des filets</button>
    </div>
    <Toggle id="card-shadow" dataK="style.cardFrame.shadow" label="Ombre portée de la carte" checked={cf.shadow} onChange={(v, el) => applyField('style.cardFrame.shadow', v, el)} />
    <Slider id="slider-card-fade" outId="out-card-fade" dataK="style.cardFrame.fade" label="Fondu des bords vers le papier" min={0} max={30} step={1} value={cf.fade} format={v => v ? v + ' %' : 'aucun'} onInput={v => applyField('style.cardFrame.fade', v)} />
    <p class="hint" id="card-frame-hint">« Celui du gabarit » garde les filets du gabarit. Le fondu estompe la carte vers le papier, quelle que soit sa forme (rectangle, cercle, cœur, arche).</p>
  </>;
}

/** Réglages de la carte : tout ce qui agit sur le tracé et sa mise en page */
function MapLook() {
  const st = parts.style.value;
  revision.value;   // type d'affiche et composition
  const mix = doc.kind === 'map-illustration', cp = doc.illustration.mix?.compo, L = st.layout;
  const ringHidden = mix ? cp !== 'medallion' : !traitsOf(L).ring;
  const marginHidden = mix && cp !== 'vignette', formHidden = mix && cp !== 'medallion' && cp !== 'vignette';
  const hint = cp === 'medallion' ? 'Médaillon : trait autour de la forme de la carte.' : cp === 'vignette' ? 'Vignette : marge autour de la carte et de sa bande de texte.' : '';
  return <Fold id="fold-look-map" title="Éléments de la carte" badgeGroup="Éléments de la carte" current="mise en page, tracé, hiérarchie des voies, mention des sources">
    {/* Marge et contour de la forme (#77) : gabarits de la Carte, et compositions de la Carte + illustration où ils agissent */}
    <h3 class="mixonly" id="mix-form-h" hidden={formHidden}>Mise en page</h3>
    <Slider id="slider-margin" outId="out-margin" dataK="style.margin" label="Marge (passe-partout)" min={3} max={12} step={0.5} value={st.margin} format={v => v + ' %'}
      onInput={v => applyField('style.margin', v)} hidden={marginHidden} wrapId="margin-box" />
    <Toggle id="ring-tog" dataK="style.ring" label="Contour de la forme" checked={!!st.ring} hidden={ringHidden} onChange={(v, el) => applyField('style.ring', v, el)} />
    <p class="hint mixonly" id="mix-form-hint" hidden={formHidden}>{hint}</p>
    {!mix && <CardFrame />}
    <h3 id="h-trace">Tracé</h3>
    <Slider id="slider-stroke" outId="out-stroke" dataK="style.stroke" label="Épaisseur des rues" min={0.5} max={2.5} step={0.05} value={st.stroke} format={v => '× ' + v.toFixed(2)} onInput={v => applyField('style.stroke', v)} />
    <Slider id="slider-water" outId="out-water" dataK="style.waterScale" label="Mise en valeur des cours d'eau" min={0.5} max={3} step={0.1} value={st.waterScale} format={v => '× ' + v.toFixed(1)} onInput={v => applyField('style.waterScale', v)} />
    <TraceHierarchy />
    <Orientation />
    {flag('style.attribution', 'Mention complète des sources sur l\'affiche', !!st.attribution, 'mt8')}
    <p class="hint">« © OpenStreetMap » (et « © OpenMapTiles » avec le moteur Vectoriel GPU) reste toujours inscrit : les licences ODbL et CC-BY l'exigent.</p>
  </Fold>;
}

/** Un calque (#187, lot 3) : affichage, traitement (aplat, motif, contour), intensité et couleur. Les traitements écrivent les effets
 *  (src/render/layer-paint.ts) : les cases de la section Effets restent le même réglage. */
type PrintTone = (typeof PRINT_TONES)[number];
type CompassStyle = (typeof COMPASS_STYLES)[number];
const PRINT_HINTS: Record<string, string> = {
  cyanotype: 'Fond bleu de Prusse, traits réservés en clair, comme un tirage au soleil. Les couleurs du thème ne comptent plus sur la carte.',
  neon: 'Fond de nuit, traits en tubes lumineux : grands axes roses, petites rues bleu glacier, avec leur lueur.',
  lino: "Deux tons, à l'encre des textes sur le papier : traits épaissis, entailles ondulées dans les grands aplats.",
  intaglio: "Gravure en tailles horizontales, à l'encre des textes : plus le ton est foncé, plus la taille est épaisse."};
type OrderKey = (typeof LAYER_ORDER)[number];
/** Ordre des calques (#187, lot 9) : liste du dessus vers le dessous ; glisser-déposer à la souris, flèches au clavier et au toucher */
function LayerOrder() {
  const order = parts.style.value.layerOrder as OrderKey[], top = [...order].reverse(), same = order.every((g, i) => g === LAYER_ORDER[i]);
  const set = (o: OrderKey[]) => { if (o.some((g, i) => g !== order[i])) applyField('style.layerOrder', o); };
  /** Monte (d = 1) ou descend (d = -1) un groupe ; le focus suit le bouton, ou passe à l'autre flèche en bout de liste */
  const move = (g: OrderKey, d: 1 | -1) => {
    const o = [...order], i = o.indexOf(g), j = i + d; if (j < 0 || j >= o.length) return;
    [o[i], o[j]] = [o[j]!, o[i]!]; set(o);
    requestAnimationFrame(() => { const li = document.querySelector(`#layer-order li[data-layer="${g}"]`), b = li?.querySelectorAll<HTMLButtonElement>('button');
      if (b) (d === 1 ? (b[0]!.disabled ? b[1] : b[0]) : (b[1]!.disabled ? b[0] : b[1]))!.focus(); });
  };
  /** Dépose `g` à la place de `at` (liste vue du dessus) */
  const drop = (g: OrderKey, at: OrderKey) => { const t = top.filter(x => x !== g); t.splice(top.indexOf(at), 0, g); set(t.reverse()); };
  return <div class="layer-order" id="layer-order">
    <p class="hint">Du dessus vers le dessous. Glissez une ligne, ou utilisez les flèches.</p>
    <ol aria-labelledby="h-layer-order">
      {top.map((g, i) => <li key={g} data-layer={g} draggable
        onDragStart={e => { e.dataTransfer!.setData('text/plain', g); e.dataTransfer!.effectAllowed = 'move'; (e.currentTarget as HTMLElement).style.opacity = '.5'; }}
        onDragEnd={e => { (e.currentTarget as HTMLElement).style.opacity = ''; }}
        onDragOver={e => { e.preventDefault(); e.dataTransfer!.dropEffect = 'move'; }}
        onDrop={e => { e.preventDefault(); const k = e.dataTransfer!.getData('text/plain') as OrderKey; if ((LAYER_ORDER as readonly string[]).includes(k)) drop(k, g); }}>
        <span class="grip" aria-hidden="true">⠿</span><span class="name" style={{flex: 1}}>{LAYER_ORDER_LABELS[g]}</span>
        <button type="button" class="btn sm" aria-label={`Monter « ${LAYER_ORDER_LABELS[g]} »`} disabled={i === 0} onClick={() => move(g, 1)}>↑</button>
        <button type="button" class="btn sm" aria-label={`Descendre « ${LAYER_ORDER_LABELS[g]} »`} disabled={i === top.length - 1} onClick={() => move(g, -1)}>↓</button>
      </li>)}
    </ol>
    {!same && <div class="row end"><button type="button" class="lnk" id="layer-order-reset" onClick={() => set([...LAYER_ORDER])}>Ordre d'origine</button></div>}
  </div>;
}

function LayerRow({layer, title, color, show, on = true, hint}: {layer: Layer; title: string; color?: keyof Colors; show?: ComponentChildren; on?: boolean; hint?: string}) {
  const st = parts.style.value, tone = st.layerTone[layer], hex = color && (st.colors as unknown as Record<string, string>)[color]!;
  const painted = (layer in TREATMENTS) ? layer as PaintedLayer : null;
  const tr = painted ? treatmentOf(st.effects as unknown as Record<string, boolean>, painted) : null;
  const setTreatment = (t: Treatment) => { if (!painted) return; for (const [k, v] of Object.entries(treatmentPatch(painted, t))) if ((st.effects as unknown as Record<string, boolean>)[k] !== v) applyField('style.effects.' + k, v); };
  return <div class="layer-row" id={'layer-' + layer}>
    <h3 id={'h-layer-' + layer}>{title}</h3>
    {show}
    {on && <>
      {painted && <Segmented id={'tr-' + layer} label={'Traitement : ' + title} value={tr!} onChange={setTreatment}
        options={TREATMENTS[painted].map(t => ({value: t, label: TREATMENT_LABELS[t]}))} />}
      <Slider id={'slider-tone-' + layer} dataK={'style.layerTone.' + layer} label="Intensité" min={0.15} max={1} step={0.05} value={tone}
        format={v => Math.round(v * 100) + ' %'} onInput={v => applyField('style.layerTone.' + layer, v)} />
      {color && hex && <div class="layer-color"><ColorField id={'color-' + layer} label={'Couleur'} value={hex}
        onChange={v => { update(s => ((s.style.colors as unknown as Record<string, string>)[color] = v.toUpperCase())); colorChanged(color); }} /></div>}
      {hint && <p class="hint">{hint}</p>}
    </>}
  </div>;
}

/** Orientation de la carte (#187) : direction de la boussole placée en haut ; la rose des vents suit */
function Orientation() {
  const b = parts.places.value.bearing;
  return <>
    <h3 id="h-orient">Orientation</h3>
    <Slider id="slider-bearing" dataK="places.bearing" label="Orientation de la carte" min={-180} max={180} step={1} value={b} format={bearingText} onInput={v => applyField('places.bearing', v)} />
    <button type="button" class="lnk" id="btn-north-up" disabled={!b} onClick={() => applyField('places.bearing', 0)}>Nord en haut</button>
    <p class="hint">Tourne la carte autour de son centre : une rue ou un fleuve à l'horizontale. Graduations : lignes seulement sur une carte tournée.</p>
    <Slider id="slider-pitch" dataK="places.pitch" label="Perspective" min={0} max={45} step={1} value={parts.places.value.pitch} format={v => v ? v + '°' : 'À plat'} onInput={v => applyField('places.pitch', v)} />
    {parts.places.value.pitch > 0 && <p class="hint" id="pitch-hint">La carte s'incline, le haut s'éloigne ; les noms et le repère restent droits. L'eau ne déborde pas d'une carte en perspective.</p>}
  </>;
}
/** « Nord en haut », « 30° vers l'est », « 45° vers l'ouest » : le sens dans lequel la carte a pivoté */
const bearingText = (v: number) => !v ? 'Nord en haut' : `${Math.abs(v)}° vers l'${v > 0 ? 'est' : 'ouest'}`;
/** Hiérarchie du tracé (#187) : épaisseur par famille de voies (× l'épaisseur des rues), densité et bout du trait */
function TraceHierarchy() {
  const t = parts.style.value.trace, x = (v: number) => '× ' + v.toFixed(2);
  return <>
    <h3 id="h-trace-hier">Hiérarchie des voies</h3>
    <Slider id="slider-trace-major" dataK="style.trace.major" label="Grands axes" min={0.25} max={3} step={0.05} value={t.major} format={x} onInput={v => applyField('style.trace.major', v)} />
    <Slider id="slider-trace-minor" dataK="style.trace.minor" label="Rues de quartier" min={0.25} max={3} step={0.05} value={t.minor} format={x} onInput={v => applyField('style.trace.minor', v)} />
    <Slider id="slider-trace-path" dataK="style.trace.path" label="Chemins" min={0.25} max={3} step={0.05} value={t.path} format={x} onInput={v => applyField('style.trace.path', v)} hidden={DENSITY_HIDES[t.density]?.includes('path')} />
    <h3 id="h-trace-density">Densité</h3>
    <Segmented id="trace-density" label="Densité du tracé" wrap value={t.density as Density} onChange={v => applyField('style.trace.density', v)}
      options={DENSITIES.map(k => ({value: k, label: DENSITY_LABELS[k], title: DENSITY_TITLES[k]}))} />
    <h3 id="h-trace-cap">Bout du trait</h3>
    <Segmented id="trace-cap" label="Bout du trait" value={t.cap as Cap} onChange={v => applyField('style.trace.cap', v)}
      options={LINE_CAPS.map(k => ({value: k, label: LINE_CAP_LABELS[k]}))} />
    <h3 id="h-trace-brunnel">Ponts et tunnels</h3>
    {flag('style.trace.bridges', "Ponts soulignés (deux filets de part et d'autre)", !!t.bridges)}
    <Segmented id="trace-tunnels" label="Tunnels" value={t.tunnels as Tunnels} onChange={v => applyField('style.trace.tunnels', v)}
      options={TUNNEL_STYLES.map(k => ({value: k, label: TUNNEL_LABELS[k]}))} />
    <h3 id="h-trace-coast">Ligne de côte</h3>
    <Slider id="slider-coast" dataK="style.coast.width" label="Trait le long des rives" min={0} max={3} step={0.1} value={parts.style.value.coast.width} format={v => v ? '× ' + v.toFixed(1) : 'Sans'} onInput={v => applyField('style.coast.width', v)} />
    {parts.style.value.coast.width > 0 && flag('style.coast.double', 'Double trait (un second filet côté rive)', !!parts.style.value.coast.double)}
    <h3 id="h-map-labels">Noms sur la carte</h3>
    {flag('style.mapLabels.quarters', 'Quartiers et lieux-dits', !!parts.style.value.mapLabels.quarters)}
    {flag('style.mapLabels.water', 'Cours d\'eau et plans d\'eau', !!parts.style.value.mapLabels.water)}
    {flag('style.mapLabels.streets', 'Grandes rues', !!parts.style.value.mapLabels.streets)}
    {(parts.style.value.mapLabels.quarters || parts.style.value.mapLabels.water || parts.style.value.mapLabels.streets) && <>
      <Slider id="slider-map-labels" dataK="style.mapLabels.size" label="Taille des noms" min={0.6} max={2} step={0.05} value={parts.style.value.mapLabels.size} format={v => '× ' + v.toFixed(2)} onInput={v => applyField('style.mapLabels.size', v)} />
      <p class="hint">Dans la police de l'affiche. Un nom qui en chevauche un autre, ou le repère, n'est pas écrit.</p>
    </>}
    <h3 id="h-overflow">Débord</h3>
    {flag('style.overflow.water', "L'eau déborde sur le passe-partout", !!parts.style.value.overflow.water)}
    {parts.style.value.overflow.water && <Slider id="slider-overflow" dataK="style.overflow.reach" label="Portée du débord" min={3} max={20} step={1} value={parts.style.value.overflow.reach} format={v => v + ' %'} onInput={v => applyField('style.overflow.reach', v)} />}
    {flag('style.overflow.marker', 'Le repère dépasse de la carte', !!parts.style.value.overflow.marker)}
  </>;
}
type Density = typeof DENSITIES[number]; type Cap = typeof LINE_CAPS[number]; type Tunnels = typeof TUNNEL_STYLES[number]; type HtFrom = typeof HALFTONE_FROM[number];
const DENSITY_TITLES: Record<string, string> = {full: 'Toutes les voies', streets: 'Sans les chemins ni les sentiers', main: 'Sans les chemins ni les voies de desserte', essential: 'Grands axes et rues principales seulement'};

/** « Plus de réglages » de l'étape (#182, chantier B) : groupes nommés, chacun replié séparément (état mémorisé par appareil, `cms:fold:<groupe>`) ;
 *  l'état de l'ensemble reste mémorisé par `cms:more:look`. Les emplacements hébergés (couleurs d'après une image, textures, polices, ombre et contour,
 *  plaques) sont montés par leurs modules et gardent leurs identifiants. */
function MoreLook() {
  const st = parts.style.value, fx = st.effects, on = st.ornaments;
  revision.value;   // type d'affiche
  return <>
    <Fold id="fold-more-colors" title="Couleurs" current="d'après une image, touche d'or, 12 teintes">
      <Once><div id="image-colors-root"></div></Once>
      <div class="maponly"><GoldAndColors /><ColorsBox /></div>
    </Fold>
    <Fold id="fold-more-paper" headId="h-paper" title="Papier" current="texture, plis, dorure">
      <Once><div id="look-textures-root"></div></Once>
      <Once><div id="look-paper-root"></div></Once>
    </Fold>
    <div class="maponly">
      <Fold id="fold-more-fx" headId="h-fx" title="Effets" current="tracé, autour du repère, tirage, ornements">
        <h3 id="h-fx-trace">Effets de tracé</h3>
    {flag('style.effects.hatch', 'Eau hachurée', !!fx.hatch)}<EffectNote id="hatch" />
    {flag('style.effects.waterOutline', "Eau en contour (rives tracées d'un trait)", !!fx.waterOutline)}
    {flag('style.effects.outline', 'Bâtiments en contour', !!fx.outline)}<EffectNote id="outline" />
    {flag('style.effects.pencil', 'Trait crayon (rues tracées deux fois, légèrement décalées)', !!fx.pencil)}
    {flag('style.effects.glow', 'Lueur (rues lumineuses, pour les thèmes sombres)', !!fx.glow)}<EffectNote id="glow" />
    {flag('style.effects.night', 'Ville la nuit (fond de nuit, rues allumées selon leur classe)', !!fx.night)}
    {fx.night && <p class="hint" id="night-hint">Grands axes en lumière de sodium, rues de quartier plus douces, chemins à peine éclairés. Seule la carte passe à la nuit : le papier et les textes gardent le thème.</p>}
    {flag('style.effects.waterlines', "Lignes d'eau gravées autour des rives", !!fx.waterlines)}
    {flag('style.effects.dots', 'Bâtiments pointillés', !!fx.dots)}<EffectNote id="dots" />
    {flag('style.effects.parkHatch', 'Parcs hachurés', !!fx.parkHatch)}<EffectNote id="parkHatch" />
    {flag('style.effects.parkOutline', 'Parcs en contour', !!fx.parkOutline)}<EffectNote id="parkOutline" />
    {flag('style.effects.riso', 'Surimpression riso (eau imprimée à part, décalée)', !!fx.riso)}
    {flag('style.effects.shadows', "Ombres portées des bâtiments (d'après leur hauteur)", !!fx.shadows)}<EffectNote id="shadows" />
    {fx.shadows && <>
      <Slider id="slider-shadow-dir" dataK="style.shadow.dir" label="Direction des ombres" min={0} max={355} step={5} value={st.shadow.dir} format={shadowDirText} onInput={v => applyField('style.shadow.dir', v)} />
      <Slider id="slider-shadow-length" dataK="style.shadow.length" label="Longueur des ombres" min={0.25} max={3} step={0.05} value={st.shadow.length} format={v => '× ' + v.toFixed(2)} onInput={v => applyField('style.shadow.length', v)} />
    </>}
    <h3>Autour du repère</h3>
    {flag('style.effects.halo', "Halo du souvenir (la ville s'efface autour du lieu)", !!fx.halo)}
    <HaloShapeRow />
    {flag('style.effects.quarter', 'Quartier en relief (rues proches à la couleur du repère)', !!fx.quarter)}
    <GradientFlag />
    {flag('style.effects.watercolor', "Aquarelle (lavis de l'eau et des parcs, bords irréguliers, grain du pigment)", !!fx.watercolor)}<EffectNote id="watercolor" />
    {flag('style.effects.halftone', "Trame en demi-teinte (la carte se dissout en points d'imprimerie)", !!fx.halftone)}
    {fx.halftone && <>
      <Segmented id="halftone-from" label="Départ de la trame" value={st.halftone.from as HtFrom} onChange={v => applyField('style.halftone.from', v)}
        options={HALFTONE_FROM.map(k => ({value: k, label: HALFTONE_FROM_LABELS[k]}))} />
      <Slider id="slider-halftone-size" dataK="style.halftone.size" label="Taille des points" min={0.5} max={2.5} step={0.05} value={st.halftone.size} format={v => '× ' + v.toFixed(2)} onInput={v => applyField('style.halftone.size', v)} />
      <Slider id="slider-halftone-reach" dataK="style.halftone.reach" label="Étendue de la trame" min={10} max={60} step={1} value={st.halftone.reach} format={v => v + ' %'} onInput={v => applyField('style.halftone.reach', v)} />
    </>}
    {(fx.halo || fx.quarter || fx.gradient) && <Slider id="slider-focus" outId="out-focus" dataK="style.focusRadius" label="Rayon autour du repère" min={10} max={60} step={1} value={st.focusRadius} format={v => v + ' %'} onInput={v => applyField('style.focusRadius', v)} />}
    <h3 id="h-fx-print">Tirage</h3>
    <Segmented id="print-tone" label="Tirage de la carte" wrap value={st.print as PrintTone} onChange={v => applyField('style.print', v)}
      options={PRINT_TONES.map(k => ({value: k, label: PRINT_TONE_LABELS[k]!}))} />
    {st.print !== 'none' && <p class="hint" id="print-hint">{PRINT_HINTS[st.print]}</p>}
    <h3 id="h-orn">Ornements</h3>
    {flag('style.ornaments.scale', 'Échelle graphique', !!on.scale)}
    {flag('style.ornaments.compass', 'Rose des vents', !!on.compass)}
    {on.compass && <Segmented id="compass-style" label="Style de la rose des vents" value={on.compassStyle as CompassStyle} onChange={v => applyField('style.ornaments.compassStyle', v)}
      options={COMPASS_STYLES.map(k => ({value: k, label: COMPASS_STYLE_LABELS[k]!}))} />}
    {flag('style.ornaments.grid', 'Graduations (latitude et longitude)', !!on.grid)}
    {flag('style.ornaments.neatline', 'Bordure graduée (minutes de latitude et longitude)', !!on.neatline)}
    {flag('style.ornaments.cartouche', 'Cartouche ancien (titre et coordonnées)', !!on.cartouche)}
    {flag('style.ornaments.legend', 'Légende des calques affichés', !!on.legend)}
    {(on.neatline || on.cartouche) && <p class="hint" id="orn-hint">Bordure graduée : carte rectangulaire, ni tournée ni en perspective. Cartouche : pas sur un cœur.</p>}
      </Fold>
    </div>
    <Fold id="fold-more-texts" title="Textes" current="typographie, polices, réglage par texte, plaques">
      <Fold id="fold-typo-types" headId="h-typo-types" title="Typographie type" current={typoType(parts.style.value.typography.type)?.name ?? 'aucune'} defaultOpen>
        <Once><div id="look-typotype-root"></div></Once>
      </Fold>
      <Once><div id="look-fonts-root"></div></Once>
      <Fold id="fold-typo-lines" headId="h-typo-lines" title="Réglage par texte" current="police, graisse, couleur, ombre, contour de chaque texte">
        <Once><div id="look-textstyle-root"></div></Once>
      </Fold>
      <Fold id="fold-typo-plates" headId="h-typo-plates" title="Modes illustrés : ombre, contour et plaques" current="ombre, contour, fond et trait des plaques">
        <Once><div id="look-textfx-root"></div></Once>
      </Fold>
    </Fold>
  </>;
}

/** Groupe « Calques » (#187, lot 3 ; remonté au premier niveau de l'allure avec « Éléments de la carte ») : un bloc par calque, ordre, et « Mes ajouts »
 *  (zones, flèches, mots). Identifiant `fold-look-layers` ; l'état replié reste mémorisé par appareil. */
function LayersLook() {
  const ly = parts.style.value.layers;
  revision.value;   // type d'affiche
  return <>
    <Fold id="fold-look-layers" headId="h-layers" title="Calques" current="mes ajouts, calques de la carte, ordre" badgeGroup="Calques">
      {/* Sous-groupes : « Mes ajouts » tout en haut, puis les calques de la carte, puis leur ordre */}
      <Fold id="fold-layers-adds" headId="h-personal" title="Mes ajouts" current="zones, flèches, mots">
        <PersonalLayers />
      </Fold>
      <Fold id="fold-layers-map" headId="h-layers-map" title="Calques de la carte" current="eau, parcs, bâtiments, rail, métro, nature, ferries" defaultOpen>
    <LayerRow layer="water" title="Eau" color="water" />
      <LayerRow layer="parks" title="Parcs et espaces verts" color="park" show={flag('style.layers.parks', 'Afficher les parcs et espaces verts', !!ly.parks)} on={!!ly.parks} />
      <LayerRow layer="buildings" title="Bâtiments" color="building" show={flag('style.layers.buildings', 'Afficher les bâtiments', !!ly.buildings)} on={!!ly.buildings} />
      <LayerRow layer="rail" title="Voies ferrées" color="rail" show={flag('style.layers.rail', 'Afficher les voies ferrées', !!ly.rail)} on={!!ly.rail} />
      <LayerRow layer="transit" title="Métro et tramway" show={flag('style.layers.transit', 'Afficher le métro et le tramway', !!ly.transit)} on={!!ly.transit}
      hint="Trait plein, à la couleur des voies ferrées ; les tunnels suivent le réglage du tracé." />
      <LayerRow layer="nature" title="Nature" show={flag('style.layers.nature', 'Afficher les zones humides et les terres agricoles', !!ly.nature)} on={!!ly.nature}
      hint="Sous les parcs, d'une teinte plus pâle que la leur. Les bois et prairies restent dans les parcs." />
      <LayerRow layer="ferry" title="Ferries" show={flag('style.layers.ferry', 'Afficher les lignes de ferry', !!ly.ferry)} on={!!ly.ferry}
      hint="Tirets à l'encre de l'eau." />
      </Fold>
      <Fold id="fold-layers-order" headId="h-layer-order" title="Ordre des calques" current="du dessus vers le dessous">
        <LayerOrder />
      </Fold>
    </Fold>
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

/** Groupe « Éléments de l'illustration » (modes illustrés) : composition, prompt, image (montés à la demande dans #illustration-root par
 *  src/ui/step-illustration.tsx) et papier jauni. Ouvert par défaut : c'est le cœur d'une affiche illustrée ; le repli choisi est mémorisé. */
function IllusGroup() {
  const il = parts.illustration.value;
  return <Fold id="fold-look-illus" title="Éléments de l'illustration" current="composition, prompt, image, papier" defaultOpen>
    <Once><div id="illustration-root"></div></Once>
    <Toggle id="illus-paper" dataK="illustration.paper" label="Papier jauni sur l'illustration" checked={!!il.paper} onChange={(v, el) => applyField('illustration.paper', v, el)} />
  </Fold>;
}

/** Monte les composants de l'étape dans leurs emplacements */
export function mountLook(): void {
  render(<LookCore />, document.getElementById('look-core-root')!);
  render(<IllusGroup />, document.getElementById('illustration-section')!);
  render(<MoreLook />, document.getElementById('look-more-root')!);   // crée les emplacements hébergés avant que les autres modules les montent
  render(<Paper />, document.getElementById('look-paper-root')!);
  render(<MapLook />, document.getElementById('look-map-root')!);
  render(<LayersLook />, document.getElementById('look-layers-root')!);
}
