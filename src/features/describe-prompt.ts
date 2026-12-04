/* City Map Studio — « Décrire en mots » (#142) : le prompt que l'application rédige. Fonction pure (sans DOM, testée sous Node), 6 Ko au plus.
 * Il contient la demande et l'état utile de l'affiche (le style seul : ni lieu, ni titre, ni noms, ni date, ni dédicace ne quittent l'appareil,
 * décision du 30/11/2026), le vocabulaire permis tiré du catalogue (mêmes règles que la lecture : describe-rules.ts) et le contrat de réponse :
 * un seul bloc JSON, jusqu'à trois propositions, chacune avec `title`, `explanation` et `changes` (chemins pointés → valeurs). */
import {COLOR_LABELS, THEMES} from '../content/config.js';
import type {PosterDoc} from '../core/doc/schema.js';
import {getPath} from '../core/path.js';
import {AMBIANCE_PATH, EFFECT_NAMES, LAYER_NAMES, ORNAMENT_NAMES, RULES, TEXT_MAX, appliesTo, leafOf, offered, valueList, type Chosen, type Leaf, type Rule} from './describe-rules.js';

/** Taille maximale du prompt (octets UTF-8) et de la demande (caractères) */
export const PROMPT_MAX_BYTES = 10 * 1024, REQUEST_MAX = 400, SUBJECT_MAX = 120;
/** Ce que l'utilisateur ajoute à la demande : familles facultatives cochées et sujet (texte libre, seulement s'il l'écrit) */
export interface DescribeOptions extends Chosen { subject?: string; /** L'IA dialogue d'abord (propositions, questions, validation) avant de répondre en JSON, comme le prompt d'illustration */ ask?: boolean }
const KIND_NAMES: Record<PosterDoc['kind'], string> = {map: 'carte', illustration: 'illustration seule', 'map-illustration': 'carte + illustration'};

const fmt = (n: number) => String(n).replace('.', ',');
/** Une liste de valeurs : « clé (Nom) | clé (Nom) » ; le nom n'est répété que s'il apporte quelque chose */
/** Valeurs dont la clé anglaise se comprend seule : pas de nom français (le prompt reste court ; le rapport de l'application, lui, les nomme) */
const BARE = /illusText(\.mix|\.map)?\.(pos|deco\.(title|foot)|ftpl)$|mix\.v?shape$/;
const list = (path: string) => valueList(path).map(([k, n]) => BARE.test(path) || k === n.toLowerCase() ? k : `${k || '""'} (${n})`).join(' | ');
const rangeOf = (path: string) => { const l = leafOf(path) as Extract<Leaf, {t: 'num'}> | null; return l ? `${fmt(l.min)} à ${fmt(l.max)}` : ''; };

/** Vocabulaire permis pour un type d'affiche : une ligne par famille de réglages */
function vocabulary(kind: PosterDoc['kind'], chosen: Chosen = {}, landscape = false): string[] {
  const has = (p: string) => RULES.some(r => r.path === p && appliesTo(r, kind));
  const L: string[] = [];
  if (kind !== 'illustration') L.push(`${AMBIANCE_PATH} (raccourci) : ${list(AMBIANCE_PATH)}`);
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
  L.push(...optional(kind, chosen, landscape));
  return L;
}

/** Précisions de lecture des réglages facultatifs */
const HINT: Record<string, string> = {
  'illustration.mix.shape': 'médaillon', 'illustration.mix.vshape': 'vignette', 'illustration.mix.pos': 'hauteur du médaillon', 'illustration.mix.split': 'haut / bas',
  'illustration.mix.size': '%', 'illustration.mix.px': '0 gauche, 100 droite', 'illustration.mix.py': '0 haut, 100 bas',
  'illustration.mix.cut': '% ; jonction haut / bas, côte à côte, fondu', 'illustration.mix.swap': 'échange carte et illustration',
  'illustration.zoom': '%', 'illustration.bright': '0 = inchangé', 'illustration.contrast': '0 = inchangé', 'illustration.satur': '0 = inchangé',
  'style.typography.illusText.color': '"auto" = lettres choisies par l\'application', 'style.typography.illusText.shadow': '"auto", "" = aucune', 'style.typography.illusText.outline': '"" = aucun',
  'style.typography.illusText.plate.fill': '"auto" = couleur du papier', 'style.typography.illusText.off': 'décalage en points'};
/** Une ligne par réglage facultatif coché : « chemin : valeurs   (nom ; précision) » */
function optional(kind: PosterDoc['kind'], chosen: Chosen, landscape: boolean): string[] {
  const out: string[] = [];
  const values = (r: Rule): string => {
    const l = leafOf(r.path); if (!l) return '';
    if (l.t === 'pick') return list(r.path).split(' | ').filter(x => landscape || !x.startsWith('side-by-side')).join(' | ');
    if (l.t === 'bool') return 'true | false';
    if (l.t === 'num') return rangeOf(r.path);
    if (l.t === 'hexor') return `"#rrggbb"${l.extra.map(x => ` | "${x}"`).join('')}`;
    return '"#rrggbb"';
  };
  for (const r of RULES) if (r.opt && offered(r, kind, chosen)) {
    const h = HINT[r.path], more = r.path.includes('illusText.') && /\.(pos|ftpl|deco\.)/.test(r.path) ? r.label : '';
    out.push(`${r.path} : ${values(r)}${r.opt === 'compo' || h || more ? `   (${[r.opt === 'compo' && !h ? r.label : '', h, more].filter(Boolean).join(' ; ')})` : ''}`);
  }
  return out;
}

/** État utile de l'affiche : valeurs actuelles des réglages permis, aux mêmes chemins que la réponse (le style seul). Les couleurs ne sont citées
 *  que si elles s'écartent du thème, les tailles de ligne que si elles s'écartent de 100 % : le thème et les valeurs par défaut disent le reste. */
function state(doc: PosterDoc, chosen: Chosen = {}): Record<string, unknown> {
  const o: Record<string, unknown> = {type: KIND_NAMES[doc.kind]}, theme = THEMES[doc.style.theme]?.c as unknown as Record<string, string> | undefined;
  for (const r of RULES) {
    if (!offered(r, doc.kind, chosen) || r.path.startsWith('texts.')) continue;
    const val = getPath(doc, r.path);
    if (r.group === 'colors' && theme && theme[r.path.split('.').pop()!] === val) continue;
    if (r.path.includes('textScale.') && val === 100) continue;
    o[r.path] = val;
  }
  return o;
}

/** La demande nettoyée : espaces repliés, guillemets droits, REQUEST_MAX caractères au plus */
export const cleanRequest = (s: string): string => s.replace(/\s+/g, ' ').trim().slice(0, REQUEST_MAX);
/** Le sujet nettoyé (facultatif) : une ligne, SUBJECT_MAX caractères au plus */
export const cleanSubject = (s: string | undefined): string => (s ?? '').replace(/\s+/g, ' ').trim().slice(0, SUBJECT_MAX);

/** Déroulement en dialogue (comme le prompt d'illustration, src/features/illustration-prompt.ts) : directions, questions posées en une fois et adaptées
 *  à l'affiche et aux familles cochées, résumé validé, puis seulement le bloc JSON, puis des ajustements */
function dialogue(kind: PosterDoc['kind'], o: DescribeOptions): string[] {
  const q = ['ambiance (claire/sombre, chaude/froide) et palette (3 palettes nommées)', 'papier et polices (sobre, ornée, manuscrite)'];
  if (kind !== 'illustration') q.push('densité de la carte (effets, calques, ornements)');
  if (o.compo && kind === 'map-illustration') q.push('composition (forme, taille, position, échange)');
  if (o.retouch && kind !== 'map') q.push('retouches de l\'image (douce ou contrastée, vieillie, grain)');
  if (o.text) q.push('style des textes (couleur, ombre, plaques, titre)');
  q.push('textes à changer (sous-titre, dédicace) et ce qu\'il faut garder tel quel');
  return ['DÉROULEMENT (une étape à la fois ; ne réponds en JSON qu\'à l\'étape 4) :',
    '1. Propose-moi 3 directions d\'allure d\'après la demande' + (cleanSubject(o.subject) ? ' et le sujet' : '') + ', une phrase chacune, et demande-moi d\'en choisir une ou d\'en combiner deux.',
    '2. Pose-moi en une fois tes questions numérotées, avec 2 ou 3 réponses (a, b, c) : ' + q.join(' ; ') + '. Saute celles déjà tranchées par la demande.',
    '3. Résume ce que tu vas changer et attends ma validation.',
    '4. Réponds alors par le seul bloc JSON ci-dessous.',
    '5. Si je demande un ajustement, renvoie un nouveau bloc JSON complet.'];
}

/** Prompt complet pour la demande `request` (vide : le prompt est vide) */
export function buildDescribePrompt(doc: PosterDoc, request: string, opts: DescribeOptions = {}): string {
  const ask = cleanRequest(request), subject = cleanSubject(opts.subject); if (!ask) return '';
  const first = doc.kind !== 'illustration' ? 'style.theme' : 'style.texture', second = doc.kind !== 'illustration' ? 'style.effects.glow' : 'style.effects.foil';
  return [
    "Tu es directeur artistique pour une application d'affiches cartographiques « souvenir ». Retouche le STYLE de l'affiche pour qu'elle réponde à la demande.",
    '',
    `DEMANDE : « ${ask} »`,
    ...(subject ? [`SUJET (donné par l'utilisateur ; pour choisir l'allure, pas à recopier) : « ${subject} »`] : []),
    '',
    `AFFICHE ACTUELLE (${doc.output.format}, ${doc.output.orientation === 'landscape' ? 'paysage' : 'portrait'}) : valeurs actuelles (couleurs du thème et tailles à 100 % omises)`,
    JSON.stringify(state(doc, opts)),
    '',
    ...(opts.ask ? [...dialogue(doc.kind, opts), ''] : []),
    'VOCABULAIRE PERMIS (écris la clé, pas le nom entre parenthèses ; rien d\'autre n\'est accepté) :',
    ...vocabulary(doc.kind, opts, doc.output.orientation === 'landscape'),
    '',
    'RÈGLES',
    '- Propose de 1 à 3 variantes réellement différentes ; chacune ne change que ce qu\'il faut (quelques réglages, pas tous).',
    '- Écris les changements sous « changes » : chemin pointé → valeur, exactement comme ci-dessus ; booléens et nombres sans guillemets.',
    '- Ne change ni le lieu, ni le titre, ni les noms, ni la date ; garde tous les textes tels quels, sauf si la demande en réclame de nouveaux.',
    '- Pas de commentaire dans le JSON. Un chemin ou une valeur hors vocabulaire est ignoré(e) par l\'application.',
    '- « explanation » : une ou deux phrases, dans la langue de la demande (français ou anglais).',
    '',
    opts.ask ? 'RÉPONSE FINALE (étape 4) : un seul bloc JSON, sans rien avant ni après :' : 'RÉPONSE : un seul bloc JSON, sans rien avant ni après :',
    `{"proposals":[{"title":"Nom court","explanation":"Pourquoi ce style.","changes":{"${first}":${first === 'style.theme' ? '"night"' : '"grain"'},"${second}":true}}]}`,
  ].join('\n');
}

/** Octets UTF-8 d'un texte */
export const byteLength = (s: string): number => new TextEncoder().encode(s).length;
