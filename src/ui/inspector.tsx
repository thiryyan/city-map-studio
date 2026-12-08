/* City Map Studio — Inspecteur contextuel (Horizon 2, lot 2, #126).
 * En mode Modifier, un toucher court sur l'aperçu cherche, dans le journal d'emprises (src/render/layout-journal.ts), l'élément
 * le plus haut sous le doigt, ouvre l'étape qui le règle, déplie sa section et lui donne le focus ; un contour bref signale
 * l'élément touché. Un toucher n'est un toucher d'inspection que sans mouvement (seuil de 8 px, durée < 300 ms) : les gestes de
 * cadrage (glisser, pincer), le déplacement des textes (sélection contextuelle, #182) et la pose du repère gardent la priorité.
 * Pour les lecteurs d'écran et le clavier, chaque élément du journal est aussi un bouton posé sur l'aperçu, avec son libellé
 * (« Titre : Blois, toucher pour modifier »). */
import {render} from 'preact';
import {journalEntries} from '../core/journal.js';
import {grabText} from './illustration-hits.js';
import {labelOf, pickEntry} from '../render/layout-journal.js';
import type {JournalEntry} from '../core/ui-state.js';
import {doc, ui} from '../core/doc/state.js';
import {revision} from '../core/doc/store.js';
import {setFraming, setSheet, isSheet} from './sheet.js';
import {showTab} from './panel.js';
import {panelScroll} from '../view/preview.js';
import {openMoreAround} from './more-sections.js';
import {initTextSelect, isText, openWriter, selectedText, selectText} from './text-select.js';
import type {StepId} from './state.js';
import {openMenu} from './context-menu.js';
import {editActive} from './personal-select.js';
import {JOURNAL_TARGETS} from '../content/settings-index.js';

/** Où se règle chaque section du journal : étape, champ qui prend le focus (sélecteur). Index produit depuis le registre des réglages
 *  (src/content/settings.ts → settings-index.ts, `npm run registre`, #166) */
export const TARGETS: Record<string, {step: StepId; focus: string}> = JOURNAL_TARGETS;

/** Ouvre l'étape et la section qui règlent l'élément, et lui donne le focus */
export function inspect(e: JournalEntry): boolean {
  const t = TARGETS[e.section]; if (!t) return false;
  if (ui.framing) setFraming(false);   // quitter la Modification libère le panneau
  showTab(t.step);
  const pane = document.getElementById('tab-' + t.step)!;
  if (e.section === 'story.sound' || e.section === 'story.wave') { const d = pane.querySelector<HTMLDetailsElement>('#sound'); if (d) d.open = true; pane.querySelector<HTMLDetailsElement>(e.section === 'story.wave' ? '#sound-wave' : '#sound-qr')?.setAttribute('open', ''); }   // « Son et souvenir » (#141) : se déplie
  const el = pane.querySelector<HTMLElement>(t.focus);
  if (el) { openMoreAround(el); if (isSheet() && ui.sheet === 'peek') setSheet('half'); setTimeout(() => { panelScroll.to(el, 'center', true); el.focus({preventScroll: true}); }, 60); }
  flash(e);
  return true;
}

/** Mène au choix du gabarit (étape L'allure) : pour un texte qui suit la mise en page, la changer le rend éventuellement déplaçable */
export function goToLayouts(): void {
  if (ui.framing) setFraming(false);
  showTab('look');
  const el = document.querySelector<HTMLElement>('#layouts [aria-pressed=true], #layouts button, #layouts [data-v]'); if (!el) return;
  openMoreAround(el); if (isSheet() && ui.sheet === 'peek') setSheet('half'); setTimeout(() => { panelScroll.to(el, 'center', true); el.focus({preventScroll: true}); }, 60);
}

/** Contour bref de l'élément touché, posé sur l'aperçu */
function flash(e: JournalEntry) {
  const poster = document.getElementById('poster')!, cv = document.getElementById('cv-over') as HTMLCanvasElement;
  const sx = poster.clientWidth / cv.width, sy = poster.clientHeight / cv.height, b = e.bbox;
  const d = document.createElement('div'); d.className = 'inspect-flash'; d.setAttribute('aria-hidden', 'true');
  Object.assign(d.style, {left: b.x1 * sx + 'px', top: b.y1 * sy + 'px', width: (b.x2 - b.x1) * sx + 'px', height: (b.y2 - b.y1) * sy + 'px'});
  poster.append(d); setTimeout(() => d.remove(), 900);
}

const SLOP = 8, MAX_MS = 300;
/** Le toucher qui vient d'inspecter ne doit pas ensuite « cliquer » sur ce qui apparaît sous le doigt (le verrou de Lecture rouvrirait la Modification) */
let quietUntil = 0;
/** Élément sous un point de l'écran (coordonnées client), ou null */
export function entryAt(clientX: number, clientY: number): JournalEntry | null {
  const poster = document.getElementById('poster')!, cv = document.getElementById('cv-over') as HTMLCanvasElement, r = poster.getBoundingClientRect();
  if (!r.width || !r.height) return null;
  return pickEntry(journalEntries.value, (clientX - r.left) * cv.width / r.width, (clientY - r.top) * cv.height / r.height);
}

/** Boutons posés sur l'aperçu, hors du toucher (pointer-events: none) : ordre de lecture = ordre du journal, libellés lisibles */
function InspectLayer() {
  revision.value;   // les libellés suivent les textes
  const cv = document.getElementById('cv-over') as HTMLCanvasElement, W = cv.width || 1, H = cv.height || 1;
  const text = (e: JournalEntry) => (['title', 'subtitle', 'dedication', 'names', 'date'] as const).includes(e.kind as never) ? (doc.texts as Record<string, string>)[e.kind] : '';
  return <ul aria-label="Éléments de l’affiche">
    {journalEntries.value.filter(e => TARGETS[e.section]).map((e, i) => <li key={e.key + i}>
      <button type="button" class="inspect-hit" tabIndex={0} aria-label={labelOf(e, text(e))}
        style={{left: e.bbox.x1 / W * 100 + '%', top: e.bbox.y1 / H * 100 + '%', width: (e.bbox.x2 - e.bbox.x1) / W * 100 + '%', height: (e.bbox.y2 - e.bbox.y1) / H * 100 + '%'}}
        onClick={() => openMenu(e, inspect)} />
    </li>)}
  </ul>;
}

export function initInspector(): void {
  render(<InspectLayer />, document.getElementById('inspect-layer')!);
  document.addEventListener('click', ev => { if (performance.now() < quietUntil && !(ev.target as Element).closest?.('#text-minibar, #writer, #ctx-menu, #toast')) { ev.preventDefault(); ev.stopImmediatePropagation(); } }, true);   // mini-barre et barre d'écriture (#166) : à côté du doigt, pas dessous
  const poster = document.getElementById('poster')!;
  let down: {id: number; x: number; y: number; t: number; moved: boolean; multi: boolean} | null = null, touches = 0;
  poster.addEventListener('pointerdown', ev => {
    if (ev.pointerType !== 'mouse') touches++;
    if (editActive.value) return;   // retouche des « Mes ajouts » : la zone de prise reçoit les gestes, pas l'inspection de l'affiche
    if ((ev.target as Element).closest?.('#text-minibar, #ctx-menu')) return;   // « Écrire · Régler » (#166) : boutons, pas un toucher d'inspection
    if (down) { down.multi = true; return; }
    down = {id: ev.pointerId, x: ev.clientX, y: ev.clientY, t: performance.now(), moved: false, multi: touches > 1};
    // Sélection contextuelle (#182) : un geste qui part d'un texte le choisit et le déplace d'un seul mouvement (la carte ne bouge pas)
    if (ui.framing && !ui.placing && !ui.clean && (ui.intent === 'map' || ui.intent === 'illus' || ui.intent === 'mark') && !down.multi) {
      if (grabText(ev)) { ev.stopPropagation(); void import('./edit-intent.js').then(m => m.editIntent.pick('title', ev.clientX, ev.clientY)); }
    }
  }, true);
  poster.addEventListener('pointermove', ev => {
    if (down && ev.pointerId === down.id && Math.hypot(ev.clientX - down.x, ev.clientY - down.y) > SLOP) down.moved = true;
  }, true);
  const end = async (ev: PointerEvent, cancelled: boolean) => {
    if (ev.pointerType !== 'mouse') touches = Math.max(0, touches - 1);
    if (!down || ev.pointerId !== down.id) return;
    const d = down; down = null;
    if (cancelled || d.moved || d.multi || performance.now() - d.t >= MAX_MS) return;
    if (!ui.framing || ui.placing || ui.clean || ui.intent === 'draw') return;   // inspecter : Modifier seulement, hors pose du repère et hors tracé (#167 : un toucher y ajoute un point)
    const e = entryAt(ev.clientX, ev.clientY);
    const el = e as JournalEntry | null, k = el?.kind;
    // « Mes ajouts » (zones, mots, flèches) : un toucher sur l'un d'eux (hors textes et autres éléments) ouvre sa retouche sur la carte
    if ((!e || k === 'map' || k === 'marker') && (await import('./personal-edit.js')).pickAt(ev)) return;
    void import('./edit-intent.js').then(m => m.editIntent.pick(k ?? '', ev.clientX, ev.clientY));   // sélection contextuelle (#182) : l'élément touché reçoit les gestes
    if (isText(e)) {   // texte (#166) : premier toucher = choix (contour, « Écrire · Régler ») ; second toucher sur le texte choisi = écriture
      if (selectedText() === e.kind) openWriter(e.kind, ev.pointerType === 'mouse'); else selectText(e.kind);
      quietUntil = performance.now() + 500; return;
    }
    selectText(null);
    if (el && TARGETS[el.section]) { openMenu(el, inspect); quietUntil = performance.now() + 500; }   // menu contextuel (#167) : « Régler », « Déplacer »…
  };
  // Ordinateur : double-clic sur un texte = écriture, barre ancrée sous la boîte du texte
  let lastPointer = '';
  poster.addEventListener('pointerdown', ev => { lastPointer = ev.pointerType; }, true);
  poster.addEventListener('dblclick', ev => {
    if (lastPointer !== 'mouse' || !ui.framing || ui.placing || ui.clean) return;   // deux touchers rapprochés font aussi un dblclick : souris seulement
    const e = entryAt(ev.clientX, ev.clientY); if (isText(e)) { ev.preventDefault(); openWriter(e.kind, true); }
  });
  initTextSelect(inspect);
  poster.addEventListener('pointerup', ev => end(ev, false), true);
  poster.addEventListener('pointercancel', ev => end(ev, true), true);
}
