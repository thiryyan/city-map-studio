/* City Map Studio — Onde sonore : lecture du fichier audio (Horizon 5, lot 2, #167 ; D13). MP3 seulement (WAV, M4A et autres : refusés avec un message qui dit quoi faire).
 * Le fichier est lu dans l'appareil (aucun envoi), décodé à 8 kHz en mono par le navigateur, réduit en niveaux (src/core/wave.ts) puis oublié : seuls les niveaux
 * entrent dans le document. Le signal de l'extrait reste en mémoire le temps de l'édition (choix du début et de la durée), jamais enregistré. */
import {AUDIO_MAX_MB, AUDIO_MAX_MIN, ENVELOPE_POINTS, WAVE_RATE, barsOf, clipRange, envelope} from '../core/wave.js';

export interface Decoded { name: string; signal: Float32Array; seconds: number; env: Float32Array }
export type AudioProblem = 'format' | 'size' | 'long' | 'decode' | 'empty';
export class AudioError extends Error { constructor(public reason: AudioProblem) { super(reason); } }
/** Messages montrés à l'utilisateur */
export const AUDIO_MESSAGES: Record<AudioProblem, string> = {
  format: 'Ce format n’est pas pris en charge : choisissez un fichier MP3. Pour un autre format (WAV, M4A…), convertissez-le d’abord en MP3.',
  size: `Fichier trop lourd (plus de ${AUDIO_MAX_MB} Mo). Choisissez un MP3 plus léger.`,
  long: `Morceau trop long (plus de ${AUDIO_MAX_MIN} minutes). Choisissez un fichier plus court.`,
  decode: 'Ce fichier ne peut pas être lu : il est peut-être abîmé ou protégé. Essayez un autre MP3.',
  empty: 'Ce fichier ne contient aucun son.'};

/** Un MP3 commence par une étiquette ID3 ou par une synchronisation de trame (11 bits à 1) */
export function looksLikeMp3(b: Uint8Array): boolean {
  if (b.length < 4) return false;
  if (b[0] === 0x49 && b[1] === 0x44 && b[2] === 0x33) return true;
  return b[0] === 0xff && (b[1] & 0xe0) === 0xe0 && (b[1] & 0x06) !== 0;
}
const isMp3Name = (f: File) => /\.mp3$/i.test(f.name) || f.type === 'audio/mpeg' || f.type === 'audio/mp3';

/** Lit et décode le fichier ; échoue par `AudioError` */
export async function decodeMp3(file: File): Promise<Decoded> {
  if (!isMp3Name(file)) throw new AudioError('format');
  if (file.size > AUDIO_MAX_MB * 1048576) throw new AudioError('size');
  const buf = await file.arrayBuffer();
  if (!looksLikeMp3(new Uint8Array(buf, 0, Math.min(16, buf.byteLength)))) throw new AudioError('format');   // un WAV renommé en .mp3 est refusé
  const Ctx = (globalThis as {OfflineAudioContext?: typeof OfflineAudioContext}).OfflineAudioContext; if (!Ctx) throw new AudioError('decode');
  let audio: AudioBuffer;
  try { audio = await new Ctx(1, 1, WAVE_RATE).decodeAudioData(buf); } catch { throw new AudioError('decode'); }   // décodage et rééchantillonnage à 8 kHz par le navigateur
  if (audio.duration > AUDIO_MAX_MIN * 60) throw new AudioError('long');
  const n = audio.length, ch = audio.numberOfChannels, mono = new Float32Array(n);
  for (let c = 0; c < ch; c++) { const d = audio.getChannelData(c); for (let i = 0; i < n; i++) mono[i] += d[i] / ch; }
  const env = envelope(mono); if (!env.some(v => v > 0)) throw new AudioError('empty');
  return {name: file.name.replace(/\.mp3$/i, ''), signal: mono, seconds: n / WAVE_RATE, env};
}
/** Niveaux de l'extrait [startS, startS + lenS) en `n` barres */
export function barsFor(d: Decoded, startS: number, lenS: number, n: number): string {
  const [a, b] = clipRange(d.signal.length, startS, startS + lenS); return barsOf(d.signal, n, a, b);
}
/** Enveloppe de l'extrait seul, pour la frise (le morceau entier : `d.env`) */
export const ENVELOPE_N = ENVELOPE_POINTS;
