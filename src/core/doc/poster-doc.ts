/* City Map Studio — PosterDoc : document d'affiche versionné (#118, version 2 : #125).
 * Tout ce qui sort de l'application ou y revient (stockage, fichier de configuration, lien partagé, Mes affiches) porte une
 * enveloppe { schemaVersion, poster }. La lecture passe par parseDoc : enveloppe vérifiée (Valibot), migrations numérotées
 * jusqu'à la version courante (./migrations), puis lecture indulgente selon le schéma (./schema.ts, champ par champ).
 * Version 0 : l'état nu, sans enveloppe, d'avant le #118 ; version 1 : état rangé dans `poster` (champs d'origine) ;
 * version 2 : le document lui-même (kind, places, texts, style, illustration, output) ; elle est écrite à plat, sans `poster`. */
import * as v from 'valibot';
import {MIGRATIONS} from './migrations/index.js';
import {normDoc, SCHEMA_VERSION, type PosterDoc} from './schema.js';

/** Enveloppe d'un document ancien (v0 et v1) */
const EnvelopeSchema = v.object({
  schemaVersion: v.pipe(v.number(), v.integer(), v.minValue(1)),
  poster: v.looseObject({}),
});

/** Document versionné de l'affiche donnée (copie) */
function toDoc(doc: PosterDoc): PosterDoc {
  return {...JSON.parse(JSON.stringify(doc)), schemaVersion: SCHEMA_VERSION};
}

/** Document lu dans une entrée de n'importe quelle version (état nu v0, enveloppe v1, document v2) ; lève une erreur pour
 *  une version postérieure à celle de l'application ou un contenu inexploitable */
function parseDoc(input: unknown): PosterDoc {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('document invalide');
  const raw = input as Record<string, unknown>;
  let version = 0, content = raw;
  if ('schemaVersion' in raw) {
    const n = raw.schemaVersion;
    if (typeof n === 'number' && Number.isInteger(n) && n > SCHEMA_VERSION) throw new Error(`document d'une version plus récente (${n}) : mettez l'application à jour`);
    if (typeof n !== 'number' || !Number.isInteger(n) || n < 1) throw new Error('document invalide : schemaVersion');
    version = n;
    if (n < 2) {
      const r = v.safeParse(EnvelopeSchema, input);
      if (!r.success) throw new Error('document invalide : ' + r.issues[0].message);
      content = r.output.poster;
    }
  }
  for (; version < SCHEMA_VERSION; version++) content = MIGRATIONS[version](content);
  return normDoc(content);
}

export {parseDoc, SCHEMA_VERSION, toDoc};
export type {PosterDoc};
