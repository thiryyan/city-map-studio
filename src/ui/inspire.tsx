/* City Map Studio — Section « Inspirez-moi » (#182, chantier A) : un seul point d'entrée, en tête de l'étape L'allure, pour « donnez-moi un joli
 * résultat » : trois onglets (Variantes, Mes recettes, Décrire en mots) au lieu de trois sections. Les ambiances restent dans « Réglages de l'allure ».
 * Onglets ARIA (flèches, Début, Fin) ; seul l'onglet choisi est monté (aucun calcul ni chargement pour les autres) ; l'onglet est mémorisé par appareil. */
import {render} from 'preact';
import {useRef} from 'preact/hooks';
import {Fold} from './components/section.js';
import {chooseInspireTab, INSPIRE_TABS, inspireOpen, inspireTab, type InspireTab} from './inspire-state.js';
import {VariantsBody} from './step-variants.js';
import {RecipesBody} from './recipes-fold.js';
import {DescribeBody} from './describe-fold.js';

const BODY: Record<InspireTab, () => preact.JSX.Element> = {variants: VariantsBody as () => preact.JSX.Element, recipes: RecipesBody as () => preact.JSX.Element, describe: DescribeBody as () => preact.JSX.Element};

function Inspire() {
  const cur = inspireTab.value, bar = useRef<HTMLDivElement>(null), Body = BODY[cur];
  const onKey = (e: KeyboardEvent) => {
    const i = INSPIRE_TABS.findIndex(t => t[0] === cur);
    const j = ({ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: INSPIRE_TABS.length - 1} as Record<string, number>)[e.key]; if (j == null) return;
    e.preventDefault(); const n = INSPIRE_TABS[(j + INSPIRE_TABS.length) % INSPIRE_TABS.length][0];
    chooseInspireTab(n); setTimeout(() => bar.current?.querySelector<HTMLElement>(`#insp-tb-${n}`)?.focus());
  };
  return <Fold id="fold-inspire" headId="inspire-title" title="Inspirez-moi" current="variantes, recettes, description" defaultOpen onToggle={o => { inspireOpen.value = o; }}>
    <div class="seg" id="inspire-tabs" role="tablist" aria-label="Façons de s'inspirer" ref={bar} onKeyDown={onKey}>
      {INSPIRE_TABS.map(([k, n]) => <button type="button" key={k} role="tab" id={`insp-tb-${k}`} aria-selected={k === cur} aria-controls="inspire-panel" tabIndex={k === cur ? 0 : -1}
        class={k === cur ? 'on' : ''} onClick={() => chooseInspireTab(k)}>{n}</button>)}
    </div>
    <div id="inspire-panel" role="tabpanel" aria-labelledby={`insp-tb-${cur}`}><Body /></div>
  </Fold>;
}

/** Monte la section dans l'emplacement réservé de l'étape L'allure */
export function mountInspire(): void {
  const slot = document.getElementById('inspire-slot')!; slot.hidden = false;
  render(<Inspire />, slot);
}
