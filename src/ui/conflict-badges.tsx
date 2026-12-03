/* City Map Studio — Badges d'incompatibilité (Horizon 5, lot 1, #166 ; décision D9).
 * Un badge « ⚠ 1 » sur l'en-tête d'une section « Plus de réglages » repliée qui contient un réglage activé mais sans effet (ou peu
 * visible), et le même badge sur l'onglet de l'étape quand elle n'est pas affichée. Jamais pour un réglage simplement disponible.
 * Source unique : conflicts(doc) (src/core/conflicts.ts), que lit aussi la note « Sans effet » de la section.
 * Toucher le badge ouvre la section et mène au réglage concerné (src/ui/settings-nav.ts). */
import {computed, signal} from '@preact/signals';
import {render} from 'preact';
import {SECTIONS, type StepId} from '../content/settings-sections.js';
import {badgeLabel, conflicts, type Conflict} from '../core/conflicts.js';
import {doc} from '../core/doc/state.js';
import {parts, revision} from '../core/doc/store.js';
import {goToSetting} from './settings-nav.js';
import {foldBadge, moreBadge} from './components/section.js';

/** Conflits du document courant */
export const currentConflicts = computed<Conflict[]>(() => { revision.value; return conflicts({kind: doc.kind, style: parts.style.value}); });
/** Sections « Plus de réglages » ouvertes, par étape */
const moreOpen = signal<Record<string, boolean>>({});

/** Conflits d'une étape ; `more` : seulement ceux des sections de « Plus de réglages » */
export const conflictsOf = (step: StepId, more?: boolean) =>
  currentConflicts.value.filter(c => SECTIONS[c.section]?.step === step && (!more || SECTIONS[c.section]?.more));

/** Libellé accessible : une phrase par section (« Effets, 1 réglage sans effet ») */
export function labelOf(list: Conflict[]): string {
  const by = new Map<string, Conflict[]>();
  for (const c of list) { const l = SECTIONS[c.section]?.label ?? c.section; by.set(l, [...(by.get(l) ?? []), c]); }
  return [...by].map(([l, cs]) => badgeLabel(l, cs)).join(' ; ');
}

/** Le badge : n'est pas un bouton (il vit dans un résumé ou un onglet, déjà actionnables) ; un toucher mène au premier réglage en cause */
export function Badge({list}: {list: Conflict[]}) {
  if (!list.length) return null;
  const go = (e: Event) => { e.preventDefault(); e.stopPropagation(); goToSetting({step: SECTIONS[list[0].section]?.step, field: list[0].field}); };
  return <span class={'cbadge' + (list.every(c => c.level === 'faint') ? ' faint' : '')} role="img" aria-label={labelOf(list)} title={labelOf(list)} onClick={go}>
    <span aria-hidden="true">⚠ {list.length}</span>
  </span>;
}

/** Badge d'une section « Plus de réglages » (rendu par MoreSettings, ou posé par mountConflictBadges dans le balisage de index.html) */
export const MoreBadge = ({step}: {step: string}) => moreOpen.value[step] ? null : <Badge list={conflictsOf(step as StepId, true)} />;
moreBadge.value = MoreBadge;   // emplacement du résumé de MoreSettings (src/ui/components/section.tsx)

/** Badge d'un groupe replié (« Éléments de la carte ») : les conflits des sections qui en font partie */
foldBadge.value = ({group, open}) => open ? null : <Badge list={currentConflicts.value.filter(c => SECTIONS[c.section]?.group === group)} />;

/** Pose un badge dans le résumé de chaque « Plus de réglages » (avant le compte des réglages modifiés) */
export function mountConflictBadges(): void {
  for (const d of document.querySelectorAll<HTMLDetailsElement>('details[data-more]')) {
    const step = d.dataset.more as StepId, sum = d.querySelector(':scope > summary');
    const sync = () => { if (moreOpen.peek()[step] !== d.open) moreOpen.value = {...moreOpen.peek(), [step]: d.open}; };
    d.addEventListener('toggle', sync); sync();
    if (!sum || d.dataset.managed || sum.querySelector('.cbadge-host')) continue;   // MoreSettings rend son badge lui-même
    const host = document.createElement('span'); host.className = 'cbadge-host';
    sum.insertBefore(host, sum.querySelector('.chg'));
    render(<MoreBadge step={step} />, host);
  }
}
