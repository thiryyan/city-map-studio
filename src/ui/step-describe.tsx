/* City Map Studio — « Décrire en mots » (#142) : le panneau, chargé à la demande (src/ui/describe-fold.tsx).
 * Parcours : (1) l'utilisateur écrit l'allure voulue ; (2) l'application rédige le prompt (src/features/describe-prompt.ts), qu'il copie dans son
 * IA ; (3) il colle la réponse (« Coller la réponse », au toucher, comme pour le GPX et l'image) ; (4) il voit ce qui va changer : avant, puis
 * jusqu'à trois propositions en vignettes (même rendu que la grille des Variantes), avec la liste des changements et des valeurs ignorées ;
 * (5) il adopte une proposition (une étape d'historique, par adoptVariant) ou abandonne. Rien n'est appliqué avant « Adopter ».
 * La réponse reste du texte brut : elle est relue (parseDescribe) à chaque changement de l'affiche, jamais exécutée. */
import {useEffect} from 'preact/hooks';
import {computed, signal} from '@preact/signals';
import {doc, ui} from '../core/doc/state.js';
import {revision} from '../core/doc/store.js';
import {toast} from '../core/dom.js';
import {consent, needConsent} from '../services/consent.js';
import {lookupsOf} from '../features/describe-adds.js';
import {adoptWithAdds, toVariant} from '../features/describe-adopt.js';
import {REQUEST_MAX, SUBJECT_MAX, buildDescribePrompt, cleanRequest, type DescribeMode} from '../features/describe-prompt.js';
import {optionsFor, type Chosen, type Option} from '../features/describe-rules.js';
import {MAX_RESPONSE, parseDescribe, type Proposal} from '../features/describe-parse.js';
import {applyVariant, type Variant} from '../features/variants.js';
import {startThumbs, thumbSize, type GridRun} from '../features/variants-grid.js';
import {holdWorker} from '../view/export-worker.js';
import {describeOpen} from './describe-fold.js';
import {CLIP} from './icons.js';
import {step} from './state.js';
import {GEO_MSG} from './panel-search.js';
import {Thumb} from './step-variants.js';
import {Toggle} from './components/toggle.js';
import {Segmented} from './components/segmented.js';

/** La demande, la réponse collée (texte brut) et ce qu'on en tire */
const request = signal(''), answer = signal(''), draft = signal(''), subject = signal('');
/** Familles facultatives cochées (composition, retouches, style des textes, ondes et loupe, mes ajouts et itinéraire, tracé et effets fins) : rien n'est coché au départ, rien ne quitte la page ; le sujet reste en mémoire */
const chosen = signal<Chosen>({}), mode = signal<DescribeMode>('guided');
const OPT_LABEL: Record<Option, [string, string]> = {compo: ['Composition', 'forme, taille, position, échange carte et illustration'], retouch: ['Retouches de l’illustration', 'luminosité, contraste, saturation, vieillissement, grain'],
  text: ['Style des textes', 'lettres, ombre, plaques, décors, position du titre'], rings: ['Ondes et loupe', 'ondes de distance, médaillon de loupe autour du repère'],
  extras: ['Mes ajouts et itinéraire', 'aspect des zones, des annotations et de l’itinéraire déjà posés'], adds: ['Créer des ajouts', 'zones, mots et flèches posés à un emplacement (haut, bas, gauche, droite, centre…) ou sur un lieu nommé : indiquez la ville dans la demande'],
  trip: ['Créer un itinéraire', 'étapes données par des noms de lieux, reliées en lignes droites'],
  fine: ['Tracé et effets fins', 'rues, eau, rives, noms sur la carte, ombres, trame, halo']};
const result = computed(() => { revision.value; return answer.value.trim() ? parseDescribe(answer.value, doc) : null; });
const prompt = computed(() => { revision.value; return buildDescribePrompt(doc, request.value, {...chosen.value, subject: subject.value, mode: mode.value}); });
/** Vignettes : [avant, proposition 1…] ; `state` : calcul en cours, terminé ou en attente de l'accord aux services de carte */
/** Recherche des lieux en cours à l'adoption : « 2 sur 5 : Café de Flore » (vide au repos) */
const finding = signal('');
const bitmaps = signal<(ImageBitmap | null)[]>([]), state = signal<'idle' | 'loading' | 'done' | 'blocked'>('idle');
let run: GridRun | null = null, runKey = '';

const closeAll = (bms: (ImageBitmap | null)[]) => { for (const b of bms) b?.close(); };
function stopPreview() { run?.cancel(); run = null; runKey = ''; closeAll(bitmaps.peek()); bitmaps.value = []; state.value = 'idle'; }

const before: Variant = {id: 'avant', label: 'Avant', patch: {}, needsOwnMap: false};

/** Lance (ou relance) les vignettes : l'affiche d'abord, puis chaque proposition adoptable */
function startPreview(list: Proposal[]) {
  const vs = [before, ...list.map(toVariant)], key = `${revision.value}:${JSON.stringify(vs.map(v => [v.patch, v.texts, v.illus, v.places]))}`;
  if (key === runKey) return;
  stopPreview();
  if (ui.engine === 'maplibre' && doc.kind !== 'illustration' && !consent) { state.value = 'blocked'; return; }
  const base = JSON.parse(JSON.stringify(doc)), got: (ImageBitmap | null)[] = Array(vs.length).fill(null);
  bitmaps.value = got; state.value = 'loading'; runKey = key;
  const mine = startThumbs(vs.map(v => applyVariant(base, v)), vs.map(v => v.needsOwnMap), base, (i, bm) => { got[i] = bm; bitmaps.value = [...got]; }, 200, 'decrire-vignettes');
  run = mine;
  void mine.done.then(s => { if (run !== mine) { closeAll(got); return; } if (!s.cancelled) state.value = 'done'; }).catch(() => { if (run === mine) state.value = 'idle'; });
}

const canRead = () => !!(window.isSecureContext && navigator.clipboard && typeof navigator.clipboard.readText === 'function');
/** Lit un texte collé : le garde tel quel (coupé à 30 Ko), la lecture le valide */
function take(t: string) { const s = t.slice(0, MAX_RESPONSE + 1024); draft.value = s; answer.value = s; }

async function copyPrompt() {
  const msg = 'Prompt copié : collez-le dans votre IA, puis rapportez la réponse';
  try { await navigator.clipboard.writeText(prompt.value); toast(msg); }
  catch (_) {
    const o = document.getElementById('describe-prompt-out') as HTMLTextAreaElement | null, box = document.getElementById('describe-prompt-box') as HTMLDetailsElement | null;
    if (box) box.open = true; o?.focus(); o?.select(); let ok = false; try { ok = document.execCommand('copy'); } catch (__) { /* refusé */ }
    toast(ok ? msg : 'Copie refusée par le navigateur : le prompt est sélectionné, copiez-le (Ctrl + C)', !ok);
  }
}
async function pasteAnswer() {
  let t: string;
  try { t = await navigator.clipboard.readText(); } catch (_) { toast('Presse-papiers illisible : collez la réponse dans la zone de texte', true); document.getElementById('describe-answer')?.focus(); return; }
  if (!t || !t.trim()) { toast('Presse-papiers vide : copiez d\'abord la réponse de l\'IA', true); return; }
  take(t);
}
async function adopt(p: Proposal) {
  if (p.empty || finding.value) return;
  // Des lieux à chercher : accord réseau d'abord (comme la recherche d'adresse), puis une seule étape d'historique
  const net = !!p.adds && lookupsOf(p.adds).length > 0;   // des emplacements seuls ne cherchent rien : pas d'accord réseau
  if (net && !needConsent(() => void adopt(p))) return;
  if (net) finding.value = 'Recherche des lieux…';
  try {
    const r = await adoptWithAdds(p, (i, n, name) => { finding.value = `Recherche des lieux : ${i} sur ${n} (${name})`; }, () => step.value !== 'look');
    if (!r.applied) { toast('Aucun lieu trouvé : rien n\'a été ajouté, l\'affiche n\'a pas changé', true); finding.value = ''; return; }
    if (p.adds) toast(r.missed.length ? `${r.count} ajout${r.count > 1 ? 's' : ''} posé${r.count > 1 ? 's' : ''} · non ajouté : ${r.missed.join(' ; ')}` : `${r.count} ajout${r.count > 1 ? 's' : ''} posé${r.count > 1 ? 's' : ''} · « Annuler » pour revenir`, !!r.missed.length);
    finding.value = '';
    discard(false);
  } catch (e) {
    finding.value = '';
    const c = (e as CmsError).code;
    if (c === 'ABORTED') return;
    toast((GEO_MSG[c]?.(e as CmsError) ?? 'Recherche indisponible.') + " Rien n'a été changé : vous pouvez réessayer.", true);
  }
}
function discard(announce = true) { answer.value = ''; draft.value = ''; stopPreview(); if (announce) toast('Propositions abandonnées : l\'affiche n\'a pas changé'); }

/** Carte d'une proposition : vignette, titre, explication, changements, valeurs ignorées */
function Card({p, bm, w, h}: {p: Proposal; bm: ImageBitmap | null; w: number; h: number}) {
  return <li class="dcard" id={`describe-prop-${p.index}`} aria-label={`Proposition ${p.index} : ${p.title}`}>
    <div class={'vthumb' + (bm ? ' ready' : '')} aria-hidden="true"><Thumb bm={bm} w={w} h={h} /></div>
    <div class="dbody">
      <h4>{p.title}</h4>
      {p.explanation && <p class="hint">{p.explanation}</p>}
      {p.lines.length > 0 ? <ul class="dlines" aria-label="Ce qui va changer">{p.lines.map((l, i) => <li key={i}>{l}</li>)}</ul>
        : <p class="hint">Rien à changer : tout est déjà ainsi, ou refusé ci-dessous.</p>}
      {p.notes.map((n, i) => <p class="hint warn" key={i}>{n}</p>)}
      {p.ignored.length > 0 && <><p class="sublbl">{p.ignored.length > 1 ? `${p.ignored.length} valeurs ignorées` : '1 valeur ignorée'}</p>
        <ul class="dlines dign" aria-label="Valeurs ignorées">{p.ignored.map((l, i) => <li key={i}>{l}</li>)}</ul></>}
      <button type="button" class="btn" id={`btn-describe-adopt-${p.index}`} disabled={p.empty || !!finding.value} aria-label={`Adopter la proposition ${p.index} : ${p.title}`} onClick={() => void adopt(p)}>Adopter</button>
      {finding.value && <p class="hint" role="status" id="describe-finding">{finding.value}</p>}
    </div>
  </li>;
}

export function DescribePanel() {
  const r = result.value, ask = request.value, text = prompt.value, list = r?.ok ? r.proposals : [], bms = bitmaps.value;
  const active = step.value === 'look' && describeOpen.value, [w, h] = thumbSize(doc, 100), key = JSON.stringify(list.map(p => [p.patch, p.texts, p.illus, p.places, p.adds]));
  useEffect(() => {
    if (!active || !list.length) { stopPreview(); return; }
    holdWorker(true);
    const t = setTimeout(() => startPreview(list), 300);
    return () => { clearTimeout(t); holdWorker(false); };
  }, [active, key, revision.value]);
  useEffect(() => () => stopPreview(), []);
  const adoptable = list.some(p => !p.empty);
  return <>
    <p class="hint">Écrivez l'allure voulue : l'application rédige la demande pour votre IA. Collez sa réponse, voyez ce qui change, puis adoptez ou abandonnez.</p>
    <label class="f" for="describe-request">Votre demande</label>
    <textarea id="describe-request" rows={2} maxLength={REQUEST_MAX} placeholder="Plus chaleureuse, style années 50" value={ask} onInput={e => { request.value = (e.currentTarget as HTMLTextAreaElement).value; }}></textarea>
    <label class="f" for="describe-subject">Sujet de l'affiche <span class="hint">(facultatif)</span></label>
    <input type="text" id="describe-subject" maxLength={SUBJECT_MAX} placeholder="Mariage à Blois, été" value={subject.value} onInput={e => { subject.value = (e.currentTarget as HTMLInputElement).value; }} />
    <p class="hint">Ni lieu, ni titre, ni noms, ni date, ni dédicace ne partent dans le prompt ; le sujet n'y figure que si vous l'écrivez.</p>
    <h3 id="describe-mode-h">Déroulement avec l'IA</h3>
    <Segmented id="describe-mode-seg" label="Déroulement avec l'IA" value={mode.value} onChange={v => { mode.value = v as DescribeMode; }}
      options={[{value: 'guided', label: 'Guidé : ses questions'}, {value: 'options', label: '3 options à choisir'}, {value: 'direct', label: 'Réponse directe'}]} />
    <p class="hint" id="describe-mode-hint">{mode.value === 'guided' ? 'Comme pour le prompt de l\'illustration : l\'IA propose des directions, pose ses questions en une fois, résume, puis ne répond par le bloc JSON qu\'après votre accord.'
      : mode.value === 'options' ? 'L\'IA propose des directions, vous en choisissez une, puis elle décide seule des détails et répond par 3 propositions que vous comparez ici avant d\'en adopter une.'
      : 'L\'IA répond tout de suite par le bloc JSON, sans question.'}</p>
    <div role="group" aria-labelledby="describe-opts-h" id="describe-opts">
      <h3 id="describe-opts-h">L'IA peut aussi régler</h3>
      {optionsFor(doc.kind).map(o => <Toggle key={o} id={`describe-opt-${o}`} label={`${OPT_LABEL[o][0]} (${OPT_LABEL[o][1]})`} checked={!!chosen.value[o]} onChange={v => { chosen.value = {...chosen.value, [o]: v}; }} />)}
    </div>
    <button class="btn wide mt6" type="button" id="btn-describe-copy" disabled={!cleanRequest(ask)} onClick={copyPrompt}>{CLIP}Copier le prompt</button>
    <details class="adv" id="describe-prompt-box">
      <summary><span>Voir le prompt</span></summary>
      <textarea id="describe-prompt-out" class="prompt" rows={8} readOnly spellcheck={false} aria-label="Prompt à copier" value={text}></textarea>
    </details>
    <h3 id="describe-answer-h">La réponse de l'IA</h3>
    <button class="btn wide" type="button" id="btn-describe-paste" hidden={!canRead()} onClick={pasteAnswer}>{CLIP}Coller la réponse</button>
    <textarea id="describe-answer" class="prompt gpxtext mt8" rows={3} spellcheck={false} aria-label="Réponse de l'IA (texte)" placeholder="… ou collez ici la réponse de l'IA"
      value={draft.value} onInput={e => { draft.value = (e.currentTarget as HTMLTextAreaElement).value; }} onPaste={e => { const t = e.clipboardData?.getData('text'); if (t) { e.preventDefault(); take(t); } }}></textarea>
    <button class="btn wide mt6" type="button" id="btn-describe-read" onClick={() => { if (!draft.value.trim()) { toast('Collez d\'abord la réponse de l\'IA', true); document.getElementById('describe-answer')?.focus(); return; } answer.value = draft.value; }}>Lire la réponse</button>
    <div id="describe-report" role="status" aria-live="polite">
      {r && !r.ok && <p class="hint err" id="describe-error">{r.error}</p>}
      {r?.ok && r.notes.map((n, i) => <p class="hint" key={i}>{n}</p>)}
      {r?.ok && !adoptable && <p class="hint" id="describe-none">Aucune proposition ne peut s'appliquer à cette affiche : voyez les valeurs ignorées.</p>}
    </div>
    {list.length > 0 && <div id="describe-proposals">
      <h3 id="describe-prop-h">Ce qui va changer</h3>
      <ul class={'dprop' + (doc.output.orientation === 'landscape' ? ' land' : '')} aria-labelledby="describe-prop-h">
        <li class="dcard dbefore"><div class={'vthumb' + (bms[0] ? ' ready' : '')} aria-hidden="true"><Thumb bm={bms[0] ?? null} w={w} h={h} /></div><div class="dbody"><h4>Avant</h4><p class="hint">Votre affiche telle qu'elle est.</p></div></li>
        {list.map(p => <Card key={p.index} p={p} bm={bms[p.index] ?? null} w={w} h={h} />)}
      </ul>
      {state.value === 'loading' && <p class="hint" role="status">Préparation des vignettes…</p>}
      {state.value === 'blocked' && <p class="hint">Les vignettes avec carte s'affichent après l'accord aux services de carte. <button type="button" class="lnk" onClick={() => needConsent(() => { runKey = ''; startPreview(list); })}>Donner l'accord</button></p>}
      <div class="row end"><button type="button" class="lnk" id="btn-describe-discard" onClick={() => discard()}>Abandonner</button></div>
    </div>}
  </>;
}

/** Façade de test et de mesure */
export const describeState = {finding, request, answer, draft, subject, chosen, mode, result, prompt, state, bitmaps};
