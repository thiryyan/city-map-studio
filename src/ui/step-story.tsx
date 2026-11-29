/* City Map Studio — Étape 1 · L'histoire : « Que célébrez-vous ? » (Horizon 2, lot 2, #126).
 * Essentiel : modèles de texte, titre, sous-titre, date, noms, dédicace (chacun avec sa case « afficher »).
 * Plus de réglages : taille de tous les textes et de chaque ligne, coupure de la dédicace, coordonnées, ordre des lignes.
 * Le composant se déduit du document (signals par partie, src/core/doc/store.ts) et de l'ajustement des lignes (src/core/fit.ts) ;
 * il écrit par update() comme le reste de l'application et ne tient aucun état propre. */
import {render} from 'preact';
import {useEffect, useRef} from 'preact/hooks';
import {LAYOUTS, OCCASIONS} from '../content/config.js';
import {LINE_KEYS} from '../content/enums.js';
import {DEFAULT_DOC} from '../core/doc/schema.js';
import {doc} from '../core/doc/state.js';
import {parts, revision, update} from '../core/doc/store.js';
import {fitState} from '../core/fit.js';
import {coordText} from '../core/geo/geo.js';
import {currentOrder} from '../core/order.js';
import {setPath} from '../core/path.js';
import {frDate, isoFromFr} from '../core/text.js';
import {toast} from '../core/dom.js';
import {applyOccasion, setDedWrap, setLayout} from '../features/presets.js';
import {changed, FIT_NAMES} from '../view/preview.js';
import {MoreSettings} from './components/section.js';
import {Segmented} from './components/segmented.js';
import {moreActive} from './more-sections.js';
import {syncOutputs, updateFontSamples} from './panel.js';
import {updateMarkerTxt} from './panel-coords.js';
import {LINE_NAMES} from './illustration-text.js';

type Line = 'title' | 'subtitle' | 'dedication' | 'names' | 'date' | 'coords';

/** Écrit un réglage de texte ou de ligne (même chaîne que les champs liés du panneau : écriture, valeurs lues, aperçu) */
function setField(k: string, v: unknown) {
  update(s => setPath(s, k, v)); syncOutputs();
  if (k === 'texts.title' || k === 'texts.names' || k === 'texts.dedication') updateFontSamples();
  changed();
}

/** Ligne de texte : case « afficher » et champ */
function LineField({k, label, shown, value, children}: {k: Line; label: string; shown: boolean; value: string; children?: preact.ComponentChildren}) {
  const name = LINE_NAMES[k], key = k === 'coords' ? 'texts.coordsManual' : 'texts.' + k;
  return <>
    <label class="f show"><input type="checkbox" data-k={`style.typography.show.${k}`} aria-label={`Afficher ${k === 'title' ? 'le titre' : k === 'subtitle' ? 'le sous-titre' : k === 'dedication' ? 'la dédicace' : k === 'names' ? 'les noms' : k === 'date' ? 'la date' : 'les coordonnées'}`}
      checked={shown} onInput={e => setField(`style.typography.show.${k}`, (e.currentTarget as HTMLInputElement).checked)} />{label}</label>
    {children ?? <input type="text" data-k={key} aria-label={name === 'Coordonnées' ? 'Coordonnées affichées' : name}
      value={value} onInput={e => setField(key, (e.currentTarget as HTMLInputElement).value)} />}
  </>;
}

/** Date : saisie libre, ou calendrier natif (champ « date » transparent par-dessus le bouton, pour fonctionner aussi sur iOS) */
function DateField({shown, value}: {shown: boolean; value: string}) {
  const cal = useRef<HTMLInputElement>(null);
  const prime = () => { const v = isoFromFr(doc.texts.date); if (v && cal.current) cal.current.value = v; };
  return <LineField k="date" label="Date" shown={shown} value={value}>
    <div class="row"><input class="grow" type="text" data-k="texts.date" aria-label="Date" value={value} onInput={e => setField('texts.date', (e.currentTarget as HTMLInputElement).value)} />
      <label class="btn datebtn" title="Choisir dans le calendrier">
        <svg width="18" height="18" viewBox="0 0 20 20" aria-hidden="true"><rect x="3" y="4.5" width="14" height="12.5" rx="2" fill="none" stroke="currentColor" stroke-width="1.7" /><path d="M3 8.5h14M7 2.5v4M13 2.5v4" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" /></svg>
        <span class="xl2">Calendrier</span>
        <input type="date" id="dateIn" ref={cal} aria-label="Choisir la date dans le calendrier" onFocus={prime} onPointerDown={prime}
          onChange={e => { const t = frDate((e.currentTarget as HTMLInputElement).value); if (!t) return; update(s => (s.texts.date = t)); update(s => (s.style.typography.show.date = true)); changed(); toast('Date : ' + t); }} />
      </label></div>
  </LineField>;
}

/** Note « Sans effet… » avec son bouton, sur le modèle des réglages dépendants (§ 6.1 du dossier technique) */
function DepNote({text, label, onClick}: {text: string; label: string; onClick: () => void}) {
  return <p class="depnote"><span>{text} </span><button type="button" class="lnk" onClick={onClick}>{label}</button></p>;
}

/** Note d'ajustement : lignes réduites pour tenir dans l'affiche, avec le raccourci vers deux lignes pour la dédicace */
function FitNote() {
  const {fit, twoLines} = fitState.value, ks = Object.keys(fit);
  return <p class="fitnote" id="fitNote" aria-live="polite">
    {ks.length ? `↘ Réduit pour tenir dans l'affiche : ${ks.map(k => `${FIT_NAMES[k]} (${Math.round(fit[k] * 100)} %)`).join(', ')}. Raccourcissez le texte ou baissez une autre taille.` : ''}
    {twoLines && <> <button type="button" class="lnk" onClick={() => setDedWrap('two-lines')}>Passer la dédicace sur deux lignes</button></>}
  </p>;
}

/** Taille d'une ligne : curseur de 60 à 150 %, marqué ↘ quand la ligne est réduite pour tenir */
function LineSize({k, name, label, value}: {k: Line; name: string; label: string; value: number}) {
  const f = fitState.value.fit[k];
  return <div class="tsz"><span>{name}</span>
    <input type="range" data-k={`style.typography.textScale.${k}`} min={60} max={150} step={5} aria-label={label} value={value}
      onInput={e => setField(`style.typography.textScale.${k}`, parseFloat((e.currentTarget as HTMLInputElement).value))} />
    <output id={`oTs-${k}`} class={f ? 'shrunk' : ''} title={f ? `Réduit à ${Math.round(f * 100)} % pour tenir dans l'affiche` : ''}>{value} %{f ? ' ↘' : ''}</output></div>;
}

const SIZES: [Line, string, string][] = [['title', 'Titre', 'Taille du titre'], ['subtitle', 'Sous-titre', 'Taille du sous-titre'], ['dedication', 'Dédicace', 'Taille de la dédicace'],
  ['names', 'Noms', 'Taille des noms'], ['date', 'Date', 'Taille de la date'], ['coords', 'Coordonnées', 'Taille des coordonnées']];

/** Ordre des lignes : liste numérotée, boutons Monter et Descendre (le focus suit la ligne déplacée) */
function LineOrder({show}: {show: Record<string, boolean>}) {
  revision.value;   // l'ordre par défaut dépend du type d'affiche et du gabarit
  const O = currentOrder(doc), moved = useRef<{k: string; d: number} | null>(null), box = useRef<HTMLOListElement>(null);
  useEffect(() => {
    const m = moved.current; if (!m) return; moved.current = null;
    const b = box.current?.querySelector<HTMLButtonElement>(`button[data-k="${m.k}"][data-d="${m.d}"]`);
    (b && !b.disabled ? b : box.current?.querySelector<HTMLElement>(`button[data-k="${m.k}"]:not(:disabled)`))?.focus();
  });
  const move = (k: string, d: number) => {
    const o = currentOrder(doc), i = o.indexOf(k), j = i + d; if (j < 0 || j >= o.length) return;
    [o[i], o[j]] = [o[j], o[i]]; update(s => (s.style.typography.lineOrder = o)); moved.current = {k, d}; changed();
  };
  return <>
    <ol class="lorder" id="lineOrderList" aria-labelledby="hOrder" ref={box}>
      {O.map((k, i) => {
        const off = show[k] === false, name = LINE_NAMES[k];
        return <li key={k} class={off ? 'off' : ''}><span>{name + (off ? ' (masquée)' : '')}</span>
          <button type="button" data-k={k} data-d={-1} aria-label={`Monter : ${name}`} title="Monter" disabled={i === 0} onClick={() => move(k, -1)}>↑</button>
          <button type="button" data-k={k} data-d={1} aria-label={`Descendre : ${name}`} title="Descendre" disabled={i === O.length - 1} onClick={() => move(k, 1)}>↓</button></li>;
      })}
    </ol>
    <div class="row end" hidden={!doc.style.typography.lineOrder}>
      <button class="lnk" id="bOrderReset" type="button" onClick={() => { update(s => (s.style.typography.lineOrder = null)); changed(); toast('Lignes dans l’ordre du gabarit · « Annuler » pour revenir'); }}>Ordre du gabarit</button></div>
  </>;
}

/** Notes sur les réglages empêchés par un autre choix (même règle que src/ui/dependent-settings.ts) */
function Notes() {
  revision.value;
  const T = doc.style.typography, lay = doc.style.layout, name = (LAYOUTS.find(x => x[0] === lay) || [, lay])[1] as string, map = doc.kind === 'map';
  const out: preact.ComponentChildren[] = [];
  const classic = () => setLayout('classic');
  if (map && T.show.subtitle && ['souvenir', 'polaroid'].includes(lay))
    out.push(<DepNote key="subtitle" text={`Le gabarit « ${name} » n'affiche pas le sous-titre.`} label="Passer au gabarit Cadre" onClick={classic} />);
  if (map && T.show.title !== false && lay === 'typo')
    out.push(<DepNote key="typo" text="Sans effet avec le gabarit « Lettres » : le titre y prend toute la largeur." label="Passer au gabarit Cadre" onClick={classic} />);
  if (T.lineOrder && map && ['souvenir', 'travel', 'diptych'].includes(lay))
    out.push(<DepNote key="order" text={`Sans effet avec le gabarit « ${name} » : chaque ligne y a sa place.`} label="Passer au gabarit Cadre" onClick={classic} />);
  for (const k of LINE_KEYS) {
    const scale = (T.textScale as Record<string, number>)[k];
    if ((T.show as Record<string, boolean>)[k] === false && (scale !== 100 || (k === 'coords' && !!doc.texts.coordsManual)))
      out.push(<DepNote key={'hidden-' + k} text={`Sans effet : ${({title: 'le titre est masqué', subtitle: 'le sous-titre est masqué', coords: 'les coordonnées sont masquées', dedication: 'la dédicace est masquée', names: 'les noms sont masqués', date: 'la date est masquée'} as Record<string, string>)[k]} sur l'affiche.`}
        label={k === 'coords' || k === 'names' ? 'Les afficher' : 'L\'afficher'} onClick={() => setField(`style.typography.show.${k}`, true)} />);
  }
  return <>{out}</>;
}

export function StepStory() {
  const T = parts.texts.value, S = parts.style.value, Ty = S.typography, show = Ty.show as Record<string, boolean>, scale = Ty.textScale as Record<string, number>;
  parts.places.value; revision.value;   // le texte des coordonnées suit le repère
  return <>
    <h2 class="sec step-head" id="hStory">L’histoire <small>Que célébrez-vous ?</small></h2>
    <h3 id="hLines">Vos textes</h3>
    <p class="hint">Cochez les lignes à afficher : un texte décoché est conservé.</p>
    <p class="sublbl">En-tête</p>
    <LineField k="title" label="Titre (ville)" shown={show.title} value={T.title} />
    <LineField k="subtitle" label="Sous-titre / région" shown={show.subtitle} value={T.subtitle} />
    <p class="sublbl">Bas de l'affiche</p>
    <LineField k="dedication" label="Dédicace" shown={show.dedication} value={T.dedication} />
    <LineField k="names" label="Noms" shown={show.names} value={T.names} />
    <DateField shown={show.date} value={T.date} />
    <FitNote />
    <p class="sublbl" id="occLbl">Partir d'un modèle</p>
    <div class="chips" id="occasions" role="group" aria-labelledby="occLbl">
      {OCCASIONS.map(([k, n]) => <button type="button" class="chip" key={k} onClick={() => applyOccasion(k)}>{n}</button>)}
    </div>
    <Notes />
    <MoreSettings step="story" detail="tailles, ordre, coordonnées" forceOpen={moreActive('story')}>
      <div class="slider" id="hTextSize"><label for="sTsAll">Taille de tous les textes</label><output id="oTsAll">{Ty.textScaleAll} %</output>
        <input type="range" id="sTsAll" data-k="style.typography.textScaleAll" min={70} max={140} step={5} value={Ty.textScaleAll}
          onInput={e => setField('style.typography.textScaleAll', parseFloat((e.currentTarget as HTMLInputElement).value))} /></div>
      <div class="row end"><button class="lnk" id="bTsReset" type="button" onClick={() => {
        update(s => (s.style.typography.textScale = {...DEFAULT_DOC.style.typography.textScale})); update(s => (s.style.typography.textScaleAll = DEFAULT_DOC.style.typography.textScaleAll));
        changed(); toast('Tailles des textes rétablies'); }}>Tailles par défaut</button></div>
      <h3 id="hLineSizes">Taille de chaque ligne</h3>
      <p class="hint">Un texte trop long est réduit pour tenir dans la largeur (↘).</p>
      {SIZES.map(([k, n, l]) => <LineSize key={k} k={k} name={n} label={l} value={scale[k]} />)}
      <h3 id="hLineOpts">Dédicace et coordonnées</h3>
      <p class="sublbl" id="dedWrapLbl">Coupure de la dédicace</p>
      <Segmented id="dedWrapSeg" label="Retour à la ligne de la dédicace" value={Ty.dedWrap} onChange={v => setDedWrap(v)}
        options={[{value: 'auto', label: 'Auto', title: 'Deux lignes si, sur une seule, la dédicace devait être trop réduite'}, {value: 'one-line', label: 'Une ligne'}, {value: 'two-lines', label: 'Deux lignes'}]} />
      <LineField k="coords" label="Coordonnées (vide : celles du repère)" shown={show.coords} value={T.coordsManual}>
        <input type="text" id="coordsManual" data-k="texts.coordsManual" aria-label="Coordonnées affichées" placeholder={coordText()} value={T.coordsManual}
          onInput={e => setField('texts.coordsManual', (e.currentTarget as HTMLInputElement).value)} />
      </LineField>
      <p class="sublbl">Format des coordonnées</p>
      <Segmented id="coordSeg" label="Format des coordonnées" value={Ty.coordFormat}
        onChange={v => { update(s => (s.style.typography.coordFormat = v)); updateMarkerTxt(); changed(); }}
        options={[{value: 'decimal', label: 'Décimal'}, {value: 'dms', label: 'Degrés ° ′ ″'}]} />
      <h3 id="hOrder">Ordre des lignes</h3>
      <p class="hint">Gabarits à cartouche (Cadre, Fondu, Médaillon, Cœur, Arche, Polaroid, Ciel, Lettres) : les lignes suivent cet ordre. Affiches illustrées et blocs posés sur l'affiche : l'ordre s'applique dans chaque bloc (titre et sous-titre ; dédicace, noms, date et coordonnées, ces deux dernières sur une même ligne).</p>
      <LineOrder show={show} />
    </MoreSettings>
  </>;
}

/** Monte l'étape dans `#story-root` */
export function mountStory(): void { render(<StepStory />, document.getElementById('story-root')!); }
