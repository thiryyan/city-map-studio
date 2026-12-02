/* City Map Studio — Deux essais de plus du scénario « Lancer les essais » (#149, porte 4) : code QR visible après la saisie, et « Décrire en mots »
 * (réponse collée adoptée). Module chargé à la demande par src/features/perf-scenario.ts : hors du démarrage (budget de poids de #139). */
import {perf} from '../core/perf.js';
import {lendState} from '../core/doc/store.js';
import {doc} from '../core/doc/state.js';
import {PASSES, median, type TrialRow} from '../core/perf-report.js';
import {ensureQr} from '../render/qr-hook.js';
import {ensureWave} from '../render/wave-hook.js';
import {ENVELOPE_POINTS, WAVE_RATE, barsOf, envelope} from '../core/wave.js';
import {changed} from '../view/preview.js';
import {adoptProposal} from './describe-adopt.js';
import {parseDescribe} from './describe-parse.js';

/** Réponse d'IA rejouée : une proposition (thème, texture, repère), lue par le même chemin que la réponse collée */
const DESCRIBE_ANSWER = '{"proposals":[{"title":"Diner","explanation":"Palette terracotta, papier kraft.","changes":{"style.theme":"terracotta","style.texture":"kraft","style.markerStyle":"star"}}]}';

/** Ce que le scénario prête aux essais : ses lignes de rapport, son avancement et son annulation */
export interface TrialKit {
  row: (k: string, label: string, budgetText: string, info?: string) => TrialRow;
  say: (text: string) => void; tick: (text: string) => void; skip: (r: TrialRow, why: string) => void;
  cancelled: () => boolean; skipPasses: (n: number) => void; timeout: number;
  nextMeasure: (k: string, ms: number) => Promise<number | null>; pause: (ms: number) => Promise<void>;
}

export async function moreTrials(kit: TrialKit): Promise<void> {
  const {row, say, tick, skip, cancelled, nextMeasure, pause, timeout} = kit;
  // 6. Code QR visible : lien valide saisi → code dessiné sur l'aperçu (module déjà chargé : la première saisie à froid n'est pas jugée)
  const qr = row('qr-visible', 'Code QR visible après la saisie', '≤ 0,4 s');
  await ensureQr();
  for (let p = 0; p < PASSES && !cancelled(); p++) {
    say(`Code QR visible, passage ${p + 1} / ${PASSES}…`);
    await pause(300);
    const wait = nextMeasure('qr-visible', timeout);
    lendState({'qr.kind': 'url', 'qr.content': `https://example.org/essai-${p + 1}`}); perf.forget('qr-visible'); perf.start('qr-visible', 'qr'); changed();
    const ms = await wait;
    qr.passes.push(ms ?? timeout); if (ms === null) qr.info = 'délai dépassé (code non dessiné)'; tick('');
  }
  if (qr.passes.length) perf.add('qr-visible', median(qr.passes), `médiane de ${qr.passes.length} (essais)`);
  lendState({'qr.content': ''}); perf.forget('qr-visible');

  // 6 bis. Onde prête : signal de démonstration de 3 min (8 kHz) → enveloppe, extrait, barres → onde dessinée (le décodage MP3 du navigateur se relève à la main)
  const wv = row('onde-prete', 'Onde prête après le choix du fichier', '≤ 2 s');
  await ensureWave();
  const demo = new Float32Array(180 * WAVE_RATE); for (let i = 0; i < demo.length; i++) demo[i] = Math.sin(i / 37) * (0.3 + 0.7 * Math.abs(Math.sin(i / 9000)));
  for (let p = 0; p < PASSES && !cancelled(); p++) {
    say(`Onde prête, passage ${p + 1} / ${PASSES}…`);
    await pause(300);
    const wait = nextMeasure('onde-prete', timeout); perf.forget('onde-prete'); perf.start('onde-prete', 'onde');
    envelope(demo, ENVELOPE_POINTS); lendState({'wave.n': 80, 'wave.bars': barsOf(demo, 80, 0, 15 * WAVE_RATE)}); changed();
    const ms = await wait; wv.passes.push(ms ?? timeout); if (ms === null) wv.info = 'délai dépassé (onde non dessinée)'; tick('');
  }
  if (wv.passes.length) perf.add('onde-prete', median(wv.passes), `médiane de ${wv.passes.length} (essais)`);
  lendState({'wave.bars': ''}); perf.forget('onde-prete');

  // 7. Décrire en mots : même adoption que « Adopter », affiche de démonstration rétablie entre deux passages
  const dec = row('decrire-adoption', 'Décrire en mots, proposition adoptée', '≤ 0,4 s');
  const base = JSON.parse(JSON.stringify({style: doc.style, texts: doc.texts})) as Record<string, unknown>;
  for (let p = 0; p < PASSES && !cancelled(); p++) {
    say(`Décrire en mots, passage ${p + 1} / ${PASSES}…`);
    await pause(300);
    lendState(JSON.parse(JSON.stringify(base)));
    const parsed = parseDescribe(DESCRIBE_ANSWER, doc);
    if (!parsed.ok || !parsed.proposals.length) { skip(dec, 'réponse de démonstration illisible'); kit.skipPasses(PASSES - p); break; }
    const wait = nextMeasure('decrire-adoption', timeout);
    adoptProposal(parsed.proposals[0], true);
    const ms = await wait; dec.passes.push(ms ?? timeout); if (ms === null) dec.info = 'délai dépassé (aperçu non redessiné)'; tick('');
  }
  if (dec.passes.length) perf.add('decrire-adoption', median(dec.passes), `médiane de ${dec.passes.length} (essais)`);
}
