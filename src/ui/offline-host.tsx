/* City Map Studio — « Cartes hors ligne » (#203) : section des Préférences. Seul ce petit hôte est dans le script de démarrage ; le panneau
 * (src/ui/offline-panel.tsx) et ses fonctions (src/features/offline-maps.ts, src/map/offline-*.ts, src/core/offline/*) forment un morceau chargé à la première
 * ouverture de la section. Hors ligne, il est précaché avec l'application (sw.js) ; en cas d'échec, une nouvelle ouverture réessaie. */
import {useEffect} from 'preact/hooks';
import {signal} from '@preact/signals';
import type {ComponentChildren} from 'preact';
import {Fold} from './components/section.js';

const panel = signal<(() => ComponentChildren) | null>(null), failed = signal(false), opened = signal(false);
let loading = false;
function load() {
  if (loading || panel.peek()) return;
  loading = true; failed.value = false;
  import('./offline-panel.js').then(m => { panel.value = m.OfflinePanel; }).catch((e: unknown) => { loading = false; failed.value = true; console.warn('Cartes hors ligne indisponibles :', e); });
}
function Body() {
  const Panel = panel.value;
  useEffect(load, []);
  return Panel ? <Panel /> : failed.value
    ? <p class="hint err" role="status">Section indisponible (réseau coupé ?). <button type="button" class="lnk" onClick={load}>Réessayer</button></p>
    : <p class="hint" role="status">Chargement…</p>;
}
/** Section repliée des Préférences ; le morceau n'est chargé qu'à son ouverture */
export function OfflineMaps() {
  return <Fold id="fold-prefs-offline" title="Cartes hors ligne" onToggle={o => { if (o) opened.value = true; }}>
    {opened.value && <Body />}
  </Fold>;
}
