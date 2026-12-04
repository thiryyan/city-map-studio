/* City Map Studio — « Décrire en mots » (#142, lot 3 de l'Horizon 3) : onglet de la section « Inspirez-moi » de l'étape L'allure (#182).
 * Seul ce petit hôte est dans le script de démarrage : le panneau (src/ui/step-describe.tsx) et ses règles (src/features/describe-*.ts)
 * forment un morceau séparé, chargé à la première ouverture de l'onglet (Q2 : budgets de poids tenus). Hors ligne, le morceau est
 * précaché avec l'application (sw.js) ; en cas d'échec, une nouvelle ouverture réessaie. */
import {type ComponentChildren} from 'preact';
import {useEffect} from 'preact/hooks';
import {computed, signal} from '@preact/signals';
import {inspireActive} from './inspire-state.js';

/** Onglet affiché, section dépliée : le panneau ne calcule ses vignettes que dans ce cas */
export const describeOpen = computed(() => inspireActive('describe'));
const panel = signal<(() => ComponentChildren) | null>(null), failed = signal(false);
let loading = false;
function load() {
  if (loading || panel.peek()) return;
  loading = true; failed.value = false;
  import('./step-describe.js').then(m => { panel.value = m.DescribePanel; }).catch((e: unknown) => {
    loading = false; failed.value = true; console.warn('Onglet « Décrire en mots » indisponible :', e);
  });
}
export function DescribeBody() {
  const Panel = panel.value;
  useEffect(load, []);
  return Panel ? <Panel /> : failed.value
    ? <p class="hint err" role="status">Section indisponible (réseau coupé ?). <button type="button" class="lnk" onClick={load}>Réessayer</button></p>
    : <p class="hint" role="status">Chargement…</p>;
}
