/* City Map Studio — « Inspirez-moi » (#182, chantier A) : état de la section de l'étape L'allure qui réunit Variantes, Mes recettes et Décrire en mots.
 * Feuille sans dépendance : lue par les trois panneaux (calculs lancés seulement section dépliée et onglet choisi) et par le composant. */
import {signal} from '@preact/signals';

export type InspireTab = 'variants' | 'recipes' | 'describe';
export const INSPIRE_TABS: [InspireTab, string][] = [['variants', 'Variantes'], ['recipes', 'Mes recettes'], ['describe', 'Décrire en mots']];
const KEY = 'cms:inspire:tab';
const read = (): InspireTab => { try { const v = localStorage.getItem(KEY); return INSPIRE_TABS.some(t => t[0] === v) ? v as InspireTab : 'variants'; } catch { return 'variants'; } };
/** Onglet affiché (mémorisé par appareil) */
export const inspireTab = signal<InspireTab>(read());
/** Section dépliée ? */
export const inspireOpen = signal(true);
export function chooseInspireTab(t: InspireTab): void {
  inspireTab.value = t;
  try { if (t === 'variants') localStorage.removeItem(KEY); else localStorage.setItem(KEY, t); } catch { /* sans localStorage */ }
}
/** La section est dépliée et cet onglet est celui qui s'affiche */
export const inspireActive = (t: InspireTab): boolean => inspireOpen.value && inspireTab.value === t;
