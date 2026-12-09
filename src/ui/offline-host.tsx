/* City Map Studio — « Cartes hors ligne » (#203) : section des Préférences. Seul ce petit hôte est dans le script de démarrage ; le panneau
 * (src/ui/offline-panel.tsx) et ses fonctions (src/features/offline-maps.ts, src/map/offline-*.ts, src/core/offline/*) forment un morceau chargé à la première
 * ouverture de la section. Hors ligne, il est précaché avec l'application (sw.js) ; en cas d'échec, une nouvelle ouverture réessaie. */
import {useEffect} from 'preact/hooks';
import {signal} from '@preact/signals';
import {Fold} from './components/section.js';
import {shownMode} from './mode.js';

type Chunk = typeof import('./offline-panel.js');
const chunk = signal<Chunk | null>(null), failed = signal(false), opened = signal(false);
let loading = false;
function load() {
  if (loading || chunk.peek()) return;
  loading = true; failed.value = false;
  import('./offline-panel.js').then(m => { chunk.value = m; }).catch((e: unknown) => { loading = false; failed.value = true; console.warn('Cartes hors ligne indisponibles :', e); });
}
function Body() {
  const m = chunk.value;
  useEffect(load, []);
  return m ? <m.OfflinePanel /> : failed.value
    ? <p class="hint err" role="status">Section indisponible (réseau coupé ?). <button type="button" class="lnk" onClick={load}>Réessayer</button></p>
    : <p class="hint" role="status">Chargement…</p>;
}
/** Section repliée des Préférences ; le morceau n'est chargé qu'à son ouverture */
export function OfflineMaps() {
  return <Fold id="fold-prefs-offline" title="Mes cartes gardées" onToggle={o => { if (o) opened.value = true; }}>
    {opened.value && <Body />}
  </Fold>;
}
/** Sous le choix du mode : les cartes gardées à utiliser (« carte gardée » ou « fichier ») ; rien en ligne, donc le morceau n'est pas chargé */
export function ModeDetails() {
  const offline = shownMode() !== 'online';
  useEffect(() => { if (offline) load(); }, [offline]);
  const m = chunk.value;
  if (!offline) return null;
  return m ? <m.ModeList /> : failed.value ? <p class="hint err" role="status">Liste indisponible. <button type="button" class="lnk" onClick={load}>Réessayer</button></p> : <p class="hint" role="status">Chargement…</p>;
}
