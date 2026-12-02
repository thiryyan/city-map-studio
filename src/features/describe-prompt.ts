/* City Map Studio — « Décrire en mots » (#142) : le prompt que l'application rédige. Fonction pure (sans DOM, testée sous Node), 6 Ko au plus.
 * Il contient la demande et l'état utile de l'affiche (le style seul : ni lieu, ni titre, ni noms, ni date, ni dédicace ne quittent l'appareil,
 * décision du 30/11/2026), le vocabulaire permis tiré du catalogue (mêmes règles que la lecture : describe-rules.ts) et le contrat de réponse :
 * un seul bloc JSON, jusqu'à trois propositions, chacune avec `title`, `explanation` et `changes` (chemins pointés → valeurs). */
import {COLOR_LABELS, THEMES} from '../content/config.js';
import type {PosterDoc} from '../core/doc/schema.js';
import {getPath} from '../core/path.js';
import {AMBIANCE_PATH, EFFECT_NAMES, LAYER_NAMES, ORNAMENT_NAMES, RULES, TEXT_MAX, appliesTo, leafOf, valueList, type Leaf} from './describe-rules.js';

/** Taille maximale du prompt (octets UTF-8) et de la demande (caractères) */
export const PROMPT_MAX_BYTES = 6 * 1024, REQUEST_MAX = 400;
const KIND_NAMES: Record<PosterDoc['kind'], string> = {map: 'carte', illustration: 'illustration seule', 'map-illustration': 'carte + illustration'};

const fmt = (n: number) => String(n).replace('.', ',');
/** Une liste de valeurs : « clé (Nom) | clé (Nom) » ; le nom n'est répété que s'il apporte quelque chose */
const list = (path: string) => valueList(path).map(([k, n]) => k === n.toLowerCase() ? k : `${k || '""'} (${n})`).join(' | ');
const rangeOf = (path: string) => { const l = leafOf(path) as Extract<Leaf, {t: 'num'}> | null; return l ? `${fmt(l.min)} à ${fmt(l.max)}` : ''; };

/** Vocabulaire permis pour un type d'affiche : une ligne par famille de réglages */
function vocabulary(kind: PosterDoc['kind']): string[] {
  const has = (p: string) => RULES.some(r => r.path === p && appliesTo(r, kind));
  const L: string[] = [];
  if (kind !== 'illustration') L.push(`${AMBIANCE_PATH} (raccourci : thème, polices, repère, papier, effets) : ${list(AMBIANCE_PATH)}`);
  if (has('style.theme')) L.push(`style.theme (les couleurs suivent) : ${list('style.theme')}`);
  if (has('style.colors.paper')) L.push(`style.colors.<${Object.keys(COLOR_LABELS).join('|')}> : "#rrggbb"   (écrase le thème ; texte lisible sur le papier)`);
  if (has('style.layout')) L.push(`style.layout : ${list('style.layout').split(' | ').filter(x => !/^(diptych|sky|frieze) /.test(x)).join(' | ')}`);
  if (has('style.margin')) L.push(`style.margin : ${rangeOf('style.margin')} (en % de l'affiche)`);
  L.push(`style.texture : ${list('style.texture')}`, `style.typography.font : ${list('style.typography.font')}`,
    `style.typography.fontTitle : "" (même police) | une police de la liste ci-dessus`, 'style.folds : true | false   (plis d\'une carte dépliée)');
  if (has('style.markerStyle')) L.push(`style.markerStyle : ${list('style.markerStyle')}`,
    `style.markerSize : ${rangeOf('style.markerSize')} (en %) · style.markerOpacity : ${rangeOf('style.markerOpacity')} · style.markerFill : true | false`);
  if (has('style.stroke')) L.push(`style.stroke : ${rangeOf('style.stroke')} (épaisseur des rues) · style.waterScale : ${rangeOf('style.waterScale')} (eau) · style.focusRadius : ${rangeOf('style.focusRadius')} (% autour du repère)`);
  const bools = (p: string, names: Record<string, string>, what: string) => `${p}.<${Object.entries(names).map(([k, n]) => `${k} (${n})`).join(', ')}> : true | false   (${what})`;
  if (kind === 'illustration') L.push('style.effects.foil : true | false   (dorure des textes)');
  else L.push(bools('style.effects', EFFECT_NAMES, 'effets'), bools('style.ornaments', ORNAMENT_NAMES, 'ornements'), bools('style.layers', LAYER_NAMES, 'calques affichés'));
  L.push(`style.typography.textScaleAll : ${rangeOf('style.typography.textScaleAll')} (% de tous les textes)`,
    `style.typography.textScale.<title|subtitle|dedication|coords|names|date> : ${rangeOf('style.typography.textScale.title')} (%)`,
    `texts.subtitle, texts.dedication : texte de ${TEXT_MAX} caractères au plus, seulement si la demande en donne ou en réclame un`);
  return L;
}

/** État utile de l'affiche : valeurs actuelles des réglages permis, aux mêmes chemins que la réponse (le style seul). Les couleurs ne sont citées
 *  que si elles s'écartent du thème, les tailles de ligne que si elles s'écartent de 100 % : le thème et les valeurs par défaut disent le reste. */
function state(doc: PosterDoc): Record<string, unknown> {
  const o: Record<string, unknown> = {type: KIND_NAMES[doc.kind]}, theme = THEMES[doc.style.theme]?.c as unknown as Record<string, string> | undefined;
  for (const r of RULES) {
    if (!appliesTo(r, doc.kind) || r.path.startsWith('texts.')) continue;
    const val = getPath(doc, r.path);
    if (r.group === 'colors' && theme && theme[r.path.split('.').pop()!] === val) continue;
    if (r.path.includes('textScale.') && val === 100) continue;
    o[r.path] = val;
  }
  return o;
}

/** La demande nettoyée : espaces repliés, guillemets droits, REQUEST_MAX caractères au plus */
export const cleanRequest = (s: string): string => s.replace(/\s+/g, ' ').trim().slice(0, REQUEST_MAX);

/** Prompt complet pour la demande `request` (vide : le prompt est vide) */
export function buildDescribePrompt(doc: PosterDoc, request: string): string {
  const ask = cleanRequest(request); if (!ask) return '';
  const first = doc.kind !== 'illustration' ? 'style.theme' : 'style.texture', second = doc.kind !== 'illustration' ? 'style.effects.glow' : 'style.effects.foil';
  return [
    "Tu es directeur artistique pour une application d'affiches cartographiques « souvenir ». Retouche le STYLE de l'affiche pour qu'elle réponde à la demande.",
    '',
    `DEMANDE : « ${ask} »`,
    '',
    `AFFICHE ACTUELLE (${doc.output.format}, ${doc.output.orientation === 'landscape' ? 'paysage' : 'portrait'}) : valeurs actuelles (couleurs du thème, et tailles à 100 %, non répétées)`,
    JSON.stringify(state(doc)),
    '',
    'VOCABULAIRE PERMIS (écris la clé, pas le nom entre parenthèses ; rien d\'autre n\'est accepté) :',
    ...vocabulary(doc.kind),
    '',
    'RÈGLES',
    '- Propose de 1 à 3 variantes réellement différentes ; chacune ne change que ce qu\'il faut (quelques réglages, pas tous).',
    '- Écris les changements sous « changes » : chemin pointé → valeur, exactement comme ci-dessus ; booléens et nombres sans guillemets.',
    '- Ne change ni le lieu, ni le titre, ni les noms, ni la date ; garde tous les textes tels quels, sauf si la demande en réclame de nouveaux.',
    '- Pas de commentaire dans le JSON. Un chemin ou une valeur hors vocabulaire est ignoré(e) par l\'application.',
    '- « explanation » : une ou deux phrases, dans la langue de la demande (français ou anglais).',
    '',
    'RÉPONSE : un seul bloc JSON, sans rien avant ni après :',
    `{"proposals":[{"title":"Nom court","explanation":"Pourquoi ce style.","changes":{"${first}":${first === 'style.theme' ? '"night"' : '"grain"'},"${second}":true}}]}`,
  ].join('\n');
}

/** Octets UTF-8 d'un texte */
export const byteLength = (s: string): number => new TextEncoder().encode(s).length;
