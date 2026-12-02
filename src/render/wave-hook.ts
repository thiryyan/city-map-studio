/* City Map Studio — Crochet de l'onde sonore (#167), sur le modèle du code QR (src/render/qr-hook.ts). Le dessin (src/render/poster-wave.ts) est chargé à la demande :
 * la page ne le télécharge que pour une affiche qui porte une onde, le Worker d'export le contient. Tant qu'il n'est pas là, `paint` est nul (`ensureWave` le charge). */
import type {Geom} from '../core/geo/geo.js';
import type {Ctx} from './poster-types.js';
export const wavePainter: {paint: null | ((ctx: Ctx, g: Geom, W: number, H: number) => void)} = {paint: null};

/** Emprise de l'onde et repères du geste (fractions de l'affiche), relevés au dessin de l'aperçu et lus par le glisser (src/ui/qr-hit.ts) ; `null` sans onde affichée */
export interface WaveHitInfo {x: number; y: number; w: number; h: number; lo: {x: number; y: number}; hi: {x: number; y: number}; slots: {id: string; x: number; y: number}[]; overlap: boolean}
export const waveInfo: {v: WaveHitInfo | null; fresh: boolean} = {v: null, fresh: false};

let loading: Promise<void> | null = null;
/** Charge le module à la demande, une seule fois ; hors ligne, il est précaché avec l'application (sw.js). Une nouvelle tentative reste possible après un échec. */
export function ensureWave(): Promise<void> {
  if (wavePainter.paint) return Promise.resolve();
  return loading ??= import('./poster-wave.js').then(() => undefined).catch((e: unknown) => { loading = null; console.warn('Onde sonore indisponible :', e); });
}
