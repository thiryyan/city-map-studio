/* City Map Studio — Vidéo en boucle (H5, #169, bloc D, D16) : MP4 H.264 seulement, aucun WebM.
 * WebCodecs VideoEncoder (profil Main) dans un conteneur MP4 (mp4-muxer, MIT, chargé avec ce morceau à la demande) : images calculées une
 * à une, plus vite que le temps réel. Repli MediaRecorder en MP4 là où WebCodecs manque ; sinon la raison est donnée et l'image fixe proposée.
 * Part de l'export (illustration comprise). Tout est calculé sur l'appareil : aucun domaine de plus dans connect-src (E14, E15). */
import {ArrayBufferTarget, Muxer} from 'mp4-muxer';
import {composePoster} from '../view/preview.js';
import {BACKGROUNDS} from '../view/light-layers.js';
import {LOOP, LOOP_FRAMES, LoopRenderer, VIDEO_SIZES, type VideoFormat} from '../view/video-gl.js';
import {needConsent} from '../services/consent.js';
import {perf} from '../core/perf.js';
import {slug} from '../core/text.js';
import {exportSpec} from '../core/geo/geo.js';
import {doc, ui} from '../core/doc/state.js';

export type LoopOptions = {format: VideoFormat; background: 'clair' | 'sombre' | 'kraft'; flicker?: boolean};
/** Néon qui clignote (#187, lot 22) : une seconde affiche, tubes baissés à ce niveau, alterne avec la première */
export const NEON_OFF = 0.12;
export const neonFlickers = (o: Pick<LoopOptions, 'flicker'>) => o.flicker !== false && doc.kind !== 'illustration' && doc.style.print === 'neon';
export type LoopResult = {ok: true; blob: Blob; name: string; ms: number; method: 'webcodecs' | 'mediarecorder'; size: {w: number; h: number}}
  | {ok: false; reason: string};
/** Profil Main, niveau 4,0 : 1080 × 1920 et 30 images/s tiennent dans le niveau */
export const H264_MAIN = 'avc1.4d0028';

/** Le navigateur sait-il encoder du H.264 par WebCodecs pour cette taille ? */
export async function webCodecsOk(w: number, h: number): Promise<boolean> {
  if (typeof VideoEncoder === 'undefined' || typeof VideoFrame === 'undefined') return false;
  try { return !!(await VideoEncoder.isConfigSupported({codec: H264_MAIN, width: w, height: h, bitrate: LOOP.bitrate, framerate: LOOP.fps})).supported; } catch { return false; }
}
const mediaRecorderMime = () => typeof MediaRecorder === 'undefined' ? '' : ['video/mp4;codecs=avc1.4d0028', 'video/mp4;codecs=avc1', 'video/mp4'].find(m => MediaRecorder.isTypeSupported(m)) || '';

async function viaWebCodecs(r: LoopRenderer, w: number, h: number, step: (t: string) => void): Promise<Blob> {
  const muxer = new Muxer({target: new ArrayBufferTarget(), video: {codec: 'avc', width: w, height: h, frameRate: LOOP.fps}, fastStart: 'in-memory'});
  let err: Error | null = null;
  const enc = new VideoEncoder({output: (c, m) => muxer.addVideoChunk(c, m), error: e => { err = e; }});
  enc.configure({codec: H264_MAIN, width: w, height: h, bitrate: LOOP.bitrate, framerate: LOOP.fps, avc: {format: 'avc'}, latencyMode: 'quality'});
  const dur = 1e6 / LOOP.fps;
  for (let i = 0; i < LOOP_FRAMES; i++) {
    if (err) throw err;
    r.frame(i / LOOP_FRAMES);   // image i sur N : l'image N serait l'image 0, la boucle est sans couture
    const f = new VideoFrame(r.canvas as CanvasImageSource, {timestamp: Math.round(i * dur), duration: Math.round(dur)});
    enc.encode(f, {keyFrame: i % LOOP.fps === 0}); f.close();
    if (enc.encodeQueueSize > 6) await new Promise<void>(res => setTimeout(res, 0));   // contre-pression : le codeur reste en avance de quelques images
    if (i % 15 === 0) step(`Image ${i + 1} sur ${LOOP_FRAMES}…`);
  }
  await enc.flush(); enc.close(); if (err) throw err;
  muxer.finalize(); return new Blob([(muxer.target as ArrayBufferTarget).buffer], {type: 'video/mp4'});
}
/** Repli : MediaRecorder en MP4, en temps réel (4 s) */
async function viaMediaRecorder(r: LoopRenderer, mime: string, step: (t: string) => void): Promise<Blob> {
  const cv = r.canvas as HTMLCanvasElement; const stream = cv.captureStream(LOOP.fps), rec = new MediaRecorder(stream, {mimeType: mime, videoBitsPerSecond: LOOP.bitrate}), parts: Blob[] = [];
  rec.ondataavailable = e => { if (e.data.size) parts.push(e.data); };
  const done = new Promise<void>(res => { rec.onstop = () => res(); });
  rec.start(); const t0 = performance.now();
  await new Promise<void>(res => { const tick = () => { const t = (performance.now() - t0) / 1000 / LOOP.seconds; if (t >= 1) return res(); r.frame(t); step(`Enregistrement… ${Math.round(t * 100)} %`); requestAnimationFrame(tick); }; tick(); });
  rec.stop(); await done; return new Blob(parts, {type: 'video/mp4'});
}

/** Crée la vidéo de l'affiche en cours ; `step` annonce l'avancement. Budget « Vidéo prête » : du clic au fichier, 15 s au plus (Appareil S2x). */
export async function makeLoopVideo(o: LoopOptions, step: (t: string) => void = () => {}): Promise<LoopResult> {
  if (ui.engine === 'maplibre' && doc.kind !== 'illustration' && !needConsent(() => void makeLoopVideo(o, step))) return {ok: false, reason: 'Accord réseau en attente : la carte doit être chargée avant la vidéo.'};
  const t0 = performance.now(), {w, h} = VIDEO_SIZES[o.format];
  const wc = await webCodecsOk(w, h), mime = wc ? '' : mediaRecorderMime();
  if (!wc && !mime) return {ok: false, reason: 'Ce navigateur ne sait pas créer de vidéo MP4 (ni WebCodecs, ni MediaRecorder en MP4). Téléchargez l\'image fixe de l\'affiche à la place.'};
  step('Composition de l\'affiche…');
  const spec = exportSpec(), pw = Math.min(1400, spec.W), ph = Math.round(pw * spec.H / spec.W);
  const poster = await composePoster(pw, ph, step);   // part de l'export : toutes les affiches, illustration comprise
  const off = neonFlickers(o) ? (await composePoster(pw, ph, step, {neonLevel: NEON_OFF})).canvas : null;
  let r: LoopRenderer | null = null;
  try {
    r = new LoopRenderer(w, h, poster.canvas, BACKGROUNDS.find(b => b.id === o.background)!.color, off);
    const blob = wc ? await viaWebCodecs(r, w, h, step) : await viaMediaRecorder(r, mime, step);
    const ms = Math.round(performance.now() - t0);
    perf.add('video-prete', ms, `${w} × ${h}, ${LOOP.seconds} s, ${(blob.size / 1048576).toFixed(1)} Mo, ${wc ? 'WebCodecs' : 'MediaRecorder'}`);
    return {ok: true, blob, ms, method: wc ? 'webcodecs' : 'mediarecorder', size: {w, h},
      name: `affiche-${slug(doc.texts.title)}-boucle-${o.format === 'story' ? 'story' : '4x5'}.mp4`};
  } catch (e) { return {ok: false, reason: 'Vidéo impossible : ' + ((e as Error).message || e)}; }
  finally { r?.dispose(); poster.canvas.width = poster.canvas.height = 0; if (off) off.width = off.height = 0; }
}
