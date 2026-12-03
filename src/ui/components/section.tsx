/* City Map Studio — Section et « Plus de réglages » (lot 2 H2, #126).
 * Section : un titre et son contenu essentiel. MoreSettings : le reste de l'étape, replié par défaut ; l'état est mémorisé
 * par appareil (cms:more:<étape>) et la section s'ouvre d'office (sans mémoriser) quand `forceOpen` est vrai, par exemple
 * lorsqu'un réglage qu'elle contient s'écarte des valeurs par défaut : aucun effet appliqué n'est caché. */
import {h, type ComponentChildren} from 'preact';
import {useEffect, useRef, useState} from 'preact/hooks';
import {readMore, writeMore} from '../more-memory.js';
import {moreCounts} from '../state.js';
import {signal} from '@preact/signals';
import type {FunctionComponent} from 'preact';

/** Badge d'incompatibilité du résumé (#166), posé par src/ui/conflict-badges.tsx à son chargement : le composant commun reste une feuille
 *  sans dépendance vers le panneau (il est testé seul, tests/browser/components.test.ts) */
export const moreBadge = signal<FunctionComponent<{step: string}> | null>(null);

/** Badge d'incompatibilité de l'en-tête d'un groupe replié (Fold), posé par src/ui/conflict-badges.tsx : il lit les conflits dont la section a ce groupe */
export const foldBadge = signal<FunctionComponent<{group: string; open: boolean}> | null>(null);

export function Section({id, title, hint, children}: {id?: string; title: string; hint?: string; children?: ComponentChildren}) {
  return <section class="block" aria-labelledby={id ? `${id}-title` : undefined}>
    <h3 id={id ? `${id}-title` : undefined}>{title}</h3>
    {hint && <p class="hint">{hint}</p>}
    {children}
  </section>;
}

export function MoreSettings({step, summary = 'Plus de réglages', detail, count, forceOpen, children}:
  {step: string; summary?: string; detail?: string; count?: number; forceOpen?: boolean; children?: ComponentChildren}) {
  const ref = useRef<HTMLDetailsElement>(null);
  const auto = useRef(false);
  useEffect(() => {
    const d = ref.current; if (!d) return;
    if (readMore(step)) d.open = true;
  }, [step]);
  useEffect(() => {
    const d = ref.current; if (d && forceOpen && !d.open) { auto.current = true; d.open = true; }
  }, [forceOpen]);
  const n = count ?? moreCounts.value[`more-${step}`] ?? 0;
  return <details class="adv" id={`more-${step}`} data-more={step} data-managed="component" ref={ref}
    onToggle={e => { if (auto.current) { auto.current = false; return; } writeMore(step, (e.currentTarget as HTMLDetailsElement).open); }}>
    <summary><span>{summary}</span>{detail && <small>{detail}</small>}{moreBadge.value && h(moreBadge.value, {step})}
      {!!n && <b class="chg">{n > 1 ? `${n} modifiés` : '1 modifié'}</b>}</summary>
    {children}
  </details>;
}

/** Section repliable, comme « Thème » : repliée par défaut, le choix courant rappelé sur la ligne (`current`), état déplié mémorisé par
 *  appareil (`cms:fold:<id>`, ou `memoryKey`). `headId` : identifiant du titre, cible des renvois de la relecture et de l'inspecteur
 *  (qui rouvrent la section qui contient la cible). */
export function Fold({id, title, current, headId, memoryKey, defaultOpen, onToggle, badgeGroup, children}:
  {id: string; title: string; badgeGroup?: string; current?: string; headId?: string; memoryKey?: string; defaultOpen?: boolean; onToggle?: (open: boolean) => void; children?: ComponentChildren}) {
  const ref = useRef<HTMLDetailsElement>(null), key = memoryKey ?? `cms:fold:${id}`, ready = useRef(false), [isOpen, setIsOpen] = useState(!!defaultOpen);
  // Repliée par défaut ; avec `defaultOpen`, dépliée par défaut et le repli choisi par l'utilisateur est mémorisé par appareil (« 0 »)
  useEffect(() => {
    let v: string | null = null; try { v = localStorage.getItem(key); } catch (_) { /* sans localStorage */ }
    const d = ref.current; if (!d) return;
    const open = !!(v === '1' || (defaultOpen && v !== '0')); d.open = open; setIsOpen(open); onToggle?.(open); ready.current = true;
  }, []);
  return <details class="adv fold" id={id} ref={ref} open={defaultOpen || undefined}
    onToggle={e => { if (defaultOpen && !ready.current) return;   // ouverture initiale (attribut open) : l'état mémorisé n'est pas encore relu
      const open = (e.currentTarget as HTMLDetailsElement).open; setIsOpen(open); onToggle?.(open);
      try { if (defaultOpen) localStorage.setItem(key, open ? '1' : '0'); else open ? localStorage.setItem(key, '1') : localStorage.removeItem(key); } catch (_) { /* sans localStorage */ } }}>
    <summary><span id={headId}>{title}</span>{current && <small id={`${id}-cur`}>{current}</small>}{badgeGroup && foldBadge.value && h(foldBadge.value, {group: badgeGroup, open: isOpen})}</summary>
    {children}
  </details>;
}
