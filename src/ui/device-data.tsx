/* City Map Studio — « Données de l'appareil » (#206) : tout ce que l'application garde dans ce navigateur, par catégorie (taille, exporter, importer, supprimer),
 * sauvegarde et restauration complètes, remise à zéro. Aucune suppression sans confirmation ; chaque confirmation propose d'abord d'exporter.
 * Morceau chargé à la demande (src/ui/device-host.tsx). Après une restauration ou un effacement la page est rechargée : les copies en mémoire sont relues. */
import {signal} from '@preact/signals';
import {useEffect} from 'preact/hooks';
import {CATS, countText, summarize, type CatId, type Opened} from '../core/device-data/backup.js';
import {sizeText} from '../core/offline/tiles.js';
import {versionInfo} from '../core/ui-signals.js';
import {clearData, exportBackup, measure, readBackup, restoreBackup} from '../storage/device-data.js';

type Stats = Record<CatId, {count: number; bytes: number}>;
type Pending = {kind: 'delete'; cat: CatId} | {kind: 'wipe'} | {kind: 'restore'; cat?: CatId; opened: Opened; name: string; ids: CatId[]};
const stats = signal<Stats | null>(null), pending = signal<Pending | null>(null), busy = signal(''), note = signal<{text: string; err: boolean} | null>(null), ack = signal(false);
const label = (id: CatId) => CATS.find(c => c.id === id)!.label;
const say = (text: string, err = false) => { note.value = {text, err}; };
const refresh = async () => { stats.value = await measure(); };
const reloadSoon = (text: string) => { say(text); setTimeout(() => location.reload(), 1200); };

function save(blob: Blob, name: string) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}
async function download(cat?: CatId): Promise<void> {
  busy.value = 'Préparation du fichier…';
  try { const {blob, name} = await exportBackup(versionInfo.value.version || '', cat ? [cat] : undefined); save(blob, name); say(`Fichier « ${name} » téléchargé (${sizeText(blob.size)}).`); }
  catch (e) { say('Export impossible : ' + (e as Error).message, true); }
  finally { busy.value = ''; }
}
/** Fichier choisi : il est lu et validé, puis la restauration attend la confirmation */
async function chooseFile(f: File, cat?: CatId): Promise<void> {
  busy.value = 'Lecture de la sauvegarde…'; note.value = null;
  try {
    const o = await readBackup(f), sum = summarize(o), ids = (cat ? [cat] : CATS.map(c => c.id)).filter(id => sum[id] > 0);
    if (!ids.length) { say(cat ? `Cette sauvegarde ne contient aucune donnée « ${label(cat).toLowerCase()} ».` : 'Cette sauvegarde est vide.', true); return; }
    pending.value = {kind: 'restore', cat, opened: o, name: f.name, ids};
  } catch (e) { say((e as Error).message, true); }
  finally { busy.value = ''; }
}
async function doRestore(p: Extract<Pending, {kind: 'restore'}>): Promise<void> {
  busy.value = 'Restauration…';
  try { const n = await restoreBackup(p.opened, p.ids); pending.value = null; reloadSoon(`Restauration terminée : ${n.toLocaleString('fr-FR')} éléments. Rechargement…`); }
  catch (e) { say('Restauration impossible : ' + (e as Error).message, true); busy.value = ''; }
}
async function doClear(ids?: CatId[]): Promise<void> {
  busy.value = 'Suppression…';
  try { await clearData(ids); pending.value = null; reloadSoon(ids ? 'Supprimé. Rechargement…' : 'Application remise à zéro. Rechargement…'); }
  catch (e) { say('Suppression impossible : ' + (e as Error).message, true); busy.value = ''; }
}
const dateText = (iso: string) => { try { return new Date(iso).toLocaleDateString('fr-FR', {day: 'numeric', month: 'long', year: 'numeric'}); } catch { return ''; } };
const pick = (cat?: CatId) => (e: Event) => { const i = e.currentTarget as HTMLInputElement, f = i.files?.[0]; i.value = ''; if (f) void chooseFile(f, cat); };

function Confirm() {
  const p = pending.value, s = stats.value; if (!p) return null;
  if (p.kind === 'delete') {
    const c = s?.[p.cat], what = c ? `${countText(p.cat, c.count)} (${sizeText(c.bytes)})` : label(p.cat);
    return <div class="perf-confirm" id="dd-confirm" role="alertdialog" aria-label={'Supprimer : ' + label(p.cat)}>
      <p><b>Supprimer {label(p.cat).toLowerCase()} de cet appareil ?</b> {what}. Cette action est définitive.{p.cat === 'prefs' ? ' L\'accord réseau, le mode de la carte et vos réglages d\'affichage seront aussi réinitialisés.' : ''}</p>
      <div class="row"><button class="btn sm" type="button" id="dd-confirm-export" disabled={!!busy.value} onClick={() => { void download(p.cat); }}>Exporter d'abord</button>
        <button class="btn sm pri" type="button" id="dd-confirm-go" disabled={!!busy.value} onClick={() => { void doClear([p.cat]); }}>Supprimer</button>
        <button class="btn sm" type="button" id="dd-cancel" onClick={() => { pending.value = null; }}>Annuler</button></div></div>;
  }
  if (p.kind === 'restore') {
    const sum = summarize(p.opened), list = p.ids.map(id => countText(id, sum[id])).join(', ');
    return <div class="perf-confirm" id="dd-confirm" role="alertdialog" aria-label="Restaurer une sauvegarde">
      <p><b>Restaurer « {p.name} » ?</b> Sauvegarde du {dateText(p.opened.header.created)}{p.opened.header.app ? ` (version ${p.opened.header.app})` : ''} : {list}. Les éléments de même identifiant sont remplacés ; rien d'autre n'est supprimé.</p>
      <div class="row"><button class="btn sm pri" type="button" id="dd-confirm-go" disabled={!!busy.value} onClick={() => { void doRestore(p); }}>Restaurer</button>
        <button class="btn sm" type="button" id="dd-cancel" onClick={() => { pending.value = null; }}>Annuler</button></div></div>;
  }
  const rows = CATS.filter(c => (s?.[c.id].count ?? 0) > 0);
  return <div class="perf-confirm" id="dd-confirm" role="alertdialog" aria-label="Tout effacer">
    <p><b>Remettre l'application à zéro ?</b> Seront effacés de cet appareil, sans retour possible :</p>
    <ul>{rows.length ? rows.map(c => <li key={c.id}>{countText(c.id, s![c.id].count)} ({sizeText(s![c.id].bytes)}) : {c.label.toLowerCase()}</li>) : <li>aucune donnée enregistrée</li>}</ul>
    <p class="hint">La copie hors ligne de l'application est conservée : elle redémarre comme à la première visite. Les fichiers déjà téléchargés sur l'appareil ne sont pas touchés.</p>
    <label class="tog">J'ai compris : tout sera effacé définitivement<input type="checkbox" id="dd-wipe-ack" checked={ack.value} onChange={e => { ack.value = (e.currentTarget as HTMLInputElement).checked; }} /></label>
    <div class="row"><button class="btn sm" type="button" id="dd-confirm-export" disabled={!!busy.value} onClick={() => { void download(); }}>Sauvegarder d'abord</button>
      <button class="btn sm pri" type="button" id="dd-confirm-go" disabled={!ack.value || !!busy.value} onClick={() => { void doClear(); }}>Effacer définitivement</button>
      <button class="btn sm" type="button" id="dd-cancel" onClick={() => { pending.value = null; ack.value = false; }}>Annuler</button></div></div>;
}

/** Contenu de la section « Données de l'appareil » des Préférences */
export function DeviceData() {
  useEffect(() => { void refresh(); }, []);
  const s = stats.value, b = busy.value, n = note.value, off = !!b || !!pending.value;
  const total = s ? CATS.reduce((t, c) => t + s[c.id].bytes, 0) : 0;
  return <div id="device-data">
    <p class="hint">Tout ce que l'application garde dans ce navigateur : rien n'est envoyé ailleurs. Une sauvegarde est un fichier à conserver, pour changer d'appareil ou ne rien perdre si le navigateur efface ses données.</p>
    <ul class="perf-hist" id="dd-list" aria-label="Données gardées sur cet appareil">
      {CATS.map(c => { const v = s?.[c.id]; return <li key={c.id} data-cat={c.id}>
        <div class="row"><span class="grow"><b>{c.label}</b><br /><small>{v ? `${countText(c.id, v.count)}${v.count ? ' · ' + sizeText(v.bytes) : ''}` : 'Mesure…'}</small></span></div>
        <div class="row">
          <button class="btn sm" type="button" data-dd-export={c.id} disabled={off || !v?.count} aria-label={'Exporter : ' + c.label} onClick={() => { void download(c.id); }}>Exporter</button>
          <label class="btn sm" aria-disabled={off}>Importer<input type="file" hidden accept=".cmsbak,application/octet-stream" data-dd-import={c.id} disabled={off} onChange={pick(c.id)} aria-label={'Importer : ' + c.label} /></label>
          <button class="btn sm" type="button" data-dd-delete={c.id} disabled={off || !v?.count} aria-label={'Supprimer : ' + c.label} onClick={() => { note.value = null; pending.value = {kind: 'delete', cat: c.id}; }}>Supprimer</button></div>
      </li>; })}
    </ul>
    {s && <p class="hint" id="dd-total">Total estimé : {sizeText(total)}.</p>}
    <h4 class="mt8">Sauvegarde complète</h4>
    <div class="row">
      <button class="btn sm pri" type="button" id="dd-backup" disabled={off} onClick={() => { void download(); }}>Enregistrer une sauvegarde</button>
      <label class="btn sm" aria-disabled={off}>Restaurer une sauvegarde<input type="file" hidden accept=".cmsbak,application/octet-stream" id="dd-restore-in" disabled={off} onChange={pick()} /></label></div>
    <Confirm />
    {b && <p class="hint" role="status">{b}</p>}
    {n && <p class={'hint' + (n.err ? ' err' : '')} role={n.err ? 'alert' : 'status'} id="dd-note">{n.text}</p>}
    <h4 class="mt8">Remise à zéro</h4>
    <p class="hint">Efface toutes les données de cet appareil (affiches, Séries, recettes, images, cartes, réglages) et redémarre l'application comme à la première visite.</p>
    <button class="btn sm" type="button" id="dd-wipe" disabled={off} onClick={() => { note.value = null; ack.value = false; pending.value = {kind: 'wipe'}; }}>Tout effacer…</button>
  </div>;
}
