/* City Map Studio — Lecture indulgente d'un document (#125).
 * Un document venu de l'extérieur (lien, fichier, stockage) n'est jamais rejeté en bloc : chaque champ en erreur est
 * retiré, et le schéma (`v.optional(…, défaut)`) lui rend sa valeur par défaut. Un élément de liste invalide est écarté ;
 * un objet dont un champ obligatoire manque (point sans longitude, itinéraire de moins de deux points) est retiré en entier.
 * En mode ?test, chaque correction est journalisée dans la console. */
import * as v from 'valibot';
import {TEST_HOOKS} from '../cms.js';

type PathItem = {key?: unknown};
const isBox = (x: unknown): x is Record<string | number, unknown> => !!x && typeof x === 'object';

/** Retire de `root` la valeur désignée par `keys` ; si elle est déjà absente, retire son parent (jusqu'à la racine) ; renvoie la nouvelle racine */
function removeAt(root: unknown, keys: unknown[]): unknown {
  // Un élément de liste est écarté en entier : la première étape numérique d'un tableau coupe le chemin
  let cut = keys.length, node: unknown = root;
  for (let i = 0; i < keys.length; i++) {
    if (Array.isArray(node) && typeof keys[i] === 'number') { cut = i + 1; break; }
    node = isBox(node) ? node[keys[i] as string] : undefined;
  }
  for (let end = cut; end > 0; end--) {
    let parent: unknown = root;
    for (let i = 0; i < end - 1; i++) parent = isBox(parent) ? parent[keys[i] as string] : undefined;
    const k = keys[end - 1] as string | number;
    if (!isBox(parent) || !(k in parent)) continue;   // déjà absent : on remonte d'un cran
    if (Array.isArray(parent)) parent.splice(k as number, 1); else delete parent[k];
    return root;
  }
  return {};   // racine elle-même en cause : document vide, donc valeurs par défaut
}

/** Lit `input` selon `schema` ; chaque champ en erreur reprend sa valeur par défaut. `log` reçoit chaque correction. */
function parseLenient<S extends v.GenericSchema>(schema: S, input: unknown, log: (path: string, message: string) => void = defaultLog): v.InferOutput<S> {
  let data: unknown;
  try { data = input && typeof input === 'object' ? JSON.parse(JSON.stringify(input)) : {}; } catch { data = {}; }
  for (let pass = 0; pass < 200; pass++) {
    const r = v.safeParse(schema, data);
    if (r.success) return r.output;
    const issue = r.issues[0];
    const keys = (issue.path || []).map((p: PathItem) => p.key);
    log(keys.join('.') || '(racine)', issue.message);
    data = removeAt(data, keys);
  }
  return v.parse(schema, {});
}

function defaultLog(path: string, message: string) {
  if (TEST_HOOKS) console.warn(`[parseLenient] ${path} : ${message}`);
}

export {parseLenient};
