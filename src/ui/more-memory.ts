/* City Map Studio — « Plus de réglages » : état replié ou déplié, mémorisé par appareil (cms:more:<étape>). */
const key = (step: string) => `cms:more:${step}`;
export function readMore(step: string): boolean {
  try { return localStorage.getItem(key(step)) === '1'; } catch (_) { return false; }
}
export function writeMore(step: string, open: boolean): void {
  try { if (open) localStorage.setItem(key(step), '1'); else localStorage.removeItem(key(step)); } catch (_) { /* sans localStorage */ }
}
