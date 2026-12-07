/* City Map Studio — « Décrire en mots » (#142) : le prompt que l'application rédige. Fonction pure (sans DOM, testée sous Node), 6 Ko au plus.
 * Il contient la demande et l'état utile de l'affiche (le style seul : ni lieu, ni titre, ni noms, ni date, ni dédicace ne quittent l'appareil,
 * décision du 30/11/2026), le vocabulaire permis tiré du catalogue (mêmes règles que la lecture : describe-rules.ts) et le contrat de réponse :
 * un seul bloc JSON, jusqu'à trois propositions, chacune avec `title`, `explanation` et `changes` (chemins pointés → valeurs). */
import {COLOR_LABELS, THEMES} from '../content/config.js';
import type {PosterDoc} from '../core/doc/schema.js';
import {getPath} from '../core/path.js';
import {AMBIANCE_PATH, EFFECT_NAMES, LAYER_NAMES, ORNAMENT_NAMES, RULES, TEXT_MAX, appliesTo, leafOf, offered, valueList, type Chosen, type Leaf, type Rule} from './describe-rules.js';

/** Taille maximale du prompt (octets UTF-8) et de la demande (caractères) */
export const PROMPT_MAX_BYTES = 25 * 1024, REQUEST_MAX = 400, SUBJECT_MAX = 120;
/** Ce que l'utilisateur ajoute à la demande : familles facultatives cochées et sujet (texte libre, seulement s'il l'écrit) */
export type DescribeMode = 'direct' | 'options' | 'guided';
export interface DescribeOptions extends Chosen { subject?: string; /** Déroulement : réponse directe, l'IA propose 3 options après avoir proposé des directions, ou l'IA guide par des questions (défaut : direct) */ mode?: DescribeMode }
/** Ce que l'IA doit savoir du type d'affiche qu'elle retouche */
const KIND_HELP: Record<PosterDoc['kind'], string> = {
  map: "Affiche cartographique : une carte stylisée du lieu (rues, eau, parcs, bâtiments, repère) mise en page par un gabarit, avec un titre, un sous-titre, une dédicace, des noms, une date et des coordonnées. Tout se règle par le style : palette, papier, polices, tracé de la carte, repère, effets, ornements, tailles de texte.",
  illustration: "Affiche illustrée : une image importée par l'utilisateur couvre toute l'affiche (pas de carte) ; le titre, le sous-titre, la dédicace, les noms et la date sont posés par-dessus. Tu règles l'aspect des textes, le papier et la dorure.",
  'map-illustration': "Carte + illustration : la carte stylisée du lieu et l'image importée par l'utilisateur se partagent l'affiche selon une composition (médaillon, vignette, haut / bas, côte à côte, fondu), avec un titre, un sous-titre, une dédicace, des noms, une date. Tu règles le style de la carte, des textes, du papier"
    + " et, si le vocabulaire le permet, la composition et les retouches de l'image."};
const KIND_NAMES: Record<PosterDoc['kind'], string> = {map: 'carte', illustration: 'illustration seule', 'map-illustration': 'carte + illustration'};

const fmt = (n: number) => String(n).replace('.', ',');
/** Une liste de valeurs : « clé (Nom) | clé (Nom) » ; le nom n'est répété que s'il apporte quelque chose */
const list = (path: string) => valueList(path).map(([k, n]) => k === n.toLowerCase() ? k : `${k || '""'} (${n})`).join(' | ');
const rangeOf = (path: string) => { const l = leafOf(path) as Extract<Leaf, {t: 'num'}> | null; return l ? `${fmt(l.min)} à ${fmt(l.max)}` : ''; };

/** Vocabulaire permis pour un type d'affiche : une ligne par famille de réglages */
function vocabulary(kind: PosterDoc['kind'], chosen: Chosen = {}, landscape = false): string[] {
  const has = (p: string) => RULES.some(r => r.path === p && appliesTo(r, kind));
  const L: string[] = [];
  if (kind !== 'illustration') L.push(`${AMBIANCE_PATH} (raccourci : pose d'un coup un style complet — thème, polices, repère, papier, effets, ornements ; les réglages écrits ensuite dans la même proposition l'emportent) : ${list(AMBIANCE_PATH)}`);
  if (has('style.theme')) L.push(`style.theme (palette complète de 12 couleurs : papier, terre, eau, parcs, bâtiments, rues, texte, cadre, repère ; les couleurs suivent le thème) : ${list('style.theme')}`);
  if (has('style.colors.paper')) L.push(`style.colors.<${Object.keys(COLOR_LABELS).join('|')}> : "#rrggbb"   (couleur précise d'un élément, écrit après le thème ; paper = fond de l'affiche, land = terre, water = eau, park = parcs, building = bâtiments, roadMajor / roadMinor = grandes et petites rues, path = chemins, rail = voies ferrées, text = textes, frame = cadre, marker = repère ; garde un texte lisible sur le papier)`);
  if (has('style.layout')) L.push(`style.layout (mise en page de la carte : place, forme et cadre de la carte, cartouche de texte) : ${list('style.layout').split(' | ').filter(x => !/^(diptych|sky|frieze) /.test(x)).join(' | ')}`);
  if (has('style.cardFrame.line')) L.push(`style.cardFrame.line (trait autour de la carte ; auto : celui de la mise en page) : ${list('style.cardFrame.line')} · style.cardFrame.width : ${rangeOf('style.cardFrame.width')} (épaisseur, 1 = normal) · style.cardFrame.gap : ${rangeOf('style.cardFrame.gap')} (éloignement de la carte) · style.cardFrame.color : "auto" | "#rrggbb" · style.cardFrame.shadow : true | false (ombre portée de la carte) · style.cardFrame.fade : ${rangeOf('style.cardFrame.fade')} (% du petit côté : fondu des bords de la carte vers le papier, 0 = aucun)`);
  if (has('style.margin')) L.push(`style.margin : ${rangeOf('style.margin')} (marge blanche autour de la carte, en % de l'affiche)`);
  L.push(`style.texture (aspect du papier) : ${list('style.texture')}`, `style.typography.font (police de tous les textes) : ${list('style.typography.font')}`,
    `style.typography.fontTitle (police du titre seul) : "" (même police que le reste) | une police de la liste ci-dessus`, 'style.folds : true | false   (plis d\'une carte dépliée, comme une vraie carte pliée)');
  if (has('style.markerStyle')) L.push(`style.markerStyle (forme du repère posé sur le lieu) : ${list('style.markerStyle')}`,
    `style.markerSize : ${rangeOf('style.markerSize')} (% de la taille d'origine, 100 = normal) · style.markerOpacity : ${rangeOf('style.markerOpacity')} (1 = opaque) · style.markerFill : true | false (repère plein ou en contour)`);
  if (has('style.loupe.on')) L.push(`style.loupe.on (booléen : médaillon agrandi des abords du repère, relié au repère par un filet) · style.loupe.zoom : ${rangeOf('style.loupe.zoom')} (agrandissement) · style.loupe.size : ${rangeOf('style.loupe.size')} (diamètre, % du petit côté de la carte) · style.loupe.pos (place du médaillon) : ${list('style.loupe.pos')} · style.halo.shape (forme du halo du souvenir, avec l'effet « halo ») : "circle" | "heart"`);
  if (has('style.rings.on')) L.push(`style.rings.on (booléen : ondes de distance, cercles concentriques autour du repère, avec leur distance) · style.rings.mode (espacement) : ${list('style.rings.mode')} · style.rings.count : ${rangeOf('style.rings.count')} (nombre d'ondes) · style.rings.step (m, pas fixe) : 100 | 250 | 500 | 1000 | 2000 | 5000 · style.rings.start (m, progressif) : 100 | 250 | 500 | 1000 · style.rings.walk (minutes entre deux ondes) : 5 | 10 | 15 · style.rings.labels : true | false (distances écrites) · style.rings.lblPos (place des distances) : ${list('style.rings.lblPos')} · style.rings.lblAngle : ${rangeOf('style.rings.lblAngle')} (degrés depuis le haut, sens horaire, avec lblPos « angle ») · style.rings.color (couleur des ondes ; « custom » lit style.rings.ink) : ${list('style.rings.color')} · style.rings.ink : "#rrggbb" · style.rings.width : ${rangeOf('style.rings.width')} (épaisseur du trait, 1 = normal) · style.rings.dash : true | false (pointillés) · style.rings.fade (opacité) : ${list('style.rings.fade')} · style.rings.fill (remplissage entre les ondes) : ${list('style.rings.fill')} · style.rings.accent : ${rangeOf('style.rings.accent')} (rang de l'onde mise en valeur, 0 = aucune)`);
  if (has('style.zoneStyle.color')) L.push(`MES AJOUTS (réglages communs des zones teintées et des annotations déjà posées ; tu ne crées ni ne déplaces aucune zone ni annotation) : style.zoneStyle.color (teinte des zones) : ${list('style.zoneStyle.color')} · style.zoneStyle.alpha : ${rangeOf('style.zoneStyle.alpha')} (opacité du remplissage) · style.zoneStyle.outline : true | false (contour) · style.noteStyle.color (couleur des annotations) : ${list('style.noteStyle.color')} · style.noteStyle.size : ${rangeOf('style.noteStyle.size')} (taille, 1 = normal)`);
  if (has('places.route.show')) L.push(`ITINÉRAIRE (celui qui est déjà sur l'affiche ; tu ne le crées ni ne le modifies, seulement son aspect, et places.route.* n'agit que s'il y en a un) : places.route.show : true | false (affiché) · places.route.smooth : true | false (tracé lissé ou droit) · style.routeStyle.color (couleur) : ${list('style.routeStyle.color')} · style.routeStyle.width : ${rangeOf('style.routeStyle.width')} (épaisseur, 1 = normal) · style.routeStyle.dash : true | false (pointillés)`);
  if (has('style.stroke')) L.push(`style.stroke : ${rangeOf('style.stroke')} (épaisseur des rues, 1 = normal) · style.waterScale : ${rangeOf('style.waterScale')} (mise en valeur des cours d'eau, 1 = normal) · style.focusRadius : ${rangeOf('style.focusRadius')} (% autour du repère)`);
  if (has('style.shadow.dir')) L.push(`style.shadow.dir : ${rangeOf('style.shadow.dir')} (direction des ombres portées, en degrés : 0 vers le nord, 90 vers l'est ; avec l'effet « shadows ») · style.shadow.length : ${rangeOf('style.shadow.length')} (longueur des ombres, × la hauteur des bâtiments)`);
  if (has('style.halftone.from')) L.push(`style.halftone.from (avec l'effet « halftone » : la carte se dissout en points de trame depuis) : ${list('style.halftone.from')} · style.halftone.size : ${rangeOf('style.halftone.size')} (taille des points) · style.halftone.reach : ${rangeOf('style.halftone.reach')} (étendue, %)`);
  if (has('style.print')) L.push(`style.print (tirage de la carte entière : cyanotype bleu de Prusse aux traits clairs, néon sur fond de nuit, linogravure en deux tons, taille-douce en tailles gravées ; « none » pour aucun) : ${list('style.print')}`);
  if (has('style.trace.major')) L.push(`style.trace.<major|minor|path> : ${rangeOf('style.trace.major')} (épaisseur des grands axes, des rues de quartier, des chemins, multipliée par style.stroke ; 1 = normal ; hiérarchie marquée : grands axes forts, rues fines) · style.trace.density (voies affichées, de toutes aux seuls grands axes) : ${list('style.trace.density')} · style.trace.cap (bout du trait des rues) : ${list('style.trace.cap')} · style.trace.bridges (booléen : ponts soulignés de deux filets) · style.trace.tunnels (tunnels des rues, du métro et du tramway) : ${list('style.trace.tunnels')} · style.coast.width : ${rangeOf('style.coast.width')} (trait le long des rives, 0 = sans) · style.coast.double (booléen : second filet côté rive) · style.mapLabels.<quarters|water|streets> (booléens : noms des quartiers, de l'eau, des grandes rues écrits sur la carte) · style.mapLabels.size : ${rangeOf('style.mapLabels.size')} (1 = normal) · style.overflow.water (booléen : l'eau continue sur le passe-partout et s'efface) · style.overflow.reach : ${rangeOf('style.overflow.reach')} (% de la largeur du cadre) · style.overflow.marker (booléen : le repère dépasse du cadre)`);
  const bools = (p: string, names: Record<string, string>, what: string) => `${p}.<${Object.entries(names).map(([k, n]) => `${k} (${n})`).join(', ')}> : true | false   (${what})`;
  if (kind === 'illustration') L.push('style.effects.foil : true | false   (dorure des textes)');
  else L.push(bools('style.effects', EFFECT_NAMES, 'effets de tracé : style graphique de la carte, plusieurs possibles, à doser'), bools('style.ornaments', ORNAMENT_NAMES, 'ornements'), bools('style.layers', LAYER_NAMES, 'calques affichés'),
    `style.layerTone.<water|parks|buildings|rail> : ${rangeOf('style.layerTone.water')} (intensité du calque : 1 = sa couleur, moins = fondu dans la terre, pour une carte plus douce)`);
  L.push(`style.typography.textScaleAll : ${rangeOf('style.typography.textScaleAll')} (% de tous les textes à la fois, 100 = normal)`,
    `style.typography.textScale.<title|subtitle|dedication|coords|names|date> : ${rangeOf('style.typography.textScale.title')} (% de la taille d'une ligne : titre, sous-titre, dédicace, coordonnées, noms, date ; 100 = normal)`,
    `texts.subtitle, texts.dedication : texte de ${TEXT_MAX} caractères au plus, seulement si la demande en donne ou en réclame un`);
  L.push(...optional(kind, chosen, landscape));
  return L;
}

/** Précisions de lecture des réglages facultatifs */
const HINT: Record<string, string> = {
  'illustration.mix.compo': 'comment la carte et l\'image se partagent l\'affiche — médaillon : image pleine page, carte dans une forme ; vignette : carte pleine page encadrée, image dans une petite forme ; stacked : image en haut, carte en bas ; fade : carte pleine page qui se fond dans l\'image',
  'illustration.mix.shape': 'médaillon seulement', 'illustration.mix.vshape': 'forme de l\'image ; vignette seulement',
  'illustration.mix.pos': 'hauteur sur l\'image ; médaillon seulement ; remplacée par px et py si ceux-ci sont donnés',
  'illustration.mix.split': 'part de l\'affiche prise par l\'image ; haut / bas seulement ; remplacée par cut si cut est donné',
  'illustration.mix.size': '% de la taille d\'origine, 100 = normale ; médaillon et vignette', 'illustration.mix.px': 'libre ; 0 = collée à gauche, 50 = centrée, 100 = collée à droite ; médaillon et vignette',
  'illustration.mix.py': 'libre ; 0 = en haut, 100 = en bas ; médaillon et vignette', 'illustration.mix.cut': 'limite entre image et carte, en % de l\'affiche : hauteur (haut / bas, fondu) ou largeur (côte à côte)',
  'illustration.mix.swap': 'true = la carte devient le fond et l\'image entre dans la forme (médaillon, vignette), ou les deux zones permutent (haut / bas, côte à côte, fondu)',
  'illustration.zoom': '% ; 100 = image entière, plus = rapprochée', 'illustration.bright': '0 = inchangé, négatif = plus sombre, positif = plus clair', 'illustration.contrast': '0 = inchangé, positif = plus contrasté',
  'illustration.satur': '0 = inchangé, négatif = vers le gris, positif = couleurs plus vives', 'illustration.vintage': 'teinte et usure d\'une image ancienne',
  'illustration.grain': 'grain de pellicule', 'illustration.paper': 'papier jauni sur l\'image', 'illustration.flat': 'couleurs réduites en aplats, style affiche',
  'style.typography.illusText.style': 'auto = choix de l\'application, vintage = lettres façon affiche ancienne, font = police choisie plus haut',
  'style.typography.illusText.color': '"auto" = lettres choisies par l\'application', 'style.typography.illusText.shadow': '"auto" = ombre choisie par l\'application, "" = aucune ombre', 'style.typography.illusText.outline': '"" = aucun contour',
  'style.typography.illusText.off': 'distance de l\'ombre, en points', 'style.typography.illusText.plate.line': 'trait du cartouche ou du bandeau derrière le texte', 'style.typography.illusText.plate.fill': '"auto" = couleur du papier',
  'style.typography.illusText.plate.alpha': '0 = fond transparent, 1 = opaque', 'style.typography.illusText.plate.w': 'épaisseur du trait des plaques, 1 = normal'};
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
    const hint = (r.path === 'illustration.mix.compo' && landscape ? HINT[r.path].replace('fade :', 'side-by-side : image à gauche, carte à droite ; fade :') : HINT[r.path]) ?? (/illusText\.(mix\.|map\.)?pos$/.test(r.path) ? 'où le titre se place sur l\'affiche ; le pied de page suit' : /deco\.title$/.test(r.path) ? 'habillage du titre' : /deco\.foot$/.test(r.path) ? 'habillage de la ligne du bas' : /ftpl$/.test(r.path) ? 'présentation des lignes du bas (noms, date, coordonnées)' : '');
    out.push(`${r.path} : ${values(r)}   (${r.label}${hint ? ' : ' + hint : ''})`);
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
  const subject = cleanSubject(o.subject) ? ' et le sujet' : '';
  const step1 = '1. Propose-moi 3 directions d\'allure d\'après la demande' + subject + ', une ou deux phrases chacune (ambiance, couleurs, polices, matière), et demande-moi d\'en choisir une ou d\'en combiner deux.';
  if (o.mode === 'options') return ['DÉROULEMENT (une étape à la fois ; ne réponds en JSON qu\'à l\'étape 2) :', step1,
    '2. Sans me poser d\'autre question, décide toi-même des détails et réponds par le seul bloc JSON décrit à la fin de ce message : 3 propositions qui déclinent la direction choisie (par exemple une sobre, une intermédiaire, une audacieuse). Je les comparerai dans l\'application et j\'en adopterai une.',
    '3. Si je demande ensuite un ajustement, renvoie un nouveau bloc JSON complet (toutes les valeurs à changer, pas seulement la différence).'];
  const q = ['ambiance (claire/sombre, chaude/froide) et palette (3 palettes nommées)', 'papier et polices (sobre, ornée, manuscrite)'];
  if (kind !== 'illustration') q.push('densité de la carte (effets, calques, ornements)');
  if (o.compo && kind === 'map-illustration') q.push('composition (forme, taille, position, échange)');
  if (o.retouch && kind !== 'map') q.push('retouches de l\'image (douce ou contrastée, vieillie, grain)');
  if (o.text) q.push('style des textes (couleur, ombre, plaques, titre)');
  q.push('textes à changer (sous-titre, dédicace) et ce qu\'il faut garder tel quel');
  return ['DÉROULEMENT GUIDÉ (une étape à la fois ; ne réponds en JSON qu\'à l\'étape 4) :', step1,
    '2. Pose-moi en une seule fois tes questions numérotées, avec 2 ou 3 réponses possibles chacune (a, b, c) pour que je réponde en quelques mots. Thèmes à couvrir : ' + q.join(' ; ') + '. Saute celles que la demande ou mon choix tranchent déjà.',
    '3. Résume en quelques lignes, en langage simple, ce que tu vas changer, et attends ma validation (« oui », ou ce que je veux corriger).',
    '4. Réponds alors par le seul bloc JSON décrit à la fin de ce message, sans texte autour.',
    '5. Si je demande ensuite un ajustement, renvoie un nouveau bloc JSON complet (toutes les valeurs à changer, pas seulement la différence).'];
}

/** Prompt complet pour la demande `request` (vide : le prompt est vide) */
export function buildDescribePrompt(doc: PosterDoc, request: string, opts: DescribeOptions = {}): string {
  const ask = cleanRequest(request), subject = cleanSubject(opts.subject); if (!ask) return '';
  const first = doc.kind !== 'illustration' ? 'style.theme' : 'style.texture', second = doc.kind !== 'illustration' ? 'style.effects.glow' : 'style.effects.foil';
  return [
    "Tu es directeur artistique pour une application d'affiches cartographiques « souvenir ». Retouche le STYLE de l'affiche pour qu'elle réponde à la demande.",
    '',
    `CONTEXTE : ${KIND_HELP[doc.kind]} L'utilisateur ne voit que le résultat : choisis des réglages qui se voient et qui vont ensemble.`,
    '',
    `DEMANDE : « ${ask} »`,
    ...(subject ? [`SUJET (donné par l'utilisateur ; pour choisir l'allure, pas à recopier) : « ${subject} »`] : []),
    '',
    `AFFICHE ACTUELLE (${doc.output.format}, ${doc.output.orientation === 'landscape' ? 'paysage' : 'portrait'}) : valeurs actuelles (couleurs du thème et tailles à 100 % omises)`,
    JSON.stringify(state(doc, opts)),
    '',
    ...(opts.mode === 'options' || opts.mode === 'guided' ? [...dialogue(doc.kind, opts), ''] : []),
    'VOCABULAIRE PERMIS (écris la clé, pas le nom entre parenthèses ; rien d\'autre n\'est accepté) :',
    ...vocabulary(doc.kind, opts, doc.output.orientation === 'landscape'),
    '',
    'RÈGLES',
    '- Propose de 1 à 3 variantes réellement différentes par leur intention (par exemple une sobre, une audacieuse, une intermédiaire) ; chacune ne change que ce qu\'il faut (quelques réglages, pas tous) et reste cohérente : thème, papier, polices et effets qui vont ensemble.',
    '- Écris les changements sous « changes » : chemin pointé → valeur, exactement comme ci-dessus ; booléens et nombres sans guillemets, nombres dans leurs bornes, couleurs en #rrggbb (six chiffres), listes avec la clé (avant la parenthèse).',
    '- Pars de l\'AFFICHE ACTUELLE : ne répète pas une valeur déjà en place ; ce que tu ne cites pas reste tel quel. Un thème ou une ambiance remplace les couleurs et réglages qu\'il pose : cite-les avant tes ajustements fins.',
    '- Garde le texte lisible : fort contraste entre le texte et le papier, tailles de texte raisonnables (rarement sous 60 % ni au-dessus de 160 %).',
    '- Si la demande est vague, choisis l\'interprétation la plus sensible et dis-la dans « explanation ».',
    '- Ne change ni le lieu, ni le titre, ni les noms, ni la date ; garde tous les textes tels quels, sauf si la demande en réclame de nouveaux.',
    '- Pas de commentaire dans le JSON. Un chemin ou une valeur hors vocabulaire est ignoré(e) par l\'application.',
    '- « title » : un nom court et parlant ; « explanation » : une ou deux phrases qui disent l\'intention et les choix principaux, dans la langue de la demande (français ou anglais).',
    '',
    opts.mode === 'guided' ? 'RÉPONSE FINALE (étape 4) : un seul bloc JSON, sans rien avant ni après :' : opts.mode === 'options' ? 'RÉPONSE (étape 2) : un seul bloc JSON, sans rien avant ni après :' : 'RÉPONSE : un seul bloc JSON, sans rien avant ni après :',
    `{"proposals":[{"title":"Nuit dorée","explanation":"Palette sombre et lueur chaude, pour une ambiance de soirée.","changes":{"${first}":${first === 'style.theme' ? '"night"' : '"grain"'},"${second}":true}},{"title":"Sobre et clair","explanation":"Même idée en plus discret.","changes":{"style.typography.textScaleAll":90}}]}`,
  ].join('\n');
}

/** Octets UTF-8 d'un texte */
export const byteLength = (s: string): number => new TextEncoder().encode(s).length;
