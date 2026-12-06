/* City Map Studio — Vidéo en boucle (H5, #169, bloc D) : format, fond, création, lecture et téléchargement du MP4.
 * Le module de la vidéo (encodeur, multiplexeur MP4) n'est chargé qu'au clic (import()) : il n'alourdit pas le démarrage. */
import {useRef, useState} from 'preact/hooks';
import {Fold} from './components/section.js';
import {Segmented} from './components/segmented.js';
import {Toggle} from './components/toggle.js';
import {parts} from '../core/doc/store.js';
import {doc} from '../core/doc/state.js';
import type {LoopResult} from '../features/video-loop.js';

type Done = Extract<LoopResult, {ok: true}> & {url: string};
export function VideoSection() {
  const [format, setFormat] = useState<'4x5' | 'story'>('4x5'), [bg, setBg] = useState<'clair' | 'sombre' | 'kraft'>('clair');
  const [flicker, setFlicker] = useState(true), neon = parts.style.value.print === 'neon' && doc.kind !== 'illustration';
  const [busy, setBusy] = useState(false), [msg, setMsg] = useState(''), [done, setDone] = useState<Done | null>(null), [fail, setFail] = useState('');
  const last = useRef<string>('');
  async function create() {
    if (busy) return; setBusy(true); setFail(''); setMsg('Préparation…');
    if (last.current) { URL.revokeObjectURL(last.current); last.current = ''; } setDone(null);
    try {
      const {makeLoopVideo} = await import('../features/video-loop.js');
      const r = await makeLoopVideo({format, background: bg, flicker}, setMsg);
      if (!r.ok) setFail(r.reason);
      else { last.current = URL.createObjectURL(r.blob); setDone({...r, url: last.current}); setMsg(`Vidéo prête en ${(r.ms / 1000).toFixed(1)} s · ${(r.blob.size / 1048576).toFixed(1)} Mo`); }
    } catch (e) { setFail('Vidéo impossible : ' + ((e as Error).message || e)); }
    finally { setBusy(false); }
  }
  const share = done && navigator.canShare?.({files: [new File([done.blob], done.name, {type: 'video/mp4'})]})
    ? () => { navigator.share({files: [new File([done.blob], done.name, {type: 'video/mp4'})], title: done.name}).catch(() => {}); } : null;
  return <Fold id="fold-video" headId="h-video" title="Vidéo en boucle" current={format === 'story' ? 'Story 9:16' : '4:5'}>
    <p class="hint">Un rayon de lumière balaie l'affiche pendant 4 secondes, avec une légère inclinaison. Fichier MP4 d'environ 1,5 Mo, lu par l'iPhone, Android, iMessage et WhatsApp ; calculé sur votre appareil.</p>
    <h3>Format</h3>
    <Segmented id="video-format" label="Format de la vidéo" value={format} onChange={v => setFormat(v as '4x5' | 'story')}
      options={[{value: '4x5', label: '4:5 · 1080 × 1350'}, {value: 'story', label: 'Story · 1080 × 1920'}]} />
    <h3>Fond</h3>
    <Segmented id="video-bg" label="Fond de la vidéo" value={bg} onChange={v => setBg(v as 'clair' | 'sombre' | 'kraft')}
      options={[{value: 'clair', label: 'Mur clair'}, {value: 'sombre', label: 'Mur sombre'}, {value: 'kraft', label: 'Papier kraft'}]} />
    {neon && <Toggle id="video-flicker" label="Néon qui clignote (quelques sautes de courant pendant la boucle)" checked={flicker} onChange={setFlicker} />}
    <button class="btn wide mt8" type="button" id="btn-video" disabled={busy} onClick={create}>{busy ? 'Création en cours…' : 'Créer la vidéo'}</button>
    <p class="hint" id="video-status" role="status" aria-live="polite">{fail || msg}</p>
    {fail && <p class="hint">Vous pouvez à la place exporter l'image fixe de l'affiche (bouton « Exporter » ci-dessus).</p>}
    {done && <div class="video-result">
      <video id="video-out" src={done.url} controls loop muted playsInline aria-label="Aperçu de la vidéo en boucle" style={{maxWidth: '100%', maxHeight: '60vh'}} />
      <div class="acts"><a class="btn sm" id="video-dl" href={done.url} download={done.name}>Télécharger le MP4</a>
        {share && <button class="btn sm" type="button" onClick={share}>Partager</button>}</div>
    </div>}
  </Fold>;
}
