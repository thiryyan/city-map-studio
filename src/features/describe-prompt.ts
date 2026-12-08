/* City Map Studio — « Décrire en mots » (#142) : le prompt que l'application rédige. Fonction pure (sans DOM, testée sous Node), 6 Ko au plus.
 * Il contient la demande et l'état utile de l'affiche (le style seul : ni lieu, ni titre, ni noms, ni date, ni dédicace ne quittent l'appareil,
 * décision du 30/11/2026), le vocabulaire permis tiré du catalogue (mêmes règles que la lecture : describe-rules.ts) et le contrat de réponse :
 * un seul bloc JSON, jusqu'à trois propositions, chacune avec `title`, `explanation` et `changes` (chemins pointés → valeurs). */
import {COLOR_LABELS, THEMES} from '../content/config.js';
import {NOTES_MAX, NOTE_COLORS, NOTE_TEXT_MAX, ZONES_MAX, ZONE_COLORS, ZONE_TREATMENTS} from '../content/enums.js';
import {ADD_STEPS_MAX, MARKER, POSITIONS} from './describe-adds.js';
import type {PosterDoc} from '../core/doc/schema.js';
import {getPath} from '../core/path.js';
import {AMBIANCE_PATH, EFFECT_NAMES, LAYER_NAMES, ORNAMENT_NAMES, RULES, TEXT_MAX, appliesTo, leafOf, offered, valueList, type Chosen, type Leaf, type Rule} from './describe-rules.js';

/** Taille maximale du prompt (octets UTF-8) et de la demande (caractères) */
export const PROMPT_MAX_BYTES = 28 * 1024, REQUEST_MAX = 400, SUBJECT_MAX = 120;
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
  if (has('style.print')) L.push(`style.print (tirage de la carte entière : cyanotype bleu de Prusse aux traits clairs, néon sur fond de nuit, linogravure en deux tons, taille-douce en tailles gravées ; « none » pour aucun) : ${list('style.print')}`);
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
  // Ondes de distance : cercles concentriques autour du repère, avec leur distance
  'style.rings.on': 'cercles concentriques autour du repère, chacun avec sa distance',
  'style.rings.mode': 'auto : pas rond qui tient dans la carte ; fixed : pas style.rings.step ; growing : chaque onde deux fois plus loin, à partir de style.rings.start ; walk : minutes à pied style.rings.walk, à 5 km/h',
  'style.rings.count': 'de 1 à 6 ondes', 'style.rings.step': 'en mètres, avec le mode fixed', 'style.rings.start': 'en mètres, avec le mode growing', 'style.rings.walk': 'minutes entre deux ondes, avec le mode walk',
  'style.rings.labels': 'distances écrites sur les ondes', 'style.rings.lblPos': 'top : au nord du repère ; arc : le long du cercle ; angle : à l\'angle style.rings.lblAngle', 'style.rings.lblAngle': 'degrés depuis le haut, sens horaire, avec lblPos « angle »',
  'style.rings.color': '« custom » lit style.rings.ink', 'style.rings.ink': 'teinte personnalisée, avec color « custom »', 'style.rings.width': '1 = normal', 'style.rings.fade': 'dégradé d\'opacité des traits',
  'style.rings.fill': 'tint : teinte dégradée ; alt : anneaux alternés', 'style.rings.accent': 'rang de l\'onde en trait plein et plus épais, 0 = aucune', 'style.rings.dash': 'ondes en pointillés',
  // Loupe
  'style.loupe.on': 'médaillon agrandi des abords du repère, relié au repère par un filet', 'style.loupe.size': 'diamètre, % du petit côté de la carte', 'style.loupe.pos': 'auto : le coin le plus éloigné du repère',
  // Mes ajouts : les zones teintées et annotations déjà posées (jamais créées ni déplacées), l'itinéraire déjà sur l'affiche
  'style.zoneStyle.color': 'réglage commun des zones posées ; ce chemin ne crée ni ne déplace rien', 'style.zoneStyle.alpha': 'opacité du remplissage', 'style.noteStyle.size': '1 = normal',
  'places.route.show': 'itinéraire déjà sur l\'affiche ; sans effet s\'il n\'y en a pas, tu ne le crées ni ne le modifies', 'places.route.smooth': 'true : tracé lissé ; false : segments droits',
  'style.routeStyle.width': '1 = normal',
  // Tracé et effets fins
  'style.stroke': '1 = normal', 'style.waterScale': 'mise en valeur des cours d\'eau, 1 = normal', 'style.focusRadius': '% autour du repère, avec le dégradé du repère',
  'style.trace.major': 'grands axes ; multiplié par style.stroke ; hiérarchie marquée : grands axes forts, rues fines', 'style.trace.minor': 'rues de quartier ; multiplié par style.stroke', 'style.trace.path': 'chemins ; multiplié par style.stroke',
  'style.trace.density': 'des toutes les voies aux seuls grands axes', 'style.trace.cap': 'bout du trait des rues', 'style.trace.bridges': 'ponts soulignés de deux filets', 'style.trace.tunnels': 'tunnels des rues, du métro et du tramway',
  'style.coast.width': '0 = sans', 'style.coast.double': 'second filet côté rive', 'style.mapLabels.size': '1 = normal', 'style.overflow.water': 'l\'eau continue sur le passe-partout et s\'efface', 'style.overflow.reach': '% de la largeur du cadre', 'style.overflow.marker': 'le repère dépasse du cadre',
  'style.halo.shape': 'avec l\'effet « halo »', 'style.shadow.dir': 'degrés : 0 vers le nord, 90 vers l\'est ; avec l\'effet « shadows »', 'style.shadow.length': '× la hauteur des bâtiments', 'style.halftone.from': 'avec l\'effet « halftone » : la carte se dissout en points de trame depuis',
  'style.halftone.size': 'taille des points', 'style.halftone.reach': 'étendue, %',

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
  if (o.rings && kind !== 'illustration') q.push('ondes de distance et loupe autour du repère (oui ou non, espacement, couleur)');
  if (o.extras && kind !== 'illustration') q.push('aspect de mes ajouts (zones, annotations) et de l\'itinéraire');
  if (o.adds && kind !== 'illustration') q.push('lieux à mettre en valeur : quartiers à teinter, mots et flèches (emplacements du cadre, ou noms de lieux précis avec la ville)');
  if (o.trip && kind !== 'illustration') q.push('itinéraire par étapes (noms de lieux précis, avec la ville, dans l\'ordre)');
  if (o.fine && kind !== 'illustration') q.push('tracé fin de la carte (rues, eau, rives, noms, ombres)');
  q.push('textes à changer (sous-titre, dédicace) et ce qu\'il faut garder tel quel');
  return ['DÉROULEMENT GUIDÉ (une étape à la fois ; ne réponds en JSON qu\'à l\'étape 4) :', step1,
    '2. Pose-moi en une seule fois tes questions numérotées, avec 2 ou 3 réponses possibles chacune (a, b, c) pour que je réponde en quelques mots. Thèmes à couvrir : ' + q.join(' ; ') + '. Saute celles que la demande ou mon choix tranchent déjà.',
    '3. Résume en quelques lignes, en langage simple, ce que tu vas changer, et attends ma validation (« oui », ou ce que je veux corriger).',
    '4. Réponds alors par le seul bloc JSON décrit à la fin de ce message, sans texte autour.',
    '5. Si je demande ensuite un ajustement, renvoie un nouveau bloc JSON complet (toutes les valeurs à changer, pas seulement la différence).'];
}

/** Ajouts par noms de lieux (famille « adds ») : l'IA ne donne jamais de coordonnées ; l'application cherche chaque nom (describe-resolve.ts) à l'adoption */
function additions(doc: PosterDoc, o: DescribeOptions): string[] {
  const z = (doc.places.zones || []).length, n = (doc.places.notes || []).length;
  const both = o.adds && o.trip;
  return [`${o.adds ? (both ? 'AJOUTS ET ITINÉRAIRE' : 'AJOUTS') : 'ITINÉRAIRE'} PAR NOMS DE LIEUX (facultatif ; clé « additions » d'une proposition, à côté de « changes ») : tu peux faire poser de vrais éléments sur la carte.`,
    ...(o.trip ? [`- "route":{"name":"Balade","steps":["Place de la Concorde, Paris","Jardin des Tuileries, Paris","Musée du Louvre, Paris"]} : de 2 à ${ADD_STEPS_MAX} étapes dans l'ordre, reliées en lignes droites ; remplace l'itinéraire actuel.`] : []),
    ...(o.adds ? [`- "zones":[{"place":"Le Marais, Paris","name":"Le Marais","treatment":"${ZONE_TREATMENTS.join('|')}","color":"${ZONE_COLORS.join('|')}"},{"place":"@bas-droite","name":"Notre coin"}] : « place » : un quartier, une commune ou un parc (lieu à contour) OU un emplacement du cadre de la carte (ellipse d'un tiers du cadre) ; ${ZONES_MAX} au plus en tout (il y en a ${z}) ; « name », « treatment », « color » facultatifs.`,
      `- "notes":[{"kind":"word","text":"Notre café","near":"@haut-gauche","color":"${NOTE_COLORS.join('|')}"},{"kind":"arrow","from":"Gare de Lyon, Paris","to":"${MARKER}"},{"kind":"arrow","from":"@bas-gauche","to":"@centre"}] : « near », « from », « to » : un nom de lieu OU un emplacement ; ${MARKER} désigne le repère de l'affiche ; pour un mot, « near » absent vaut le repère ; une flèche donne « from » et « to », jamais ni l'un ni l'autre ; ${NOTES_MAX} au plus en tout (il y en a ${n}) ; texte de ${NOTE_TEXT_MAX} caractères au plus ; « color » facultatif.`,
      `- EMPLACEMENTS DU CADRE (sans recherche, valables partout : tu ne connais pas le lieu de l'affiche) : ${Object.keys(POSITIONS).join(' ')} (grille de 3 × 3 ; @haut = en haut au milieu). Préfère-les à un nom de lieu si tu ne connais pas la ville.`] : []),
    '- Jamais de coordonnées ni de numéros : un nom de lieu réel et précis suivi de la ville, ou un emplacement. L\'application cherche chaque nom sur OpenStreetMap avant d\'ajouter ; un lieu introuvable est laissé de côté. Mets seulement ce qui répond à la demande.'];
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
    ...((opts.adds || opts.trip) && doc.kind !== 'illustration' ? [...additions(doc, opts), ''] : []),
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
