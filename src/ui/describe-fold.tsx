/* City Map Studio — « Décrire en mots » (#142, lot 3 de l'Horizon 3) : section repliée de l'étape L'allure, sous les Variantes.
 * Seul ce petit hôte est dans le script de démarrage : le panneau (src/ui/step-describe.tsx) et ses règles (src/features/describe-*.ts)
 * forment un morceau séparé, chargé à la première ouverture de la section (Q2 : budgets de poids tenus). Hors ligne, le morceau est
 * précaché avec l'application (sw.js) ; en cas d'échec, une nouvelle ouverture réessaie. */
import {render, type ComponentChildren} from 'preact';
import {signal} from '@preact/signals';
import {Fold} from './components/section.js';

/** Section dépliée ? (le panneau ne calcule ses vignettes que dépliée) */
export const describeOpen = signal(false);
const panel = signal<(() => ComponentChildren) | null>(null), failed = signal(false);
let loading = false;
function load() {
  if (loading || panel.peek()) return;
  loading = true; failed.value = false;
  import('./step-describe.js').then(m => { panel.value = m.DescribePanel; }).catch((e: unknown) => {
    loading = false; failed.value = true; console.warn('Section « Décrire en mots » indisponible :', e);
  });
}
function DescribeFold() {
  const Panel = panel.value;
  return <Fold id="fold-describe" headId="describe-title" title="Décrire en mots" onToggle={o => { describeOpen.value = o; if (o) load(); }}>
    {Panel ? <Panel /> : failed.value
      ? <p class="hint err" role="status">Section indisponible (réseau coupé ?). <button type="button" class="lnk" onClick={load}>Réessayer</button></p>
      : <p class="hint" role="status">Chargement…</p>}
  </Fold>;
}

/** Monte la section dans l'emplacement réservé de l'étape L'allure */
export function mountDescribe(): void {
  const slot = document.getElementById('describe-slot')!; slot.hidden = false;
  render(<DescribeFold />, slot);
}
