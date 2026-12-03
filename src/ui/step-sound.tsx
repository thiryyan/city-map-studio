/* City Map Studio — « Son et souvenir » (#141) : le code QR de l'affiche. Chargé à la demande avec l'encodeur (la section est repliée) :
 * lien (chanson, vidéo, album) ou court message, légende facultative, emplacement, taille, couleur, indicateur « lisible à l'impression »
 * par format. Écrit par update() comme le reste du panneau ; ne tient aucun état propre. */
import {useEffect, useState} from 'preact/hooks';
import {on} from '../core/events.js';
import {qrInfo} from '../render/qr-hook.js';
import {perf} from '../core/perf.js';
import {QR_CAPTION_MAX, QR_MAX, QR_MAX_MM, QR_MIN_MM, QR_POS_LABELS} from '../content/enums.js';
import {doc} from '../core/doc/state.js';
import {COLOR_LABELS} from '../content/config.js';
import {parts, revision} from '../core/doc/store.js';
import {qrPayload, qrReadability, qrReasonText} from '../core/qr-model.js';
import {qrEncode, qrSlots} from '../render/poster-qr.js';
import {applyQrToSeries} from '../features/series-session.js';
import {active, seriesNow} from '../features/series-session.js';
import {Segmented} from './components/segmented.js';
import {setField} from './field.js';
import {WavePanel} from './step-wave.js';
import {Fold} from './components/section.js';
import {ColorField} from './components/color-field.js';
import {lum} from '../core/color.js';

/** Couleurs du thème en cours, sans doublon (la première teinte qui porte la valeur donne son nom) */
function themeColors(): [string, string][] {
  const seen = new Set<string>(), out: [string, string][] = [];
  for (const [k, name] of Object.entries(COLOR_LABELS)) { const hex = (doc.style.colors as Record<string, string>)[k]; if (hex && !seen.has(hex.toLowerCase())) { seen.add(hex.toLowerCase()); out.push([hex, name]); } }
  return out;
}

export function SoundPanel() {
  const Q = parts.qr.value, [over, setOver] = useState(!!qrInfo.v?.overlap);
  useEffect(() => on('qr:placed', () => setOver(!!qrInfo.v?.overlap)), []);   // recouvrement relevé au dessin de l'aperçu (#146)
  parts.style.value; revision.value;
  const chk = qrPayload(Q), code = chk.ok ? qrEncode(chk.data) : null, slots = qrSlots(doc.kind, doc.style.layout);
  const read = code ? qrReadability(code.size, Q.size) : [], bad = read.filter(r => !r.ok);
  const set = (k: string) => (e: Event) => {
    const v = (e.currentTarget as HTMLInputElement).value;
    if (k === 'content') { perf.forget('qr-visible'); if (qrPayload({kind: Q.kind, content: v}).ok) perf.start('qr-visible', 'qr'); }   // mesure : saisie qui rend le code valide → code dessiné (drawOver)
    setField('qr.' + k, v);
  };
  const inSeries = !!active.value && !!seriesNow.value && seriesNow.value.items.length > 1;
  return <>
    <Fold id="sound-qr" title="Code QR" defaultOpen current={Q.content ? (Q.kind === 'url' ? 'lien' : 'message') : undefined}>
    <p class="hint">Un code discret sur l'affiche : en le scannant, on retrouve votre chanson, votre vidéo ou votre message. Aucun appel réseau : le code est calculé sur l'appareil.</p>
    <Segmented id="qr-kind" label="Contenu du code" value={Q.kind} onChange={v => setField('qr.kind', v)}
      options={[{value: 'url', label: 'Lien'}, {value: 'text', label: 'Message'}]} />
    {Q.kind === 'url'
      ? <input type="url" id="qr-content" data-k="qr.content" inputMode="url" autocomplete="off" aria-label="Lien du code QR" placeholder="https://…" maxLength={QR_MAX} value={Q.content} onInput={set('content')} />
      : <textarea id="qr-content" data-k="qr.content" rows={3} aria-label="Message du code QR" placeholder="Un court message, lu par le téléphone qui scanne" maxLength={QR_MAX} value={Q.content} onInput={set('content')} />}
    <p class={'hint' + (Q.content && !chk.ok ? ' err' : '')} id="qr-status" aria-live="polite">
      {Q.content ? (chk.ok ? `${Q.content.trim().length} / ${QR_MAX} caractères` : qrReasonText(chk.reason)) : 'Collez un lien https:// ou écrivez un message : le code apparaît sur l\'affiche.'}</p>
    <label class="f" for="qr-caption">Légende (facultative)</label>
    <input type="text" id="qr-caption" data-k="qr.caption" aria-label="Légende du code QR" placeholder="Scannez pour écouter notre chanson" maxLength={QR_CAPTION_MAX} value={Q.caption} onInput={set('caption')} />
    <p class="sublbl" id="qr-pos-label">Emplacement</p>
    <Segmented id="qr-pos" wrap label="Emplacement du code" value={Q.free ? 'free' : Q.pos} onChange={v => { if (v === 'free') return; setField('qr.pos', v); setField('qr.free', null); }}
      options={[{value: 'auto', label: QR_POS_LABELS.auto}, ...slots.map(s => ({value: s.id, label: QR_POS_LABELS[s.id] ?? s.id})), ...(Q.free ? [{value: 'free', label: 'Libre', title: 'Placé à la main (mode Modifier, choix Code QR)'}] : [])]} />
    {Q.free && <div class="row end"><button type="button" class="lnk" id="btn-qr-unfree" onClick={() => setField('qr.free', null)}>Revenir à un emplacement</button></div>}
    {Q.free && over && code && <p class="hint err" id="qr-overlap" aria-live="polite">⚠ Le code recouvre le repère ou le cartouche : déplacez-le (mode Modifier, choix « Code QR »).</p>}
    {!Q.free && code && <p class="hint">Pour le placer où l'on veut : Modifier, puis « Code QR ».</p>}
    <div class="slider"><label for="qr-size">Taille du code</label><output id="out-qr-size">{Q.size} mm</output>
      <input type="range" id="qr-size" data-k="qr.size" min={QR_MIN_MM} max={QR_MAX_MM} step={1} value={Q.size} onInput={e => setField('qr.size', parseFloat((e.currentTarget as HTMLInputElement).value))} /></div>
    <p class="sublbl">Couleur</p>
    <Segmented id="qr-color" label="Couleur du code" value={Q.color === 'auto' ? 'auto' : 'custom'} onChange={v => setField('qr.color', v === 'auto' ? 'auto' : '#000000')}
      options={[{value: 'auto', label: 'Couleur du texte', title: 'Sinon noir, si le contraste avec le papier est insuffisant'}, {value: 'custom', label: 'Noir'}]} />
    <p class="sublbl">Fond du code</p>
    <Segmented id="qr-bg" label="Fond du code" value={Q.bg === 'auto' ? 'auto' : Q.bg.toLowerCase() === '#ffffff' ? 'white' : 'custom'}
      onChange={v => setField('qr.bg', v === 'auto' ? 'auto' : v === 'white' ? '#ffffff' : (Q.bg === 'auto' || Q.bg.toLowerCase() === '#ffffff' ? '#f4e9c8' : Q.bg))}
      options={[{value: 'auto', label: 'Papier', title: 'La couleur du papier de l\'affiche'}, {value: 'white', label: 'Blanc'}, {value: 'custom', label: 'Autre'}]} />
    {Q.bg !== 'auto' && Q.bg.toLowerCase() !== '#ffffff' && <>
      <div class="swatches" id="qr-bg-theme" role="group" aria-label="Couleurs du thème">
        {themeColors().map(([hex, name]) => <button type="button" key={hex} data-v={hex} title={name} aria-label={`Fond : ${name}`} aria-pressed={hex.toLowerCase() === Q.bg.toLowerCase()}
          class={'sw' + (hex.toLowerCase() === Q.bg.toLowerCase() ? ' on' : '')} style={{background: hex}} onClick={() => setField('qr.bg', hex)} />)}
      </div>
      <ColorField id="qr-bg-color" label="Autre couleur" value={Q.bg} onChange={v => setField('qr.bg', v)} />
    </>}
    {Q.bg !== 'auto' && lum(Q.bg) < 0.3 && <p class="hint">Fond sombre : le code est clair sur fond sombre, et certains lecteurs ne le lisent pas. Un fond clair est plus sûr.</p>}
    {code && <ul class="qr-read" id="qr-read" aria-label="Lisible à l'impression">
      {read.map(r => <li key={r.format} class={r.ok ? 'ok' : 'warn'}>{r.ok ? '✓' : '⚠'} {r.label} : module de {r.moduleMm.toFixed(2).replace('.', ',')} mm{r.why === 'dense' ? ' — trop fin, agrandissez le code ou raccourcissez le contenu' : r.why === 'large' ? ' — trop grand pour ce format' : ''}</li>)}
    </ul>}
    {bad.length === 0 && code && <p class="hint">Lisible à l'impression sur tous les formats.</p>}
    {inSeries && <div class="row end"><button type="button" class="lnk" id="btn-qr-series" onClick={applyQrToSeries}>Appliquer à toute la Série</button></div>}
    {Q.content && <div class="row end"><button type="button" class="lnk" id="btn-qr-clear" onClick={() => { setField('qr.content', ''); setField('qr.caption', ''); }}>Retirer le code</button></div>}
    </Fold>
    <Fold id="sound-wave" title="Onde sonore" defaultOpen current={doc.wave.bars ? 'oui' : undefined}><WavePanel /></Fold>
  </>;
}
