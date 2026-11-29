/* City Map Studio — Migrations de PosterDoc (#118, #125) : MIGRATIONS[n] passe un contenu de la version n à la version n + 1.
 * La chaîne v0 → v1 → v2 est conservée : anciens liens, fichiers et affiches enregistrées sont convertis, pas refusés. */
import {v1ToV2} from './v1-to-v2.js';

type Migration = (poster: Record<string, unknown>) => Record<string, unknown>;

export const MIGRATIONS: Record<number, Migration> = {
  0: poster => poster,   // v0 → v1 : même contenu, désormais dans une enveloppe
  1: v1ToV2,             // v1 → v2 : parties (kind, places, texts, style, illustration, output), noms et valeurs en anglais
};
