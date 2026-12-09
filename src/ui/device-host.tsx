/* City Map Studio — « Données de l'appareil » (#206) : section des Préférences. Seul ce petit hôte est dans le script de démarrage ; le panneau
 * (src/ui/device-data.tsx) et le stockage (src/storage/device-data.ts) forment un morceau chargé à la première ouverture de la section. */
import {useEffect} from 'preact/hooks';
import {signal} from '@preact/signals';
import {Fold} from './components/section.js';

type Chunk = typeof import('./device-data.js');
const chunk = signal<Chunk | null>(null), failed = signal(false), opened = signal(false);
let loading = false;
function load() {
  if (loading || chunk.peek()) return;
  loading = true; failed.value = false;
  import('./device-data.js').then(m => { chunk.value = m; }).catch((e: unknown) => { loading = false; failed.value = true; console.warn('Données de l\'appareil indisponibles :', e); });
}
function Body() {
  const m = chunk.value;
  useEffect(load, []);
  return m ? <m.DeviceData /> : failed.value
    ? <p class="hint err" role="status">Section indisponible (réseau coupé ?). <button type="button" class="lnk" onClick={load}>Réessayer</button></p>
    : <p class="hint" role="status">Chargement…</p>;
}
export function DeviceDataFold() {
  return <Fold id="fold-prefs-data" title="Sauvegarde et effacement" onToggle={o => { if (o) opened.value = true; }}>
    {opened.value && <Body />}
  </Fold>;
}
