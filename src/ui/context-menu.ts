/* City Map Studio — Menu contextuel d'un élément de l'affiche (#167). En Modifier, un toucher sur un élément (code QR, onde, repère, frise, carte, image…)
 * ouvre ce menu, comme la mini-barre d'un texte : « Régler » mène au champ du panneau, « Déplacer » active le choix de « Que déplacer ? » qui correspond,
 * et la frise propose en plus sa largeur et son style. Les boutons sont créés ici (le balisage de la page tient son budget) ; le menu se ferme au
 * toucher ailleurs, à Échap, à la sortie de Modifier et après une action qui quitte l'affiche. */
import {$, toast} from '../core/dom.js';
import {on} from '../core/events.js';
import {doc} from '../core/doc/state.js';
import {needsFrieze} from '../content/layouts/index.js';
import {FRIEZE_STYLES, FRIEZE_STYLE_LABELS} from '../content/enums.js';
import type {JournalEntry} from '../core/ui-state.js';
import {labelOf} from '../render/layout-journal.js';
import {boxOf} from './text-select.js';
import {setField} from './field.js';

/** Choix de « Que déplacer ? » qui déplace chaque sorte d'élément */
const MOVE: Record<string, {intent: string; label: string}> = {
  qr: {intent: 'qr', label: 'Déplacer'}, wave: {intent: 'wave', label: 'Déplacer'}, marker: {intent: 'mark', label: 'Placer le repère'},
  illustration: {intent: 'illus', label: 'Déplacer'}, map: {intent: 'map', label: 'Cadrer'}, legend: {intent: 'frieze', label: 'Déplacer'},
};
let menu: HTMLElement | null = null, current: JournalEntry | null = null;

export const menuOpen = (): boolean => !!menu && !menu.hidden;
export function closeMenu(): void { if (menu) menu.hidden = true; current = null; }

const btn = (label: string, title: string, fn: () => void, id?: string): HTMLButtonElement => {
  const b = document.createElement('button'); b.type = 'button'; b.className = 'btn sm'; b.textContent = label; b.title = title; b.setAttribute('aria-label', title); if (id) b.id = id; b.addEventListener('click', fn); return b;
};
const frieze = (e: JournalEntry) => e.kind === 'legend' && needsFrieze(doc.style.layout);

/** Ouvre le menu de l'élément `e` ; `inspect` : mène au champ du panneau (src/ui/inspector.tsx) */
export function openMenu(e: JournalEntry, inspect: (e: JournalEntry) => boolean): void {
  const poster = $('poster');
  if (!menu) {
    menu = document.createElement('div'); menu.id = 'ctx-menu'; menu.className = 'textbar'; menu.setAttribute('role', 'group'); poster.append(menu);
    Object.assign(menu.style, {flexWrap: 'wrap', borderRadius: '18px', justifyContent: 'center'});
    document.addEventListener('pointerdown', ev => { if (menuOpen() && !menu!.contains(ev.target as Node)) closeMenu(); }, true);
    addEventListener('keydown', ev => { if (ev.key === 'Escape' && menuOpen()) closeMenu(); });
    on('framing:changed', () => closeMenu());
  }
  current = e; const name = labelOf(e, '').replace(/,.*$/, '');
  menu.setAttribute('aria-label', name); menu.replaceChildren();
  menu.append(btn('Régler', `Régler : ${name}`, () => { closeMenu(); inspect(e); }, 'ctx-tune'));
  const mv = MOVE[e.kind];
  if (mv && (e.kind !== 'legend' || frieze(e))) menu.append(btn(mv.label, `${mv.label} : ${name}`, () => { closeMenu(); void import('./edit-intent.js').then(m => m.editIntent.set(mv.intent)); }, 'ctx-move'));
  if (frieze(e)) {
    const pct = () => Math.round((doc.style.friezeScale ?? 1) * 100) + ' %', w = (d: number) => setField('style.friezeScale', Math.max(0.3, Math.min(1, Math.round((doc.style.friezeScale + d) * 20) / 20)));
    const lbl = document.createElement('span'); lbl.id = 'ctx-width'; lbl.setAttribute('aria-live', 'polite'); lbl.style.cssText = 'align-self:center;min-width:3.2em;text-align:center;font-size:13px'; lbl.textContent = pct();
    menu.append(btn('Largeur −', 'Frise plus étroite', () => { w(-0.1); lbl.textContent = pct(); }, 'ctx-narrower'), lbl, btn('Largeur +', 'Frise plus large', () => { w(0.1); lbl.textContent = pct(); }, 'ctx-wider'));
    menu.append(btn('Style', 'Style de la frise', () => {
      const i = FRIEZE_STYLES.indexOf(doc.style.friezeStyle); const next = FRIEZE_STYLES[(i + 1) % FRIEZE_STYLES.length];
      setField('style.friezeStyle', next); toast('Frise : ' + FRIEZE_STYLE_LABELS[next]);
    }, 'ctx-style'));
  }
  menu.hidden = false;
  const b = boxOf(e), pad = 4, bh = menu.offsetHeight || 48, bw = menu.offsetWidth, P = {w: poster.clientWidth, h: poster.clientHeight};
  const below = b.y + b.h + pad + 8 + bh <= P.h;
  Object.assign(menu.style, {left: Math.max(4, Math.min(P.w - bw - 4, b.x + b.w / 2 - bw / 2)) + 'px', top: Math.max(4, Math.min(P.h - bh - 4, below ? b.y + b.h + pad + 8 : b.y - pad - 8 - bh)) + 'px'});
  (menu.firstElementChild as HTMLElement).focus({preventScroll: true});
}
export const currentEntry = (): JournalEntry | null => current;
