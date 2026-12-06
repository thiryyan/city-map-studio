/* City Map Studio — Noms d'affiches (#193) : premier nom libre. */
/** Premier nom libre à partir de `base` (« X », « X (2) », « X (3) »…), casse ignorée, 80 caractères au plus ; `taken` : noms déjà pris */
export function uniqueName(base: string, taken: Iterable<string>): string {
  const used = new Set([...taken].map(n => n.toLowerCase()));
  base = (base || '').trim().slice(0, 80) || 'Mon affiche';
  if (!used.has(base.toLowerCase())) return base;
  for (let i = 2; ; i++) { const sfx = ` (${i})`, n = base.slice(0, 80 - sfx.length) + sfx; if (!used.has(n.toLowerCase())) return n; }
}
