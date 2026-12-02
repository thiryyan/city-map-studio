/* City Map Studio — Registre de gabarits (#140) : les vues déduites d'une liste de définitions. Fonction pure, pour que les tests
 * en construisent un autre (un gabarit d'essai : un fichier et une ligne). Le registre de l'application est dans index.ts. */
import type {LayoutDef, QrSlot, Traits} from './types.js';

export function makeRegistry(defs: readonly LayoutDef[]) {
  const byId = new Map(defs.map(l => [l.id, l]));
  /** Définition d'un gabarit ; un identifiant inconnu donne le premier de la liste (le gabarit par défaut) */
  const layoutOf = (id: string): LayoutDef => byId.get(id) || defs[0];
  const traitsOf = (id: string): Traits => layoutOf(id).traits;
  return {
    defs, layoutOf, traitsOf,
    /** [identifiant, nom] dans l'ordre de la liste « Gabarit » */
    list: defs.map(l => [l.id, l.name] as [string, string]),
    /** Nom affiché d'un gabarit (l'identifiant, s'il est inconnu) */
    layoutName: (id: string): string => byId.get(id)?.name ?? id,
    /** Gabarits qui demandent un état propre : une seconde vue (Deux lieux), le disque du ciel (Ciel) */
    /** Emplacements permis pour le code QR (#141) ; aucun : l'appelant prend les coins de l'affiche */
    qrSlotsOf: (id: string): readonly QrSlot[] => layoutOf(id).qr ?? [],
    needsPlace2: (id: string): boolean => traitsOf(id).family === 'two-places',
    needsSky: (id: string): boolean => traitsOf(id).family === 'sky',
    /** Gabarit à frise : les lieux de « Plusieurs lieux » en sont le contenu (il ne se propose pas seul : Variantes, Décrire en mots) */
    needsFrieze: (id: string): boolean => !!traitsOf(id).frieze,
  };
}
