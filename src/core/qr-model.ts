/* City Map Studio — Code QR (#141) : règles pures du contenu et de la lisibilité, sans DOM ni encodeur (testées sous Node).
 * Le dessin est dans src/render/poster-qr.ts, l'encodeur dans src/render/qrcodegen.ts (tous deux chargés à la demande). */
import {FORMATS} from '../content/config.js';
import {QR_MAX} from '../content/enums.js';
import type {Qr} from './doc/schema.js';

export type QrCheck = {ok: true; data: string} | {ok: false; reason: 'empty' | 'not-https' | 'too-long'};
const REASONS: Record<string, string> = {empty: 'Rien à encoder', 'not-https': 'Le lien doit commencer par https://', 'too-long': `${QR_MAX} caractères au plus`};
export const qrReasonText = (r: string): string => REASONS[r] ?? r;

/** Charge utile du code : lien `https:` seulement (jamais `http:`, `javascript:`, `data:`…) ou message libre ; 300 caractères au plus.
 *  Un contenu refusé n'est pas dessiné : il n'est ni corrigé ni encodé en silence. */
export function qrPayload(qr: Pick<Qr, 'content' | 'kind'>): QrCheck {
  const data = qr.kind === 'url' ? qr.content.trim() : qr.content.replace(/\r\n?/g, '\n').trim();
  if (!data) return {ok: false, reason: 'empty'};
  if (data.length > QR_MAX) return {ok: false, reason: 'too-long'};
  if (qr.kind === 'url') {
    let u: URL;
    try { u = new URL(data); } catch { return {ok: false, reason: 'not-https'}; }
    if (u.protocol !== 'https:' || !u.hostname || /\s/.test(data)) return {ok: false, reason: 'not-https'};
  }
  return {ok: true, data};
}

/** Marge claire autour du symbole, en modules (norme : 4) */
export const QR_QUIET = 4;
/** Marge de sécurité d'impression (mm) : un code déplacé à la main reste en dessous de cette distance du bord (même valeur que src/ui/safe-zone.ts) */
export const QR_SAFE_MM = 5;
/** Aimantation d'un code glissé aux emplacements du gabarit : distance (fraction de l'affiche) en dessous de laquelle il s'y accroche */
export const QR_SNAP = 0.03;
/** Emplacement du gabarit à moins de QR_SNAP du centre `p` (le plus proche), sinon `undefined` ; centres et `p` en fractions de l'affiche */
export function qrSnapSlot(slots: readonly {id: string; x: number; y: number}[], p: {x: number; y: number}): string | undefined {
  let best: string | undefined, bd = QR_SNAP;
  for (const s of slots) { const d = Math.hypot(s.x - p.x, s.y - p.y); if (d < bd) { bd = d; best = s.id; } }
  return best;
}
/** Petit côté d'un format, en mm */
export const shortSideMm = (format: string): number => { const f = FORMATS.find(x => x[0] === format) ?? FORMATS[0]; return Math.min(f[2], f[3]); };
/** Module le plus petit qui se lit encore sur un tirage (mm) : en dessous, l'indicateur demande d'agrandir le code */
export const MIN_MODULE_MM = 0.5;
/** Part du petit côté que le bloc (symbole + marge) peut occuper au plus */
export const MAX_BLOCK_SHARE = 0.4;

export interface QrReadability { format: string; label: string; moduleMm: number; ok: boolean; why: '' | 'dense' | 'large' }
/** « Lisible à l'impression » par format : taille d'un module en mm, et place que le bloc prend sur l'affiche */
export function qrReadability(modules: number, sizeMm: number): QrReadability[] {
  const moduleMm = sizeMm / modules, block = sizeMm * (modules + 2 * QR_QUIET) / modules;
  return FORMATS.map(f => {
    const short = Math.min(f[2], f[3]), dense = moduleMm < MIN_MODULE_MM, large = block > short * MAX_BLOCK_SHARE;
    return {format: f[0], label: f[1], moduleMm, ok: !dense && !large, why: dense ? 'dense' : large ? 'large' : ''} as QrReadability;
  });
}
