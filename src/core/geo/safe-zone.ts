/* City Map Studio — Zone de sécurité pour l'impression maison (#60) : calcul pur (extrait de ui/safe-zone.ts, #150, testé sous Node). */
/** Bande de sécurité : 5 mm */
export const SAFE_MM = 5;
export const SAFE_LABELS: Record<string, string> = {title: 'le titre', subtitle: 'le sous-titre', coords: 'les coordonnées', dedication: 'la dédicace', names: 'les noms', date: 'la date',
  legend: 'la légende', marker: 'un repère', attribution: 'la mention des sources', text: 'un texte'};
export interface SafeBox { k: string; x1: number; y1: number; x2: number; y2: number }
/** Bande de sécurité en px pour une affiche de largeur w px dont la largeur imprimée est widthMm */
export const safeInset = (w: number, widthMm: number) => SAFE_MM / widthMm * w;
/** Éléments dont l'emprise entre dans la bande (libellés sans doublon, dans l'ordre d'apparition) */
export function safeOutside(boxes: SafeBox[], W: number, H: number, widthMm: number): string[] {
  const i = safeInset(W, widthMm) - 0.5;
  return [...new Set(boxes.filter(b => b.x2 > b.x1 && (b.x1 < i || b.y1 < i || b.x2 > W - i || b.y2 > H - i)).map(b => SAFE_LABELS[b.k] || SAFE_LABELS.text))];
}
/** Message du relevé : {msg, warn} ; format = clé du format d'export (« 10x15 » : la mention des sources reste dans la marge basse) */
export function safeReport(boxes: SafeBox[], W: number, H: number, widthMm: number, format: string): {msg: string; warn: boolean} {
  const out = safeOutside(boxes, W, H, widthMm), warn = out.length > 0;
  // 10 × 15 cm : la mention des sources reste dans la bande même à la marge maximale (12 % de 10 cm × 0,38 < 5 mm)
  const smallAttr = out.includes(SAFE_LABELS.attribution) && format === '10x15', rest = out.filter(x => !(smallAttr && x === SAFE_LABELS.attribution));
  const list = out.length > 1 ? out.slice(0, -1).join(', ') + ' et ' + out[out.length - 1] : out[0];
  const msg = !warn ? 'Textes et repères dans la zone imprimable.'
    : `⚠ Trop près du bord pour une imprimante de bureau : ${list}.`
      + (rest.length ? ' Augmentez la marge (étape L’allure) ou réduisez la taille de ces textes.' : '')
      + (smallAttr ? ' Sur ce petit format, la mention des sources reste dans la marge basse : imprimez « sans marge » (papier photo) ou confiez le tirage à un laboratoire photo.' : '');
  return {msg, warn};
}
