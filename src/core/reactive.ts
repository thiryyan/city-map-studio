/* City Map Studio — Rend chaque champ d'un objet d'état lisible comme un signal (#126) : `ui` (état de l'interface) et `IS` (état de
 * l'illustration). Le code garde la forme `objet.champ` en lecture et en écriture ; lire un champ dans un composant ou un effet
 * l'abonne à ce champ, écrire une valeur différente le prévient. L'objet garde son identité : seuls ses champs deviennent des
 * accesseurs. Les objets et tableaux ne sont pas suivis en profondeur : on les remplace (jamais de mutation sur place d'un champ lu
 * par un composant). Appelé au démarrage de la page (src/app/main.ts), pas par le noyau de rendu : le Worker d'export garde des
 * objets simples et n'embarque pas les signals. */
import {signal} from '@preact/signals-core';

export function makeReactive<T extends object>(o: T): T {
  for (const k of Object.keys(o)) {
    const s = signal((o as Record<string, unknown>)[k]);
    Object.defineProperty(o, k, {get: () => s.value, set: (v: unknown) => { s.value = v; }, enumerable: true, configurable: true});
  }
  return o;
}
