/* City Map Studio — Adoption d'une proposition de « Décrire en mots » (#142) : la proposition sous la forme d'une Variante (même chemin
 * d'adoption et de vignette) et la mesure « réponse collée appliquée » (`decrire-adoption`, porte 4). Partagé par le panneau
 * (src/ui/step-describe.tsx) et par le scénario d'essais (src/features/perf-scenario.ts), qui rejoue exactement ce chemin. */
import {doc} from '../core/doc/state.js';
import {update} from '../core/doc/store.js';
import {perf} from '../core/perf.js';
import type {Proposal} from './describe-parse.js';
import {adoptVariant} from './adopt-variant.js';
import {applyAdds, resolveAdditions} from './describe-resolve.js';
import {fitRoute} from './gpx.js';
import {goTo} from './places.js';
import {changesMap, type Variant} from './variants.js';

export const toVariant = (p: Proposal): Variant => ({id: `d${p.index}`, label: `Proposition ${p.index} : ${p.title}`, patch: p.patch, texts: p.texts, illus: p.illus, places: p.places, needsOwnMap: changesMap(doc, p.patch)});

/** Adopte la proposition (une étape d'historique) et relève le temps jusqu'au premier aperçu redessiné (ou carte GPU au repos),
 *  comme le réglage visible (src/view/preview.ts, src/map/engines.ts) ; `quiet` : sans message (essais) */
export function adoptProposal(p: Proposal, quiet = false): void {
  perf.forget('decrire-adoption'); perf.start('decrire-adoption');
  adoptVariant(toVariant(p), 'une description', quiet);
}

/** Adopte une proposition qui demande des ajouts (itinéraire, zones, annotations) : cherche d'abord les lieux nommés (réseau, accord déjà donné),
 *  puis pose tout en une seule étape d'historique avec le reste de la proposition, et recadre sur ce qui est ajouté.
 *  Rend ce qui a été laissé de côté (lieux introuvables) et le nombre d'ajouts ; une erreur réseau remonte sans rien changer. */
export async function adoptWithAdds(p: Proposal, progress?: (i: number, n: number, name: string) => void, shouldStop?: () => boolean): Promise<{count: number; missed: string[]; applied: boolean}> {
  if (!p.adds) { adoptProposal(p); return {count: 0, missed: [], applied: true}; }
  const r = await resolveAdditions(p.adds, doc, progress, shouldStop);
  const rest = Object.keys(p.patch).length || Object.keys(p.texts).length || Object.keys(p.illus).length || Object.keys(p.places).length;
  if (!r.count && !rest) return {count: 0, missed: r.missed, applied: false};
  perf.forget('decrire-adoption'); perf.start('decrire-adoption');
  const f = r.focus, zoom = doc.places.zoom;
  adoptVariant(toVariant(p), 'une description', false, () => { update(d => applyAdds(d.places, r.items)); if (f) { if (r.items.route) fitRoute(); else goTo(f.lat, f.lon, zoom); } });
  return {count: r.count, missed: r.missed, applied: true};
}
