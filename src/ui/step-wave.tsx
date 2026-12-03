/* City Map Studio — « Onde sonore » (#167, D13) : dans « Son et souvenir », sous le code QR. Un MP3 choisi dans l'appareil donne un extrait de 1 à 30 s
 * réduit en 40 à 120 barres ; seul ce tableau est enregistré, le fichier est oublié. Chargé avec la section (src/ui/step-sound.tsx). */
import {signal} from '@preact/signals';
import {useEffect, useState} from 'preact/hooks';
import {toast} from '../core/dom.js';
import {WAVE_CAPTION_MAX, WAVE_COLOR_LABELS, WAVE_COLORS, WAVE_MAX_MM, WAVE_MIN_MM, WAVE_N, WAVE_POS_LABELS, WAVE_STYLE_LABELS, WAVE_STYLES} from '../content/enums.js';
import {doc} from '../core/doc/state.js';
import {parts, revision, update} from '../core/doc/store.js';
import {on} from '../core/events.js';
import {WAVE_MAX_S, WAVE_MIN_S, WAVE_RATE, clipRange, decodeBars, encodeBars, resampleLevels} from '../core/wave.js';
import {waveCount} from '../core/wave-geom.js';
import {AUDIO_MESSAGES, AudioError, barsFor, decodeMp3, type Decoded} from '../features/wave-audio.js';
import {scheduleOver} from '../view/preview.js';
import {saveState} from '../storage/documents.js';
import {waveInfo} from '../render/wave-hook.js';
import {qrSlots} from '../render/poster-qr.js';
import {Segmented} from './components/segmented.js';
import {setField} from './field.js';

/** Fichier en cours d'édition : en mémoire seulement, jamais enregistré ; oublié à la fermeture de la page */
const source = signal<Decoded | null>(null);
const sel = signal({start: 0, len: 15});
const busy = signal('');
/** Écoute de l'extrait (#167) : un AudioBufferSourceNode sur le signal à 8 kHz déjà en mémoire ; aucune écriture, aucun envoi */
const playing = signal(false);
let ctx: AudioContext | null = null, node: AudioBufferSourceNode | null = null;
function stop(): void { try { node?.stop(); } catch { /* déjà arrêté */ } node = null; playing.value = false; }
function listen(d: Decoded): void {
  if (playing.peek()) { stop(); return; }
  const [a, b] = clipRange(d.signal.length, sel.peek().start, sel.peek().start + sel.peek().len); if (b <= a) return;
  try {
    ctx ??= new AudioContext(); void ctx.resume();
    const buf = ctx.createBuffer(1, b - a, WAVE_RATE); buf.getChannelData(0).set(d.signal.subarray(a, b));
    node = ctx.createBufferSource(); node.buffer = buf; node.connect(ctx.destination); node.onended = () => { node = null; playing.value = false; }; node.start(); playing.value = true;
  } catch { toast('Écoute impossible sur cet appareil', true); }
}
const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

function writeBars(bars: string, n: number): void { update(d => { d.wave.bars = bars; d.wave.n = n as typeof d.wave.n; }); scheduleOver(); saveState(); }
function extract(d: Decoded, start: number, len: number, n: number): void {
  stop();
  const L = Math.min(WAVE_MAX_S, Math.max(Math.min(WAVE_MIN_S, d.seconds), len)), S = Math.min(Math.max(0, start), Math.max(0, d.seconds - L));
  sel.value = {start: S, len: L}; writeBars(barsFor(d, S, L, n), n);
}
async function pick(file: File | undefined): Promise<void> {
  if (!file) return; busy.value = 'Lecture du fichier…';
  try {
    const d = await decodeMp3(file); source.value = d;
    const len = Math.min(15, d.seconds), n = doc.wave.n; extract(d, 0, len, n);
    toast('Onde prête');
  } catch (e) { toast(e instanceof AudioError ? AUDIO_MESSAGES[e.reason] : AUDIO_MESSAGES.decode, true); }
  finally { busy.value = ''; }
}
function setN(n: number): void {   // le nombre de barres change : on reprend l'extrait s'il est en mémoire, sinon les niveaux sont rééchantillonnés
  const d = source.peek(), W = doc.wave;
  if (d) { extract(d, sel.peek().start, sel.peek().len, n); return; }
  const lv = decodeBars(W.bars); writeBars(lv ? encodeBars(resampleLevels(lv, n)) : '', n);
}

export function WavePanel() {
  const W = parts.wave.value, d = source.value, [over, setOver] = useState(!!waveInfo.v?.overlap);
  useEffect(() => on('wave:placed', () => setOver(!!waveInfo.v?.overlap)), []);
  parts.style.value; revision.value;
  const has = W.bars.length > 0, count = has ? waveCount(W) : {n: W.n, reduced: false}, slots = qrSlots(doc.kind, doc.style.layout);
  const posOpts = [...slots.map(s => ({value: s.id, label: WAVE_POS_LABELS[s.id] ?? s.id})), ...(doc.qr.content ? [{value: 'under-qr', label: WAVE_POS_LABELS['under-qr']}, {value: 'beside-qr', label: WAVE_POS_LABELS['beside-qr']}] : [])];
  const path = d ? Array.from(d.env, (v, i) => `${i === 0 ? 'M' : 'L'}${i} ${(1 - v).toFixed(3)}`).join('') : '';
  return <div id="wave-panel">
    <p class="hint">Une onde dessinée d’après un extrait de votre morceau. Le fichier MP3 reste sur votre appareil : seule la forme de l’onde est gardée.</p>
    <div class="row"><label class="btn" for="wave-file">{has ? 'Changer de morceau' : 'Choisir un MP3'}</label>
      <input type="file" id="wave-file" accept="audio/mpeg,.mp3" hidden onChange={e => { const i = e.currentTarget as HTMLInputElement; void pick(i.files?.[0]); i.value = ''; }} /></div>
    <p class="hint" id="wave-status" aria-live="polite">{busy.value || (has ? (d ? `« ${d.name} » · extrait de ${Math.round(sel.value.len)} s` : 'Onde enregistrée dans l’affiche') : 'Aucune onde.')}</p>
    {d && <div id="wave-clip">
      <div class="row"><button type="button" class="btn sm" id="wave-play" aria-pressed={playing.value} onClick={() => listen(d)}>{playing.value ? 'Arrêter' : 'Écouter l’extrait'}</button></div>
      <svg viewBox={`0 0 ${d.env.length} 1`} preserveAspectRatio="none" class="wave-env" role="img" aria-label={`Forme du morceau, ${fmt(d.seconds)}`} height="48" width="100%">
        <path d={path} fill="none" stroke="currentColor" stroke-width="0.8" vector-effect="non-scaling-stroke" opacity="0.5" />
        <rect x={sel.value.start / d.seconds * d.env.length} y="0" width={sel.value.len / d.seconds * d.env.length} height="1" fill="var(--acc2)" opacity="0.25" />
      </svg>
      <div class="slider"><label for="wave-start">Début de l’extrait</label><output id="out-wave-start">{fmt(sel.value.start)}</output>
        <input type="range" id="wave-start" min={0} max={Math.max(0, d.seconds - sel.value.len)} step={0.5} value={sel.value.start} onInput={e => extract(d, parseFloat((e.currentTarget as HTMLInputElement).value), sel.value.len, W.n)} /></div>
      <div class="slider"><label for="wave-len">Durée de l’extrait</label><output id="out-wave-len">{Math.round(sel.value.len)} s</output>
        <input type="range" id="wave-len" min={Math.min(WAVE_MIN_S, d.seconds)} max={Math.min(WAVE_MAX_S, d.seconds)} step={1} value={sel.value.len} onInput={e => extract(d, sel.value.start, parseFloat((e.currentTarget as HTMLInputElement).value), W.n)} /></div>
    </div>}
    {has && <>
      <p class="sublbl">Style</p>
      <Segmented id="wave-style" label="Style de l’onde" value={W.style} onChange={v => setField('wave.style', v)} options={WAVE_STYLES.map(s => ({value: s, label: WAVE_STYLE_LABELS[s]}))} />
      <p class="sublbl">Nombre de barres</p>
      <Segmented id="wave-n" label="Nombre de barres" value={String(W.n)} onChange={v => setN(parseInt(v, 10))} options={WAVE_N.map(n => ({value: String(n), label: String(n)}))} />
      {count.reduced && <p class="hint" id="wave-reduced" aria-live="polite">À cette taille, l’onde est tracée avec {count.n} barres : elles resteraient plus fines que 0,3 mm à l’impression.</p>}
      <label class="f" for="wave-caption">Légende (facultative)</label>
      <input type="text" id="wave-caption" data-k="wave.caption" aria-label="Légende de l’onde" placeholder="Notre chanson" maxLength={WAVE_CAPTION_MAX} value={W.caption} onInput={e => setField('wave.caption', (e.currentTarget as HTMLInputElement).value)} />
      <p class="sublbl">Emplacement</p>
      <Segmented id="wave-pos" wrap label="Emplacement de l’onde" value={W.free ? 'free' : W.pos} onChange={v => { if (v === 'free') return; setField('wave.pos', v); setField('wave.free', null); }}
        options={[{value: 'auto', label: WAVE_POS_LABELS.auto}, ...posOpts, ...(W.free ? [{value: 'free', label: 'Libre', title: 'Placée à la main (mode Modifier, choix Onde)'}] : [])]} />
      {W.free && <div class="row end"><button type="button" class="lnk" id="btn-wave-unfree" onClick={() => setField('wave.free', null)}>Revenir à un emplacement</button></div>}
      {over && <p class="hint err" id="wave-overlap" aria-live="polite">⚠ L’onde recouvre le repère, le cartouche ou le code : déplacez-la (mode Modifier, choix « Onde »).</p>}
      <div class="slider"><label for="wave-size">Taille de l’onde</label><output id="out-wave-size">{W.size} mm</output>
        <input type="range" id="wave-size" data-k="wave.size" min={WAVE_MIN_MM} max={WAVE_MAX_MM} step={1} value={W.size} onInput={e => setField('wave.size', parseFloat((e.currentTarget as HTMLInputElement).value))} /></div>
      <p class="sublbl">Couleur</p>
      <Segmented id="wave-color" label="Couleur de l’onde" value={W.color} onChange={v => setField('wave.color', v)} options={WAVE_COLORS.map(c => ({value: c, label: WAVE_COLOR_LABELS[c]}))} />
      <div class="row end"><button type="button" class="lnk" id="btn-wave-clear" onClick={() => { stop(); source.value = null; update(x => { x.wave.bars = ''; x.wave.caption = ''; x.wave.free = null; }); scheduleOver(); saveState(); }}>Retirer l’onde</button></div>
    </>}
  </div>;
}
