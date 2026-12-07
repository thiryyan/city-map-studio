/* City Map Studio — Mes affiches (#193) : affiche ouverte (Enregistrer, Enregistrer sous, Abandonner les modifications), liste (recherche, tri, actions), corbeille,
 * fichier d'affiche (export, import avec choix). Tout se déduit des signals de src/features/saves.ts et src/features/saves-files.ts. */
import {useEffect, useRef, useState} from 'preact/hooks';
import {includeImages, saveNameDraft} from '../core/ui-signals.js';
import {SAVES_MAX} from '../storage/documents.js';
import {uniqueName} from '../core/names.js';
import {LAYOUT_NAME, deleteSave, duplicateSave, openState, purgeTrash, renameSave, replaceAsk, replaceWithCurrent, restoreFromTrash, restoreSave, revertOpen, saveAs, saveCurrent, saveOpen, saveThumb, savesState, selection, storageInfo, TRASH_WARN_BYTES, trashState, type Save} from '../features/saves.js';
import {applyPlan, cancelPlan, choicesFor, downloadBackup, downloadConfig, exportSelection, importConfigFile, importPlan, setAllConflicts, setChoice, type Choice, type Status} from '../features/saves-files.js';
import {THEMES} from '../content/config.js';
import {Fold} from './components/section.js';

const fmt = new Intl.DateTimeFormat('fr-FR', {dateStyle: 'medium', timeStyle: 'short'});
const dayFmt = new Intl.DateTimeFormat('fr-FR', {dateStyle: 'medium'});
const num = new Intl.NumberFormat('fr-FR', {maximumFractionDigits: 1});
/** Taille lisible : Ko, Mo ou Go */
export const size = (b: number) => b < 1024 * 1024 ? `${Math.max(1, Math.round(b / 1024))} Ko` : b < 1024 ** 3 ? `${num.format(b / 1024 / 1024)} Mo` : `${num.format(b / 1024 ** 3)} Go`;
const kindOf = (s: Save) => s.state.kind === 'illustration' ? 'Affiche illustrée' : s.state.kind === 'map-illustration' ? 'Carte + illustration' : `${LAYOUT_NAME(s.state.style.layout)} · ${THEMES[s.state.style.theme]?.name || ''}`;
const STATUS: Record<Status, string> = {new: 'Nouvelle', same: 'Déjà dans Mes affiches, identique', newer: 'Déjà dans Mes affiches : le fichier est plus récent', older: 'Déjà dans Mes affiches : le fichier est plus ancien', differs: 'Déjà dans Mes affiches : contenu différent', name: 'Une autre affiche porte ce nom'};
const CHOICE: Record<Choice, string> = {add: 'Ajouter', replace: 'Remplacer l\'existante', both: 'Garder les deux', skip: 'Ignorer', draft: 'Ouvrir sans enregistrer'};

/** Une affiche de la liste : ouvrir, et les autres actions sous « ⋯ » (renommer, dupliquer, remplacer par l'affiche en cours, télécharger, supprimer) */
function SaveItem({e, isOpen, liveDirty, picking, picked}: {e: Save; isOpen: boolean; liveDirty: boolean; picking: boolean; picked: boolean}) {
  const dirty = isOpen ? liveDirty : !!e.dirty;   // l'affiche ouverte se compare à l'écran ; les autres, à leur brouillon gardé
  const [panel, setPanel] = useState<'' | 'menu' | 'rename' | 'replace'>(''), [name, setName] = useState(e.name), [now, setNow] = useState('');
  const nameRef = useRef<HTMLInputElement>(null);
  useEffect(() => { if (panel === 'rename') nameRef.current?.select(); }, [panel]);
  return <li class={'save' + (isOpen ? ' isopen' : '')} data-id={e.id}>
    {e.thumb ? <img src={e.thumb} alt="" width={72} height={102} /> : <span class="nothumb" aria-hidden="true" />}
    <div class="meta">
      <b>{e.name}</b>
      <small>{`${fmt.format(new Date(e.updatedAt))} · ${kindOf(e)}`}</small>
      <small class="tags">{isOpen && <span class="tag">Ouverte</span>}{dirty ? <span class="tag dirty">● modifiée</span> : <span class="tag">✓ à jour</span>}</small>
      {picking && <label class="pick"><input type="checkbox" checked={picked} aria-label={`Choisir « ${e.name} » pour l'export`}
        onChange={ev => { const s = new Set(selection.value); (ev.currentTarget as HTMLInputElement).checked ? s.add(e.id) : s.delete(e.id); selection.value = s; }} />Choisir</label>}
    </div>
    <div class="acts">
      <button type="button" class="btn sm pri" disabled={isOpen} aria-label={isOpen ? `« ${e.name} » est ouverte` : `Ouvrir « ${e.name} »`} onClick={() => { void restoreSave(e.id); }}>{isOpen ? 'Ouverte' : 'Ouvrir'}</button>
      <button type="button" class="btn sm" aria-expanded={panel !== ''} aria-label={`Autres actions pour « ${e.name} »`} title="Autres actions" onClick={() => setPanel(panel ? '' : 'menu')}>⋯</button>
    </div>
    {panel === 'menu' && <div class="more" role="group" aria-label={`Actions pour « ${e.name} »`}>
      <button type="button" class="btn sm" onClick={() => { setName(e.name); setPanel('rename'); }}>Renommer</button>
      <button type="button" class="btn sm" onClick={() => { setPanel(''); void duplicateSave(e.id); }}>Dupliquer</button>
      {!isOpen && <button type="button" class="btn sm" onClick={() => { setNow(saveThumb()); setPanel('replace'); }}>Remplacer par l'affiche en cours</button>}
      <button type="button" class="btn sm" onClick={() => { setPanel(''); void downloadConfig(e); }}>Télécharger le fichier</button>
      <button type="button" class="btn sm danger" onClick={() => { setPanel(''); void deleteSave(e.id); }}>Mettre à la corbeille</button>
    </div>}
    {panel === 'rename' && <form class="more row" onSubmit={ev => { ev.preventDefault(); void renameSave(e.id, name).then(ok => { if (ok) setPanel(''); }); }}>
      <input ref={nameRef} type="text" class="grow" maxLength={80} value={name} aria-label={`Nouveau nom de « ${e.name} »`} onInput={ev => setName((ev.currentTarget as HTMLInputElement).value)} />
      <button type="submit" class="btn sm pri">Renommer</button><button type="button" class="btn sm" onClick={() => setPanel('')}>Annuler</button></form>}
    {panel === 'replace' && <div class="more repl" role="alertdialog" aria-label={`Remplacer « ${e.name} »`}>
      <div class="vs">{e.thumb ? <img src={e.thumb} alt={`« ${e.name} » aujourd'hui`} width={72} height={102} /> : <span class="nothumb" aria-hidden="true" />}<span aria-hidden="true">→</span><img src={now} alt="Affiche en cours" width={72} height={102} /></div>
      <p class="hint">« {e.name} » sera remplacée par l'affiche en cours. Vous pourrez annuler pendant quelques secondes.</p>
      <div class="row"><button type="button" class="btn sm on" onClick={() => { setPanel(''); void replaceWithCurrent(e.id); }}>Remplacer</button><button type="button" class="btn sm" onClick={() => setPanel('')}>Annuler</button></div></div>}
  </li>;
}

/** Corbeille : affiches supprimées depuis moins de 30 jours (hors limite), à remettre ou à supprimer pour de bon */
function Trash() {
  const {list, bytes} = trashState.value, [sure, setSure] = useState(false);
  useEffect(() => { if (!sure) return; const t = setTimeout(() => setSure(false), 4000); return () => clearTimeout(t); }, [sure]);
  if (!list.length) return null;
  return <details class="adv trash" id="trash">
    <summary><span>Corbeille</span><small>{`${list.length} affiche${list.length > 1 ? 's' : ''} · ${size(bytes)}`}</small></summary>
    <p class="hint">Les affiches supprimées restent ici 30 jours, sans compter dans la limite de {SAVES_MAX}, puis disparaissent d'elles-mêmes.</p>
    {bytes >= TRASH_WARN_BYTES && <p class="hint" id="trash-warn" role="status">La corbeille occupe {size(bytes)} : videz-la pour libérer de la place dans le navigateur.</p>}
    <ul class="saves" aria-label="Affiches de la corbeille">{list.map(t => <li class="save" key={t.id}>
      {t.thumb ? <img src={t.thumb} alt="" width={72} height={102} /> : <span class="nothumb" aria-hidden="true" />}
      <div class="meta"><b>{t.name}</b><small>{`Supprimée le ${dayFmt.format(new Date(t.deletedAt))} · ${t.left} jour${t.left > 1 ? 's' : ''} restant${t.left > 1 ? 's' : ''}`}</small></div>
      <div class="acts"><button type="button" class="btn sm pri" aria-label={`Remettre « ${t.name} » dans Mes affiches`} onClick={() => { void restoreFromTrash(t.id); }}>Remettre</button>
        <button type="button" class="btn sm danger" aria-label={`Supprimer « ${t.name} » définitivement`} onClick={() => { void purgeTrash(t.id); }}>Supprimer</button></div>
    </li>)}</ul>
    <button type="button" class={'btn wide' + (sure ? ' danger' : '')} id="btn-trash-empty" onClick={() => { if (!sure) { setSure(true); return; } setSure(false); void purgeTrash(); }}>{sure ? 'Confirmer : tout supprimer définitivement' : 'Vider la corbeille'}</button>
  </details>;
}

/** Import d'un fichier qui contient des affiches déjà présentes (ou plusieurs affiches) : un choix par affiche, rien n'est écrasé sans accord */
function ImportPlan() {
  const p = importPlan.value; if (!p) return null;
  const existing = p.entries.filter(en => en.status !== 'new').length, conflicts = p.entries.filter(en => en.status !== 'new' && en.status !== 'same').length;
  const todo = p.entries.filter(en => en.choice !== 'skip').length;
  return <div class="plan" id="import-plan" role="region" aria-label="Importer un fichier d'affiche">
    <p><b>{p.file}</b> · {p.entries.length} affiche{p.entries.length > 1 ? 's' : ''}{existing ? ` dont ${existing} déjà présente${existing > 1 ? 's' : ''}` : ''}</p>
    <ul>{p.entries.map((en, i) => <li key={en.save.id + i}>
      {en.save.thumb ? <img src={en.save.thumb} alt="" width={36} height={51} /> : <span class="nothumb" aria-hidden="true" />}
      <div class="meta"><b>{en.save.name}</b><small>{STATUS[en.status]}{en.target && en.status !== 'same' && en.status !== 'name' ? ` (« ${en.target.name} »)` : ''}</small></div>
      <select class="sel" aria-label={`Que faire de « ${en.save.name} » ?`} value={en.choice} onChange={ev => setChoice(i, (ev.currentTarget as HTMLSelectElement).value as Choice)}>
        {choicesFor(en.status, p.single).map(c => <option value={c} key={c}>{CHOICE[c]}</option>)}</select>
    </li>)}</ul>
    {conflicts > 1 && <div class="row bulk"><span class="hint">Pour celles qui existent déjà :</span>
      <button type="button" class="btn sm" onClick={() => setAllConflicts('replace')}>Tout remplacer</button>
      <button type="button" class="btn sm" onClick={() => setAllConflicts('both')}>Garder les deux</button>
      <button type="button" class="btn sm" onClick={() => setAllConflicts('skip')}>Tout ignorer</button></div>}
    <div class="row"><button type="button" class="btn pri grow" id="btn-plan-ok" disabled={!todo} onClick={() => { void applyPlan(); }}>{todo ? `Importer (${todo})` : 'Rien à importer'}</button>
      <button type="button" class="btn" id="btn-plan-cancel" onClick={cancelPlan}>Annuler</button></div>
  </div>;
}

/** Mes affiches : affiche ouverte, liste, corbeille, fichier d'affiche */
export function Saves() {
  const list = savesState.value, name = saveNameDraft.value, ask = replaceAsk.value, open = openState.value, sel = selection.value, store = storageInfo.value;
  const [asOpen, setAsOpen] = useState(false), [picking, setPicking] = useState(false), [q, setQ] = useState(''), [sort, setSort] = useState<'recent' | 'name' | 'old'>('recent');
  const named = !!open.name;
  const shown = (() => {
    const f = q.trim().toLowerCase(), l = f ? list.filter(e => e.name.toLowerCase().includes(f)) : [...list];
    return sort === 'name' ? l.sort((a, b) => a.name.localeCompare(b.name, 'fr')) : sort === 'old' ? l.reverse() : l;
  })();
  useEffect(() => { if (asOpen) { const i = document.getElementById('save-name') as HTMLInputElement | null; i?.focus({preventScroll: true}); i?.select(); } }, [asOpen]);
  const startSaveAs = () => { saveNameDraft.value = uniqueName(open.name.slice(0, 72) + ' (copie)', list.map(e => e.name)); replaceAsk.value = null; setAsOpen(true); };
  return <Fold id="fold-saves" headId="saves-title" title="Mes affiches" current={list.length ? `${list.length} enregistrée${list.length > 1 ? 's' : ''}` : 'Aucune'}>
    <p class="hint">Enregistrez l'affiche (lieu, cadrage, textes, style, effets) pour la retrouver plus tard. Les affiches restent dans ce navigateur : exportez-les en fichier pour les garder ailleurs ou les ouvrir sur un autre appareil. Les données importées (moteur Fichier) ne sont pas incluses.</p>
    <p class="openbar" id="open-state" role="status">{named
      ? <><span>Affiche ouverte : <b>{open.name}</b></span> {open.dirty ? <span class="tag dirty">● modifications non enregistrées</span> : <span class="tag">✓ à jour</span>}</>
      : <span>Affiche en cours · pas encore enregistrée</span>}</p>
    {named ? <div class="row" id="save-actions">
      <button class="btn pri grow" type="button" id="btn-save" onClick={() => { void saveOpen(); }}>Enregistrer</button>
      <button class="btn grow" type="button" id="btn-save-as" aria-expanded={asOpen} onClick={() => asOpen ? setAsOpen(false) : startSaveAs()}>Enregistrer sous…</button>
      <button class="btn grow" type="button" id="btn-revert" disabled={!open.dirty || !open.canRevert} title="Revenir à la dernière version enregistrée : « Annuler » rend les modifications" onClick={revertOpen}>Abandonner les modifications</button></div> : null}
    {(!named || asOpen) && <form id="save-form" class="row" onSubmit={e => { e.preventDefault(); void (named ? saveAs(name) : saveCurrent(name)).then(ok => { if (ok) setAsOpen(false); }); }}>
      <input type="text" id="save-name" class="grow" maxLength={80} aria-label="Nom de l'affiche à enregistrer" placeholder="Nom de l'affiche" autocomplete="off" value={name}
        onInput={e => { saveNameDraft.value = (e.currentTarget as HTMLInputElement).value; replaceAsk.value = null; }} />
      <button class="btn pri" type="submit" id="btn-save-name">{named ? 'Créer la copie' : 'Enregistrer'}</button></form>}
    {ask && <div class="depnote" role="alertdialog" aria-labelledby="replace-msg" id="replace-ask"><span id="replace-msg">Une autre affiche s'appelle déjà « {ask} ». La remplacer par l'affiche en cours ?</span>
      <button type="button" class="btn sm on" id="btn-replace-yes" onClick={() => { void saveCurrent(ask, true).then(ok => { if (ok) setAsOpen(false); }); }}>Remplacer</button>
      <button type="button" class="btn sm" id="btn-replace-no" onClick={() => { replaceAsk.value = null; }}>Annuler</button></div>}
    {list.length >= SAVES_MAX - 10 && <p class="hint" id="saves-limit" role="status">{list.length >= SAVES_MAX ? `Limite atteinte : ${SAVES_MAX} affiches. Supprimez-en une pour en enregistrer une autre.` : `${list.length} affiches sur ${SAVES_MAX} : la limite approche. Exportez ou supprimez celles dont vous n'avez plus besoin.`}</p>}
    {list.length >= 4 && <div class="row finder">
      <input type="search" id="saves-search" class="grow" aria-label="Rechercher une affiche" placeholder="Rechercher" value={q} onInput={e => setQ((e.currentTarget as HTMLInputElement).value)} />
      <select id="saves-sort" class="sel" aria-label="Trier les affiches" value={sort} onChange={e => setSort((e.currentTarget as HTMLSelectElement).value as 'recent' | 'name' | 'old')}>
        <option value="recent">Récentes d'abord</option><option value="name">Nom (A → Z)</option><option value="old">Anciennes d'abord</option></select></div>}
    <ul class="saves" id="saves-list" aria-label="Affiches enregistrées">{shown.map(e => <SaveItem key={e.id} e={e} isOpen={e.id === open.id} liveDirty={open.dirty} picking={picking} picked={sel.has(e.id)} />)}</ul>
    <p class="hint" id="saves-none" hidden={!(list.length && !shown.length)}>Aucune affiche ne correspond à « {q} ».</p>
    <p class="hint" id="saves-empty" hidden={list.length > 0}>Aucune affiche enregistrée pour l'instant. Astuce : Ctrl + S (⌘ + S) enregistre l'affiche en cours.</p>
    <Trash />
    <h3 id="files-title">Fichier d'affiche</h3>
    <p class="hint">Un fichier d'affiche garde tous les réglages d'une affiche : pour la sauvegarder, la mettre à jour depuis un autre appareil ou l'offrir en version modifiable.</p>
    <div class="row"><button class="btn grow" type="button" id="btn-cfg-export" onClick={() => { void downloadConfig(null); }}>Exporter l'affiche ouverte</button>
      <label class="btn grow">Importer un fichier<input type="file" id="cfg-in" accept=".json,application/json" hidden onChange={e => { const t = e.currentTarget as HTMLInputElement; if (t.files?.[0]) void importConfigFile(t.files[0]); t.value = ''; }} /></label></div>
    <div class="row">
      <button class="btn grow" type="button" id="btn-saves-pick" aria-pressed={picking} disabled={!list.length} onClick={() => { setPicking(!picking); if (picking) selection.value = new Set(); }}>{picking ? 'Terminer le choix' : 'Choisir des affiches…'}</button>
      <button class="btn grow" type="button" id="btn-saves-backup" disabled={!list.length} onClick={() => { void downloadBackup(); }}>{`Tout exporter${list.length ? ` (${list.length})` : ''}`}</button></div>
    {picking && <div class="row"><button class="btn grow on" type="button" id="btn-sel-export" disabled={!sel.size} onClick={() => { void exportSelection(); }}>{`Exporter la sélection (${sel.size})`}</button>
      <button class="btn grow" type="button" id="btn-sel-all" onClick={() => { selection.value = sel.size === list.length ? new Set() : new Set(list.map(e => e.id)); }}>{sel.size === list.length ? 'Tout désélectionner' : 'Tout sélectionner'}</button></div>}
    <ImportPlan />
    <label class="tog">Inclure les illustrations dans les fichiers<input type="checkbox" id="cfg-img" checked={includeImages.value} onChange={e => { includeImages.value = (e.currentTarget as HTMLInputElement).checked; }} /></label>
    <p class="hint">Les affiches illustrées gardent leur image dans ce navigateur. Incluse dans le fichier, elle voyage avec lui (fichier plus lourd) ; sinon, il faudra la réimporter sur un autre appareil. Le lien partagé ne contient jamais l'image.</p>
    {store && <p class="hint" id="storage-info">Espace du navigateur utilisé : {size(store.used)} sur {size(store.quota)}.</p>}
  </Fold>;
}
