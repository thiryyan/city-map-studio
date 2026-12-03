/* City Map Studio — Étape L'objet (#126) : relecture des réglages modifiés, export et son résultat, Mes affiches, fichiers et lien partagé.
 * Tout se déduit du document et des signals de src/core/ui-signals.ts (résultat de l'export, bouton bloqué, affiches enregistrées, lien). */
import {useEffect, useRef, useState} from 'preact/hooks';
import {doc} from '../core/doc/state.js';
import {parts, revision} from '../core/doc/store.js';
import {exportBlocked, exportResult, includeImages, saveNameDraft, shareUrl} from '../core/ui-signals.js';
import {exportPoster} from '../features/export.js';
import {shareLink} from '../features/share.js';
import {LAYOUT_NAME, deleteSave, downloadBackup, downloadConfig, importConfigFile, replaceAsk, restoreSave, saveCurrent, savesState, SAVES_MAX} from '../features/saves.js';
import {THEMES} from '../content/config.js';
import {Fold} from './components/section.js';
import {changesPanel} from './changes.js';
import {resetAll} from './panel.js';
import {STEPS} from './state.js';

/** Relecture : réglages qui s'écartent des valeurs par défaut, par partie (Voir, Réinitialiser) ; « Tout réinitialiser » demande confirmation */
export function Review() {
  parts.style.value; parts.places.value; parts.output.value; parts.illustration.value; revision.value;
  const L = changesPanel.list(), [sure, setSure] = useState(false), timer = useRef(0);
  const label = (id: string) => STEPS.find(s => s.id === id)?.label ?? id;
  return <Fold id="fold-review" headId="h-changes" title="Relecture : ce qui a changé" current={L.length ? `${L.length} partie${L.length > 1 ? 's' : ''} modifiée${L.length > 1 ? 's' : ''}` : 'Aucune modification'}>
    <p class="hint" id="changes-hint">Réglages qui s'écartent des valeurs par défaut, par partie (le lieu, le cadrage et vos textes ne sont jamais comptés). « Voir » ouvre le réglage ; « Réinitialiser » ne rétablit que cette partie, et « Annuler » revient en arrière.</p>
    <ul class="changes" id="changes-list" aria-labelledby="h-changes">
      {L.map(({g, items}) => <li key={g.id}>
        <div class="cg"><span class="ctab">{label(g.tab)}</span><b>{g.name}</b><small>{items.join(' · ')}</small></div>
        <div class="acts">
          <button type="button" class="btn sm" aria-label={'Voir : ' + g.name} onClick={() => changesPanel.reveal(g)}>Voir</button>
          <button type="button" class="btn sm" data-reset={g.id} aria-label={'Réinitialiser : ' + g.name} onClick={() => changesPanel.reset(g.id)}>Réinitialiser</button></div>
      </li>)}
    </ul>
    <p class="hint" id="changes-empty" hidden={L.length > 0}>Aucun réglage modifié : l'affiche suit les valeurs par défaut.</p>
    <button class={'btn wide' + (sure ? ' confirm' : '')} id="btn-reset" type="button" title="Revenir à tous les réglages par défaut, lieu et textes compris"
      onClick={() => { clearTimeout(timer.current); if (!sure) { setSure(true); timer.current = window.setTimeout(() => setSure(false), 4000); return; } setSure(false); resetAll(); }}>{sure ? 'Confirmer ?' : 'Tout réinitialiser'}</button>
  </Fold>;
}

/** Bouton d'export : bloqué tant que l'illustration n'est pas importée */
export function ExportButton({dims, dpi}: {dims: string; dpi: string}) {
  const b = exportBlocked.value;
  return <button class="btn pri" id="btn-export" type="button" disabled={b.off} title={b.title || undefined} onClick={() => { void exportPoster(); }}>
    <span>Exporter l'affiche HD<span class="xl" id="export-dims">&nbsp;· {dims}</span><span class="nw" id="export-dpi">&nbsp;· {dpi}</span></span></button>;
}

/** Résultat de l'export : aperçu, informations, téléchargement, partage */
export function ExportResultView() {
  const r = exportResult.value, dl = useRef<HTMLAnchorElement>(null);
  useEffect(() => { if (r) { dl.current?.focus({preventScroll: true}); document.getElementById('result')?.scrollIntoView?.({block: 'nearest'}); } }, [r?.href]);
  return <div class="result" id="result" hidden={!r} role="region" aria-label="Affiche exportée">
    <img id="result-img" alt="Aperçu de l'affiche exportée" src={r?.img} />
    <div class="hint" id="result-info">{r?.info}</div>
    <div class="hint">Si le téléchargement ne démarre pas, faites un appui long sur l'image puis « Enregistrer l'image ».</div>
    <div class="row"><a class="btn pri" id="result-dl" ref={dl} href={r?.href} download={r?.name}>Télécharger</a>
      <button class="btn" id="result-share" type="button" hidden={!r?.share} onClick={() => r?.share?.()}>Partager</button></div>
    <button class="btn sm" id="result-close" type="button" onClick={() => { exportResult.value = null; document.getElementById('btn-export')?.focus(); }}>Masquer l'aperçu</button>
  </div>;
}

const fmt = new Intl.DateTimeFormat('fr-FR', {dateStyle: 'medium', timeStyle: 'short'});
function SaveItem({e}: {e: ReturnType<typeof savesState.peek>[number]}) {
  const [sure, setSure] = useState(false);
  const kind = e.state.kind === 'illustration' ? 'Affiche illustrée' : e.state.kind === 'map-illustration' ? 'Carte + illustration' : `${LAYOUT_NAME(e.state.style.layout)} · ${THEMES[e.state.style.theme]?.name || ''}`;
  useEffect(() => { if (!sure) return; const t = setTimeout(() => setSure(false), 4000); return () => clearTimeout(t); }, [sure]);
  return <li class="save">
    {e.thumb ? <img src={e.thumb} alt="" width={56} height={79} /> : <span class="nothumb" aria-hidden="true" />}
    <div class="meta"><b>{e.name}</b><small>{`${fmt.format(new Date(e.savedAt))} · ${kind}`}</small></div>
    <div class="acts">
      <button type="button" class="btn sm pri" aria-label={`Restaurer « ${e.name} »`} onClick={() => { void restoreSave(e.id); }}>Restaurer</button>
      <button type="button" class="btn sm" aria-label={`Télécharger « ${e.name} »`} title="Télécharger le fichier" onClick={() => { void downloadConfig(e); }}>⤓</button>
      <button type="button" class={'btn sm' + (sure ? ' confirm' : '')} aria-label={`Supprimer « ${e.name} »`} title="Supprimer" onClick={() => { if (!sure) { setSure(true); return; } void deleteSave(e.id); }}>{sure ? 'Supprimer ?' : '✕'}</button>
    </div>
  </li>;
}

/** Mes affiches : enregistrer, restaurer, télécharger, supprimer ; fichier de configuration */
export function Saves() {
  const list = savesState.value, name = saveNameDraft.value, ask = replaceAsk.value;
  return <Fold id="fold-saves" headId="saves-title" title="Mes affiches" current={list.length ? `${list.length} enregistrée${list.length > 1 ? 's' : ''}` : 'Aucune'}>
    <p class="hint">Enregistrez la configuration de l'affiche (lieu, cadrage, textes, style, effets) pour la retrouver plus tard. Les affiches restent dans ce navigateur ; téléchargez-les en fichier pour les garder ailleurs ou les ouvrir sur un autre appareil. Les données importées (moteur Fichier) ne sont pas incluses.</p>
    <form id="save-form" class="row" onSubmit={e => { e.preventDefault(); void saveCurrent(name); }}>
      <input type="text" id="save-name" class="grow" maxLength={80} aria-label="Nom de l'affiche à enregistrer" placeholder="Nom de l'affiche" autocomplete="off" value={name}
        onInput={e => { saveNameDraft.value = (e.currentTarget as HTMLInputElement).value; replaceAsk.value = null; }} />
      <button class="btn pri" type="submit">Enregistrer</button></form>
    {ask && <div class="depnote" role="alertdialog" aria-labelledby="replace-msg" id="replace-ask"><span id="replace-msg">Une autre affiche s'appelle déjà « {ask} ». La remplacer par l'affiche en cours ?</span>
      <button type="button" class="btn sm on" id="btn-replace-yes" onClick={() => { void saveCurrent(ask, true); }}>Remplacer</button>
      <button type="button" class="btn sm" id="btn-replace-no" onClick={() => { replaceAsk.value = null; }}>Annuler</button></div>}
    {list.length >= SAVES_MAX - 5 && <p class="hint" id="saves-limit" role="status">{list.length >= SAVES_MAX ? `Limite atteinte : ${SAVES_MAX} affiches. Supprimez-en une pour en enregistrer une autre.` : `${list.length} affiches sur ${SAVES_MAX} : la limite approche. Téléchargez ou supprimez celles dont vous n'avez plus besoin.`}</p>}
    <ul class="saves" id="saves-list" aria-label="Affiches enregistrées">{list.map(e => <SaveItem key={e.id} e={e} />)}</ul>
    <p class="hint" id="saves-empty" hidden={list.length > 0}>Aucune affiche enregistrée pour l'instant. Astuce : Ctrl + S (⌘ + S) enregistre l'affiche en cours.</p>
  </Fold>;
}

/** Fichiers et lien partagé (Plus de réglages) : configuration de l'affiche en cours, sauvegarde complète, illustrations incluses, lien */
export function FilesAndShare() {
  const list = savesState.value, url = shareUrl.value;
  void doc;
  return <>
    <h3>Zone de sécurité</h3>
    <label class="tog">Afficher la zone de sécurité (5 mm du bord, imprimante de bureau)<input type="checkbox" id="safe-tog" /></label>
    <p class="hint" id="safe-warn" aria-live="polite"></p>
    <h3>Fichier de configuration</h3>
    <div class="row"><button class="btn grow" type="button" id="btn-cfg-export" onClick={() => { void downloadConfig(null); }}>Télécharger l'affiche en cours</button>
      <label class="btn grow">Ouvrir un fichier<input type="file" id="cfg-in" accept=".json,application/json" hidden onChange={e => { const t = e.currentTarget as HTMLInputElement; if (t.files?.[0]) void importConfigFile(t.files[0]); t.value = ''; }} /></label></div>
    <button class="btn wide" type="button" id="btn-saves-backup" disabled={!list.length} onClick={() => { void downloadBackup(); }}>Sauvegarder toutes mes affiches dans un fichier</button>
    <label class="tog">Inclure les illustrations dans les fichiers<input type="checkbox" id="cfg-img" checked={includeImages.value} onChange={e => { includeImages.value = (e.currentTarget as HTMLInputElement).checked; }} /></label>
    <p class="hint">Les affiches illustrées gardent leur image dans ce navigateur. Incluse dans le fichier, elle voyage avec lui (fichier plus lourd) ; sinon, il faudra la réimporter sur un autre appareil. Le lien partagé ne contient jamais l'image.</p>
    <h3>Partager par lien</h3>
    <button class="btn wide" type="button" id="btn-share" aria-describedby="share-note" onClick={() => { void shareLink(); }}>Copier le lien de l'affiche</button>
    <p class="hint" id="share-note">Ce lien contient le lieu et les textes.</p>
    <button class="btn wide" type="button" id="btn-gift" aria-describedby="gift-note" onClick={() => { void shareLink(true); }}>Copier le lien Présentoir</button>
    <p class="hint" id="gift-note">Pour offrir l'affiche : le destinataire voit « Une affiche vous attend », sans menus, avec l'effet de lumière. Les affiches illustrées et celles du moteur Fichier n'y sont pas disponibles.</p>
    <div id="share-box" hidden={!url}><input type="text" id="share-out" readOnly aria-label="Lien de l'affiche" value={url} /><p class="hint">Le lien contient le lieu, les textes et les réglages, encodés dans l'adresse : rien n'est envoyé à un serveur. Partagez-le seulement avec des personnes de confiance.</p></div>
    {/* Emplacement réservé aux Séries (lot 3) */}
    <div id="series-slot" hidden></div>
  </>;
}
