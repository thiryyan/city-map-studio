/* City Map Studio — Adoption d'une proposition de « Décrire en mots » (#142) : la proposition sous la forme d'une Variante (même chemin
 * d'adoption et de vignette) et la mesure « réponse collée appliquée » (`decrire-adoption`, porte 4). Partagé par le panneau
 * (src/ui/step-describe.tsx) et par le scénario d'essais (src/features/perf-scenario.ts), qui rejoue exactement ce chemin. */
import {doc} from '../core/doc/state.js';
import {perf} from '../core/perf.js';
import type {Proposal} from './describe-parse.js';
import {adoptVariant} from './adopt-variant.js';
import {changesMap, type Variant} from './variants.js';

export const toVariant = (p: Proposal): Variant => ({id: `d${p.index}`, label: `Proposition ${p.index} : ${p.title}`, patch: p.patch, texts: p.texts, needsOwnMap: changesMap(doc, p.patch)});

/** Adopte la proposition (une étape d'historique) et relève le temps ; `quiet` : sans message (essais) */
export function adoptProposal(p: Proposal, quiet = false): void {
  const t0 = performance.now(); adoptVariant(toVariant(p), 'une description', quiet); perf.since('decrire-adoption', t0, `proposition ${p.index}`);
}
