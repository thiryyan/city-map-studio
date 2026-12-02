/* City Map Studio — Crochet du code QR (#141). L'encodeur et le dessin (src/render/poster-qr.ts) sont chargés à la demande : la page ne les
 * télécharge que pour une affiche qui porte un code, le Worker d'export les contient. Tant qu'ils ne sont pas là, `paint` est nul (`ensureQr` les charge). */
import type {Geom} from '../core/geo/geo.js';
import type {Ctx} from './poster-types.js';
export const qrPainter: {paint: null | ((ctx: Ctx, g: Geom, W: number, H: number) => void); place: null | ((g: Geom, W: number, H: number) => {x: number; y: number; w: number; h: number} | null)} = {paint: null, place: null};

/** Emprise du code et repères du geste (fractions de l'affiche), relevés au dessin de l'aperçu et lus par le glisser (src/ui/qr-hit.ts) ;
 *  `null` sans code affiché. `lo` et `hi` : bornes du centre (marge de sécurité comprise) ; `slots` : centres des emplacements du gabarit. */
export interface QrHitInfo {x: number; y: number; w: number; h: number; lo: {x: number; y: number}; hi: {x: number; y: number}; slots: {id: string; x: number; y: number}[]; overlap: boolean}
/** `fresh` : relevé pendant le dessin en cours (l'aperçu garde l'ancienne valeur jusqu'à la fin du dessin, pour que les événements émis en cours de route ne voient pas de code absent) */
export const qrInfo: {v: QrHitInfo | null; fresh: boolean} = {v: null, fresh: false};

let loading: Promise<void> | null = null;
/** Charge le module à la demande, une seule fois (première saisie, ouverture d'une affiche qui porte un code, lien partagé, Série) ;
 *  hors ligne, il est précaché avec l'application (sw.js). Une nouvelle tentative reste possible après un échec. */
export function ensureQr(): Promise<void> {
  if (qrPainter.paint) return Promise.resolve();
  return loading ??= import('./poster-qr.js').then(() => undefined).catch((e: unknown) => { loading = null; console.warn('Code QR indisponible :', e); });
}
