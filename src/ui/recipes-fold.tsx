/* City Map Studio — « Mes recettes » (#167) : section repliée de l'étape L'allure, sous « Décrire en mots ». Seul ce petit hôte est dans le script de
 * démarrage : le panneau (src/ui/recipes-panel.tsx) et la logique (src/features/recipes.ts, src/storage/recipes.ts) forment un morceau séparé, chargé à
 * la première ouverture (D4). Hors ligne, le morceau est précaché avec l'application ; en cas d'échec, une nouvelle ouverture réessaie. */
import {render, type ComponentChildren} from 'preact';
import {signal} from '@preact/signals';
import {Fold} from './components/section.js';

const panel = signal<(() => ComponentChildren) | null>(null), failed = signal(false);
let loading = false;
function load() {
  if (loading || panel.peek()) return;
  loading = true; failed.value = false;
  import('./recipes-panel.js').then(m => { panel.value = m.RecipesPanel; }).catch((e: unknown) => {
    loading = false; failed.value = true; console.warn('Section « Mes recettes » indisponible :', e);
  });
}
function RecipesFold() {
  const Panel = panel.value;
  return <Fold id="fold-recipes" headId="recipes-title" title="Mes recettes" onToggle={o => { if (o) load(); }}>
    {Panel ? <Panel /> : failed.value
      ? <p class="hint err" role="status">Section indisponible (réseau coupé ?). <button type="button" class="lnk" onClick={load}>Réessayer</button></p>
      : <p class="hint" role="status">Chargement…</p>}
  </Fold>;
}
/** Monte la section dans l'emplacement réservé de l'étape L'allure */
export function mountRecipes(): void {
  const slot = document.getElementById('recipes-slot')!; slot.hidden = false;
  render(<RecipesFold />, slot);
}
