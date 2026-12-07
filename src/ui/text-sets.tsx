/* City Map Studio — Jeux de textes (#199), dans « Vos textes » de L'histoire : enregistrer les textes de l'affiche sous un nom, les remettre sur une autre
 * affiche sans toucher au reste, les exporter dans un fichier .txt (à modifier hors de l'application) et le réimporter. Logique : src/features/text-sets.ts.
 * Chargé à la demande depuis src/app/main.ts. */
import {render} from 'preact';
import {useRef, useState} from 'preact/hooks';
import {toast} from '../core/dom.js';
import {doc} from '../core/doc/state.js';
import {revision} from '../core/doc/store.js';
import {applySet, currentTexts, deleteSet, FILE_MAX, listSets, parseTxt, saveSet, SET_FIELDS, SETS_MAX, toTxt, txtName, type TextSet} from '../features/text-sets.js';
import {Fold} from './components/section.js';

const download = (text: string, file: string) => {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], {type: 'text/plain;charset=utf-8'})); a.download = file;
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
};
const summary = (t: TextSet['texts']) => [t.title, t.names, t.date].filter(Boolean).join(' · ') || 'Aucun texte';

export function TextSets() {
  revision.value;
  const [, setTick] = useState(0), [name, setName] = useState(''), file = useRef<HTMLInputElement>(null), sets = listSets();
  const refresh = () => setTick(n => n + 1);
  const save = () => {
    const t = currentTexts();
    if (!SET_FIELDS.some(([k]) => t[k]?.trim())) { toast('Aucun texte à enregistrer : saisissez-les d\'abord', true); return; }
    const s = saveSet(name || doc.texts.title || 'Mes textes', t); if (!s) return;
    setName(''); refresh(); toast(`Jeu de textes « ${s.name} » enregistré`);
  };
  const restore = (s: TextSet) => { const n = applySet(s.texts, `les textes « ${s.name} »`); toast(`Textes « ${s.name} » remis sur l'affiche (${n} texte${n > 1 ? 's' : ''}) · « Annuler » pour revenir`); };
  const remove = (s: TextSet) => { deleteSet(s.id); refresh(); toast(`Jeu de textes « ${s.name} » supprimé`); };
  const exportTxt = (n: string, t: TextSet['texts']) => { download(toTxt(t, n), txtName(n)); toast('Fichier .txt téléchargé : modifiez-le, puis importez-le ici'); };
  const importTxt = async (f: File | undefined) => {
    if (!f) return;
    if (f.size > FILE_MAX) { toast('Fichier trop volumineux pour un jeu de textes (64 Ko au plus)', true); return; }
    const r = parseTxt(await f.text()), n = Object.keys(r.texts).length;
    if (!n) { toast('Aucun texte reconnu : chaque ligne doit être de la forme « Titre : … », « Dédicace : … »', true); return; }
    applySet(r.texts, 'les textes du fichier');
    toast(`${n} texte${n > 1 ? 's' : ''} lu${n > 1 ? 's' : ''} dans le fichier${r.ignored ? ` (${r.ignored} ligne${r.ignored > 1 ? 's' : ''} ignorée${r.ignored > 1 ? 's' : ''})` : ''} · « Annuler » pour revenir`);
  };
  return <Fold id="fold-textsets" headId="h-textsets" title="Jeux de textes" current={sets.length ? `${sets.length} enregistré${sets.length > 1 ? 's' : ''}` : 'enregistrer, restaurer, fichier .txt'}>
    <p class="hint">Gardez vos textes pour une autre affiche, ou échangez-les avec un fichier .txt. Restaurer ne change que les textes.</p>
    <div class="row"><input class="grow" type="text" id="textset-name" aria-label="Nom du jeu de textes" placeholder={doc.texts.title || 'Nom du jeu de textes'} value={name} maxLength={54}
      onInput={e => setName((e.currentTarget as HTMLInputElement).value)} onKeyDown={e => { if (e.key === 'Enter') save(); }} />
      <button type="button" class="btn" id="textset-save" onClick={save}>Enregistrer mes textes</button></div>
    <ul class="setlist" id="textset-list" aria-label="Jeux de textes enregistrés">
      {sets.map(s => <li key={s.id}><span class="nm"><b>{s.name}</b><small>{summary(s.texts)}</small></span>
        <button type="button" class="btn sm" data-act="restore" aria-label={`Restaurer les textes « ${s.name} »`} onClick={() => restore(s)}>Restaurer</button>
        <button type="button" class="btn sm" data-act="export" aria-label={`Exporter « ${s.name} » en .txt`} onClick={() => exportTxt(s.name, s.texts)}>.txt</button>
        <button type="button" class="btn sm" data-act="delete" aria-label={`Supprimer « ${s.name} »`} onClick={() => remove(s)}>Supprimer</button></li>)}
    </ul>
    {!sets.length && <p class="hint" id="textset-empty">Aucun jeu enregistré ({SETS_MAX} au plus).</p>}
    <div class="row">
      <button type="button" class="btn" id="textset-export" onClick={() => exportTxt([doc.texts.title, doc.texts.names].filter(t => t.trim()).join(' ') || 'affiche', currentTexts())}>Exporter les textes en .txt</button>
      <button type="button" class="btn" id="textset-import" onClick={() => file.current?.click()}>Importer un fichier .txt</button>
      <input type="file" id="textset-file" accept=".txt,text/plain" hidden ref={file} onChange={e => { const i = e.currentTarget as HTMLInputElement; void importTxt(i.files?.[0]); i.value = ''; }} />
    </div>
  </Fold>;
}

export function mountTextSets(): void {
  const el = document.getElementById('textsets-root'); if (el) render(<TextSets />, el);
}
