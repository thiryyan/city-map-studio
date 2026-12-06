/* City Map Studio — Étape L'objet (#126) : relecture des réglages modifiés, export et son résultat, zone de sécurité et lien partagé.
 * Tout se déduit du document et des signals de src/core/ui-signals.ts (résultat de l'export, bouton bloqué, affiches enregistrées, lien). */
import {useEffect, useRef, useState} from 'preact/hooks';
import {doc} from '../core/doc/state.js';
import {parts, revision} from '../core/doc/store.js';
import {exportBlocked, exportResult, shareUrl} from '../core/ui-signals.js';
import {exportPoster} from '../features/export.js';
import {shareLink} from '../features/share.js';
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

/** Zone de sécurité et lien partagé (Plus de réglages) ; les fichiers d'affiche sont dans Mes affiches (src/ui/saves-panel.tsx) */
export function FilesAndShare() {
  const url = shareUrl.value;
  void doc;
  return <>
    <h3>Zone de sécurité</h3>
    <label class="tog">Afficher la zone de sécurité (5 mm du bord, imprimante de bureau)<input type="checkbox" id="safe-tog" /></label>
    <p class="hint" id="safe-warn" aria-live="polite"></p>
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
