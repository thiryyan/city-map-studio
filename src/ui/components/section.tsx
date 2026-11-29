/* City Map Studio — Section et « Plus de réglages » (lot 2 H2, #126).
 * Section : un titre et son contenu essentiel. MoreSettings : le reste de l'étape, replié par défaut ; l'état est mémorisé
 * par appareil (cms:more:<étape>) et la section s'ouvre d'office (sans mémoriser) quand `forceOpen` est vrai, par exemple
 * lorsqu'un réglage qu'elle contient s'écarte des valeurs par défaut : aucun effet appliqué n'est caché. */
import type {ComponentChildren} from 'preact';
import {useEffect, useRef} from 'preact/hooks';
import {readMore, writeMore} from '../more-memory.js';
import {moreCounts} from '../state.js';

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
    <summary><span>{summary}</span>{detail && <small>{detail}</small>}
      {!!n && <b class="chg">{n > 1 ? `${n} modifiés` : '1 modifié'}</b>}</summary>
    {children}
  </details>;
}

/** Section repliable, comme « Thème » : repliée par défaut, le choix courant rappelé sur la ligne (`current`), état déplié mémorisé par
 *  appareil (`cms:fold:<id>`, ou `memoryKey`). `headId` : identifiant du titre, cible des renvois de la relecture et de l'inspecteur
 *  (qui rouvrent la section qui contient la cible). */
export function Fold({id, title, current, headId, memoryKey, children}: {id: string; title: string; current?: string; headId?: string; memoryKey?: string; children?: ComponentChildren}) {
  const ref = useRef<HTMLDetailsElement>(null), key = memoryKey ?? `cms:fold:${id}`;
  useEffect(() => { try { if (localStorage.getItem(key) === '1' && ref.current) ref.current.open = true; } catch (_) { /* sans localStorage */ } }, []);
  return <details class="adv fold" id={id} ref={ref}
    onToggle={e => { try { (e.currentTarget as HTMLDetailsElement).open ? localStorage.setItem(key, '1') : localStorage.removeItem(key); } catch (_) { /* sans localStorage */ } }}>
    <summary><span id={headId}>{title}</span>{current && <small id={`${id}-cur`}>{current}</small>}</summary>
    {children}
  </details>;
}
