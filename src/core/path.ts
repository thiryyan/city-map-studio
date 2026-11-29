/* City Map Studio — Chemins pointés dans un objet (« style.effects.hatch ») : lecture et écriture.
 * Servent aux champs de l'interface liés à un réglage du document par l'attribut data-k (src/ui/panel.ts). */
/** Valeur au chemin pointé, undefined si un maillon manque */
export function getPath(o: unknown, p: string): unknown {
  let cur: unknown = o;
  for (const k of p.split('.')) cur = cur && typeof cur === 'object' ? (cur as Record<string, unknown>)[k] : undefined;
  return cur;
}
/** Écrit la valeur au chemin pointé (les maillons intermédiaires doivent exister) */
export function setPath(o: unknown, p: string, v: unknown): void {
  const ks = p.split('.'), last = ks.pop() as string;
  let cur = o as Record<string, unknown>;
  for (const k of ks) cur = cur[k] as Record<string, unknown>;
  cur[last] = v;
}
