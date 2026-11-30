/* City Map Studio — Variantes (#127) : section en tête de l'étape L'allure et grille plein écran du parcours Express.
 * Grille 3 × 3 de vignettes au format de l'affiche ; un toucher adopte la variante (une étape d'historique, annulable) ; « Autres variantes »
 * fait un nouveau tirage. Les vignettes arrivent une à une (src/features/variants-grid.ts) ; le calcul est annulé dès que le document
 * change, et gardé en cache par révision du document et numéro de tirage. Navigation au clavier : flèches, Début, Fin. */
import {render} from 'preact';
import {useEffect, useRef} from 'preact/hooks';
import {signal} from '@preact/signals';
import {doc, ui} from '../core/doc/state.js';
import {revision} from '../core/doc/store.js';
import {consent, needConsent} from '../services/consent.js';
import {adoptVariant} from '../features/adopt-variant.js';
import {generateVariants, VARIANT_COUNT, type Variant} from '../features/variants.js';
import {startGrid, thumbSize, warmVariants, type GridRun, type GridStats} from '../features/variants-grid.js';
import {holdWorker} from '../view/export-worker.js';
import {step} from './state.js';
import {Fold} from './components/section.js';

/** Tirage courant (0, 1, 2…) ; un nouveau tirage donne d'autres variantes du même document */
const seed = signal(0);
const variants = signal<Variant[]>([]);
const bitmaps = signal<(ImageBitmap | null)[]>(Array(VARIANT_COUNT).fill(null));
const state = signal<'idle' | 'loading' | 'done' | 'blocked'>('idle');
/** Section dépliée ? (repliée, la grille ne se calcule pas : ni carte GPU ni Worker) */
const unfolded = signal(true);
/** Dernière mesure (page de mesures, parcours de test) */
export const lastGrid: {stats: GridStats | null} = {stats: null};

/** Cache par révision du document et tirage : les deux dernières grilles (les bitmaps évincés sont libérés) */
const cache = new Map<string, {variants: Variant[]; bitmaps: (ImageBitmap | null)[]}>();
function remember(key: string, v: Variant[], b: (ImageBitmap | null)[]) {
  cache.set(key, {variants: v, bitmaps: b});
  while (cache.size > 2) {
    const [old] = cache.keys(), e = cache.get(old)!; cache.delete(old);
    if (e.bitmaps !== bitmaps.value) for (const bm of e.bitmaps) bm?.close();
  }
}

let run: GridRun | null = null, runKey = '';
/** Annule le calcul en cours (document modifié, étape quittée) */
export function cancelGrid() { run?.cancel(); run = null; runKey = ''; if (state.value === 'loading') state.value = 'idle'; }

/** Lance (ou reprend du cache) la grille du document courant */
export function loadGrid(): void {
  const key = `${revision.value}:${seed.value}`;
  if (runKey === key) return;
  cancelGrid();
  if (ui.engine === 'maplibre' && doc.kind !== 'illustration' && !consent) { variants.value = generateVariants(doc, seed.value); bitmaps.value = Array(VARIANT_COUNT).fill(null); state.value = 'blocked'; return; }
  const hit = cache.get(key);
  if (hit) { variants.value = hit.variants; bitmaps.value = hit.bitmaps; state.value = 'done'; return; }
  const base = JSON.parse(JSON.stringify(doc)), vs = generateVariants(base, seed.value), got: (ImageBitmap | null)[] = Array(vs.length).fill(null);
  variants.value = vs; bitmaps.value = got; state.value = 'loading'; runKey = key;
  const mine = startGrid(base, vs, (i, bm) => { got[i] = bm; bitmaps.value = [...got]; });
  run = mine;
  mine.done.then(stats => {
    if (run !== mine) { for (const bm of got) bm?.close(); return; }
    lastGrid.stats = stats; if (!stats.cancelled) { remember(key, vs, got); state.value = 'done'; }
  }).catch(() => { if (run === mine) state.value = 'idle'; });
}

/** Vignette : le bitmap est copié dans le canevas à son arrivée */
export function Thumb({bm, w, h}: {bm: ImageBitmap | null; w: number; h: number}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current; if (!c || !bm) return;
    try { c.width = bm.width; c.height = bm.height; c.getContext('2d')!.drawImage(bm, 0, 0); } catch { /* bitmap libéré : la grille se renouvelle */ }
  }, [bm]);
  return <canvas ref={ref} width={w} height={h} aria-hidden="true" />;
}

/** Grille 3 × 3 : un bouton par vignette, navigation aux flèches */
export function VariantGrid({onAdopt, big}: {onAdopt?: (v: Variant) => void; big?: boolean}) {
  const vs = variants.value, bms = bitmaps.value, [w, h] = thumbSize(doc, 100), ref = useRef<HTMLDivElement>(null);
  const move = (e: KeyboardEvent, i: number) => {
    const j = ({ArrowRight: i + 1, ArrowLeft: i - 1, ArrowDown: i + 3, ArrowUp: i - 3, Home: 0, End: VARIANT_COUNT - 1} as Record<string, number>)[e.key];
    if (j == null || j < 0 || j >= VARIANT_COUNT) return;
    e.preventDefault(); ref.current?.querySelectorAll<HTMLElement>('button')[j]?.focus();
  };
  return <div class={'vgrid' + (big ? ' big' : '') + (doc.output.orientation === 'landscape' ? ' land' : '')} id="variants-grid" role="group" aria-label="Variantes de l'affiche" ref={ref}
    aria-busy={state.value === 'loading'}>
    {Array.from({length: VARIANT_COUNT}, (_, i) => {
      const v = vs[i], bm = bms[i];
      return <button type="button" key={v?.id ?? i} class={'vthumb' + (bm ? ' ready' : '')} data-variant={i} disabled={!v || !bm} aria-label={v ? v.label : `Variante ${i + 1} : en préparation`}
        onKeyDown={e => move(e, i)} onClick={() => { if (v && bm) (onAdopt ?? adoptVariant)(v); }}>
        <Thumb bm={bm} w={w} h={h} />
      </button>;
    })}
  </div>;
}

/** Message d'état sous la grille */
function GridNote() {
  const s = state.value;
  if (s === 'blocked') return <p class="hint">Les variantes avec carte s'affichent après l'accord aux services de carte. <button type="button" class="lnk" onClick={() => needConsent(() => loadGrid())}>Donner l'accord</button></p>;
  if (s === 'loading') return <p class="hint" role="status">Préparation des variantes…</p>;
  return null;
}

/** Section « Variantes » en tête de l'étape L'allure */
function VariantsSection() {
  const active = step.value === 'look' && unfolded.value, rev = revision.value, sd = seed.value;
  useEffect(() => {
    if (!active) { cancelGrid(); holdWorker(false); return; }
    holdWorker(true);
    return () => holdWorker(false);
  }, [active]);
  useEffect(() => {
    if (!active) return;
    // Première ouverture ou nouveau tirage : tout de suite ; réglage en cours : après 700 ms de calme
    const t = setTimeout(() => loadGrid(), run || cache.size ? 700 : 0);
    if (!run) warmVariants(doc, variants.value);
    return () => clearTimeout(t);
  }, [active, rev, sd]);
  return <Fold id="fold-variants" headId="variants-title" title="Variantes" defaultOpen onToggle={o => { unfolded.value = o; }}>
    <div class="vhead"><p class="hint">Neuf affiches tirées de la vôtre : un toucher pour adopter celle qui vous plaît, « Annuler » pour revenir.</p>
      <button type="button" class="btn sm" id="variants-more" onClick={() => { seed.value++; }}>Autres variantes</button></div>
    <VariantGrid />
    <GridNote />
  </Fold>;
}

/** Monte la section dans l'emplacement réservé de l'étape L'allure */
export function mountVariants(): void {
  const slot = document.getElementById('variants-slot')!; slot.hidden = false;
  render(<VariantsSection />, slot);
}

/** Façade de test et de mesure */
export const variantsState = {seed, variants, bitmaps, state, loadGrid, cancelGrid, cacheSize: () => cache.size};
