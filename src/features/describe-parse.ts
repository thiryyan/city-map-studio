/* City Map Studio — « Décrire en mots » (#142) : lecture de la réponse de l'IA. Fonction pure (sans DOM, testée sous Node avec les réponses de
 * tests/fixtures/describe/). Le texte collé est de la matière brute : il n'est jamais exécuté, jamais corrigé en silence.
 *   1. extraction du premier objet JSON, même entouré de texte ou d'un bloc de code (20 Ko au plus) ;
 *   2. jusqu'à trois propositions ({proposals:[…]}, ou un objet {explanation, changes} qui vaut une proposition) ;
 *   3. liste blanche des chemins (describe-rules.ts) : `__proto__`, `constructor`, clés inconnues et réglages sans effet sur ce type d'affiche
 *      sont refusés et signalés ; chaque valeur est contrôlée par le sous-schéma Valibot du réglage (liste, type, bornes), refusée si elle
 *      ne passe pas, sans arrondi ni repli ;
 *   4. ce qui reste s'applique : le résultat est un correctif de style complet (comme une Variante, src/features/variants.ts) et un correctif
 *      de textes, adoptés par adoptVariant (src/features/adopt-variant.ts). Les valeurs refusées sont rapportées une à une. */
import {THEMES} from '../content/config.js';
import type {PosterDoc} from '../core/doc/schema.js';
import {contrast} from '../core/color.js';
import {getPath, setPath} from '../core/path.js';
import {layoutName, needsFrieze, needsPlace2, needsSky} from '../content/layouts/index.js';
import {readAdditions, addsLines, type Additions} from './describe-adds.js';
import {ambiancePatch, type IllusPatch, type PlacesPatch, type StylePatch, type TextPatch} from './variants.js';
import {AMBIANCE_LABEL, AMBIANCE_PATH, EFFECT_NAMES, LAYER_NAMES, ORNAMENT_NAMES, RULES, TEXT_MAX, appliesTo, leafOf, ruleOf, schemaAccepts, valueName, type Rule} from './describe-rules.js';

export const MAX_RESPONSE = 20 * 1024, MAX_PROPOSALS = 3;
const FORBIDDEN = new Set(['__proto__', 'constructor', 'prototype']);
const MAX_DEPTH = 6, MAX_KEYS = 120;

export interface Proposal {
  /** Numéro affiché (1 à 3) */
  index: number;
  title: string;
  explanation: string;
  /** Ce qui va changer, une ligne par réglage ou par famille : « Thème : Souvenir → Nuit boréale » */
  lines: string[];
  /** Valeurs refusées, une phrase chacune : « police « Comic » : valeur inconnue, ignorée » */
  ignored: string[];
  /** Remarques sur ce qui est appliqué (contraste faible, ligne masquée) */
  notes: string[];
  patch: StylePatch;
  texts: TextPatch;
  /** Composition et retouches de l'illustration changées (famille facultative, #182) */
  illus: IllusPatch;
  /** Affichage de l'itinéraire changé (visible, lissé) */
  places: PlacesPatch;
  /** Ajouts demandés par noms de lieux (itinéraire, zones, annotations) : cherchés puis posés à l'adoption (describe-resolve.ts), null si aucun */
  adds: Additions | null;
  /** Vrai si rien n'est appliqué (tout est refusé, ou déjà ainsi) : la proposition n'est pas adoptable */
  empty: boolean;
}
export type Parsed = {ok: true; proposals: Proposal[]; notes: string[]} | {ok: false; error: string};

const isObj = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x);
const short = (x: unknown, n = 40): string => { const s = typeof x === 'string' ? x : JSON.stringify(x) ?? String(x); return !s ? '(vide)' : s.length > n ? s.slice(0, n - 1) + '…' : s; };
/** Caractères de contrôle (hors saut de ligne et tabulation) : refusés dans un texte, jamais retirés en silence */
const CONTROL = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/;

// ---------- 1. Extraction ----------
/** Fin de l'objet qui commence à `from` (`{` appariée à `}`, chaînes et échappements compris), -1 si le texte s'arrête avant */
function closeOf(text: string, from: number): number {
  let depth = 0, inStr = false;
  for (let i = from; i < text.length; i++) {
    const c = text.charCodeAt(i);
    if (inStr) { if (c === 92) i++; else if (c === 34) inStr = false; continue; }
    if (c === 34) inStr = true; else if (c === 123) depth++; else if (c === 125 && --depth === 0) return i;
  }
  return -1;
}
/** Premier objet JSON de la réponse (après les blocs de code, le bavardage, les virgules traînantes) */
export function extractJson(text: string): {ok: true; value: Record<string, unknown>} | {ok: false; error: string} {
  if (text.length > MAX_RESPONSE) return {ok: false, error: `Réponse trop longue (${Math.ceil(text.length / 1024)} Ko, ${MAX_RESPONSE / 1024} Ko au plus) : redemandez le seul bloc JSON.`};
  if (!text.trim()) return {ok: false, error: 'Rien à lire : collez la réponse de l\'IA.'};
  let truncated = false, balanced = false, firstParsed: Record<string, unknown> | null = null, from = text.indexOf('{');
  while (from >= 0) {
    const end = closeOf(text, from);
    if (end < 0) { truncated = true; break; }   // le reste est dans une accolade jamais fermée : réponse coupée
    const raw = text.slice(from, end + 1); balanced = true;
    let val: unknown;
    try { val = JSON.parse(raw); } catch { try { val = JSON.parse(raw.replace(/,(\s*[}\]])/g, '$1')); } catch { val = undefined; } }
    if (isObj(val)) {
      if ('proposals' in val || 'changes' in val) return {ok: true, value: val};
      firstParsed ??= val;
    }
    from = text.indexOf('{', end + 1);
  }
  if (firstParsed) return {ok: true, value: firstParsed};
  if (balanced && !truncated) return {ok: false, error: 'Le bloc JSON de la réponse est invalide (une valeur comme NaN, un commentaire ou une apostrophe à la place des guillemets) : redemandez-le à l\'IA.'};
  return {ok: false, error: truncated ? 'La réponse semble coupée (le bloc JSON ne se termine pas) : redemandez-la en entier à l\'IA.' : 'Aucun bloc JSON trouvé dans la réponse : l\'IA doit répondre par un seul bloc JSON.'};
}

// ---------- 2. Aplatissement des changements ----------
/** `changes` à plat : « style.effects.glow » → true ; les objets imbriqués sont aplatis ; les clés dangereuses sont refusées */
function flatten(changes: unknown, ignored: string[]): Map<string, unknown> {
  const out = new Map<string, unknown>();
  const walk = (o: Record<string, unknown>, prefix: string, depth: number) => {
    for (const k of Object.keys(o)) {
      if (out.size >= MAX_KEYS) return;
      const path = prefix ? `${prefix}.${k}` : k;
      if (k.split('.').some(s => FORBIDDEN.has(s) || !s)) { ignored.push(`« ${short(path)} » : clé refusée, ignorée`); continue; }
      const val = o[k];
      if (isObj(val) && !k.includes('.')) { if (depth >= MAX_DEPTH) ignored.push(`« ${short(path)} » : trop imbriqué, ignoré`); else walk(val, path, depth + 1); }
      else out.set(path, val);
    }
  };
  if (isObj(changes)) walk(changes, '', 1);
  return out;
}

// ---------- 3. Contrôle d'un réglage ----------
type Verdict = {ok: true; value: unknown} | {ok: false; why: string};
const bad = (why: string): Verdict => ({ok: false, why});
/** Contrôle une valeur : le texte du refus dit pourquoi, sans rien corriger */
function check(rule: Rule, value: unknown, doc: PosterDoc): Verdict {
  const leaf = leafOf(rule.path), name = rule.label;
  if (!appliesTo(rule, doc.kind)) return bad(`${name} : sans effet sur ce type d'affiche, ignoré`);
  if (!leaf) return bad(`${name} : réglage indisponible, ignoré`);
  if (rule.path.startsWith('places.route.') && !doc.places.route) return bad(`${name} : aucun itinéraire sur l'affiche, ignoré`);
  if (leaf.t === 'text') {
    if (typeof value !== 'string') return bad(`${name} : un texte était attendu, ignoré`);
    if (CONTROL.test(value)) return bad(`${name} : caractères de contrôle, ignoré`);
    const t = value.replace(/\s+/g, ' ').trim();
    return t.length > TEXT_MAX ? bad(`${name} : ${t.length} caractères, ${TEXT_MAX} au plus, ignoré`) : {ok: true, value: t};
  }
  if (leaf.t === 'bool') return typeof value === 'boolean' ? ok(rule, value) : bad(`${name} : vrai ou faux attendu (reçu « ${short(value)} »), ignoré`);
  if (leaf.t === 'num') {
    if (typeof value !== 'number' || !Number.isFinite(value)) return bad(`${name} : un nombre était attendu (reçu « ${short(value)} »), ignoré`);
    return value < leaf.min || value > leaf.max ? bad(`${name} : ${String(value).replace('.', ',')} hors bornes (${String(leaf.min).replace('.', ',')} à ${String(leaf.max).replace('.', ',')}), ignoré`) : ok(rule, value);
  }
  if (leaf.t === 'hexor') return typeof value === 'string' && (leaf.extra.includes(value) || /^#[0-9A-Fa-f]{6}$/.test(value)) ? ok(rule, value) : bad(`${name} : « ${short(value)} » n'est ni une couleur #rrggbb ni une valeur permise, ignoré`);
  if (leaf.t === 'hex') return typeof value === 'string' && /^#[0-9A-Fa-f]{6}$/.test(value) ? ok(rule, value) : bad(`${name} : « ${short(value)} » n'est pas une couleur #rrggbb, ignoré`);
  if (!leaf.options.includes(value as string)) return bad(`${name} « ${short(value)} » : valeur inconnue, ignorée`);
  if (rule.path === 'illustration.mix.compo' && value === 'side-by-side' && doc.output.orientation !== 'landscape') return bad('composition « côte à côte » : demande une affiche en paysage, ignorée');
  if (rule.path === 'style.rings.mode' && value === 'custom') return bad('ondes : « distances saisies » se règle dans le panneau (distances à écrire), ignoré');
  if (rule.path === 'style.layout' && typeof value === 'string' && (needsPlace2(value) || needsSky(value) || needsFrieze(value)))
    return bad(`gabarit « ${layoutName(value)} » : demande un état propre (deuxième lieu, ciel ou lieux de la frise), jamais proposé, ignoré`);
  return ok(rule, value);
}
/** Dernier contrôle : le sous-schéma de PosterDoc accepte la valeur telle quelle */
const ok = (rule: Rule, value: unknown): Verdict => schemaAccepts(rule.path, value) ? {ok: true, value} : bad(`${rule.label} : valeur refusée par le schéma, ignorée`);

// ---------- 4. Application et rapport ----------
const GROUP_LABEL: Record<Rule['group'], string> = {theme: 'Thème', colors: 'Couleurs', layout: 'Gabarit', paper: 'Papier', fonts: 'Polices', marker: 'Repère', extras: 'Mes ajouts', route: 'Itinéraire', trace: 'Tracé',
  effects: 'Effets', ornaments: 'Ornements', layers: 'Calques', 'text-size': 'Textes', texts: 'Textes', compo: 'Composition', retouch: 'Retouches', textstyle: 'Style des textes'};
const COLOR_NAMES = Object.fromEntries(RULES.filter(r => r.group === 'colors').map(r => [r.path, r.label]));
const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x));
const num = (n: unknown) => typeof n === 'number' ? String(Math.round(n * 100) / 100).replace('.', ',') : n == null ? 'selon la composition' : String(n);
const yesNo = (b: unknown) => b ? 'oui' : 'non';

/** « Ce qui va changer » : les différences entre le document et le résultat, regroupées par famille de réglages */
function describeDiff(before: PosterDoc, after: PosterDoc): string[] {
  const lines: string[] = [], by = new Map<Rule['group'], Rule[]>();
  for (const r of RULES) {
    const a = getPath(before, r.path), b = getPath(after, r.path);
    if (JSON.stringify(a) === JSON.stringify(b)) continue;
    by.set(r.group, [...(by.get(r.group) ?? []), r]);
  }
  const pair = (r: Rule) => `${r.label.charAt(0).toUpperCase()}${r.label.slice(1)} : ${show(r, getPath(before, r.path))} → ${show(r, getPath(after, r.path))}`;
  const show = (r: Rule, x: unknown) => leafOf(r.path)?.t === 'bool' ? yesNo(x) : leafOf(r.path)?.t === 'text' ? `« ${short(x, 60)} »` : leafOf(r.path)?.t === 'num' ? num(x) : valueName(r.path, x);
  for (const [g, rs] of by) {
    if (g === 'theme') lines.push(`Thème : ${valueName('style.theme', before.style.theme)} → ${valueName('style.theme', after.style.theme)}`);
    else if (g === 'colors') {
      const names = rs.map(r => `${COLOR_NAMES[r.path].replace(/^couleur « (.*) »$/, '$1')} ${getPath(after, r.path)}`);
      lines.push(rs.length > 4 ? `Couleurs : ${rs.length} teintes changées` : `Couleurs : ${names.join(', ')}`);
    } else if (g === 'effects' || g === 'ornaments' || g === 'layers') {
      const names = g === 'effects' ? EFFECT_NAMES : g === 'ornaments' ? ORNAMENT_NAMES : LAYER_NAMES;
      lines.push(`${GROUP_LABEL[g]} : ${rs.map(r => `${getPath(after, r.path) ? '+' : '−'} ${names[r.path.split('.').pop()!]}`).join(', ')}`);
    } else if (g === 'fonts' || g === 'paper' || g === 'marker' || g === 'extras' || g === 'route' || g === 'trace' || g === 'layout' || g === 'text-size' || g === 'texts' || g === 'compo' || g === 'retouch' || g === 'textstyle') for (const r of rs) lines.push(pair(r));
  }
  return lines;
}

/** Nom de la proposition affichée (texte brut, 60 caractères au plus) */
const clip = (x: unknown, max: number): string => typeof x === 'string' ? x.replace(/\s+/g, ' ').trim().slice(0, max) : '';

/** Résout une proposition : valide chaque changement, applique le reste sur une copie, rapporte l'écart */
function resolve(doc: PosterDoc, raw: unknown, index: number): Proposal {
  const ignored: string[] = [], notes: string[] = [], body = isObj(raw) ? raw : {};
  const changes = flatten(body.changes, ignored), next = clone(doc), texts: TextPatch = {};
  // Une ambiance d'abord (elle pose thème, polices, repère, papier, effets) : les réglages écrits ensuite l'emportent
  const amb = changes.get(AMBIANCE_PATH); changes.delete(AMBIANCE_PATH);
  let ambOk = false;
  if (amb !== undefined) {
    const p = typeof amb === 'string' ? ambiancePatch(doc, amb) : null;
    if (doc.kind === 'illustration') ignored.push(`${AMBIANCE_LABEL} : sans effet sur une illustration seule, ignorée`);
    else if (!p) ignored.push(`${AMBIANCE_LABEL} « ${short(amb)} » : valeur inconnue, ignorée`);
    else { Object.assign(next.style, clone(p)); ambOk = true; }
  }
  const theme = changes.get('style.theme');
  if (theme !== undefined) changes.delete('style.theme');
  const entries: [string, unknown][] = [...(theme !== undefined ? [['style.theme', theme] as [string, unknown]] : []), ...changes];
  for (const [path, value] of entries) {
    const rule = ruleOf(path);
    if (!rule) { ignored.push(`« ${short(path)} » : réglage inconnu ou non modifiable, ignoré`); continue; }
    const r = check(rule, value, doc);
    if (!r.ok) { ignored.push(r.why); continue; }
    if (path === 'style.theme') { next.style.theme = r.value as string; next.style.colors = clone(THEMES[r.value as string].c) as PosterDoc['style']['colors']; }
    else if (path.startsWith('texts.')) (texts as Record<string, string>)[path.slice(6)] = r.value as string;
    else setPath(next, path, r.value);
  }
  Object.assign(next.texts, texts);
  // Texte peu lisible : prévenir, sans rien corriger
  if (contrast(next.style.colors.text, next.style.colors.paper) < 3 && JSON.stringify([next.style.colors.text, next.style.colors.paper]) !== JSON.stringify([doc.style.colors.text, doc.style.colors.paper]))
    notes.push('Attention : le texte se lit mal sur ce papier (contraste faible).');
  for (const k of Object.keys(texts) as (keyof TextPatch)[]) if (texts[k] !== doc.texts[k] && next.style.typography.show[k] === false) notes.push(k === 'dedication' ? "La dédicace est masquée sur l'affiche : le nouveau texte ne s'y verra pas." : "Le sous-titre est masqué sur l'affiche : le nouveau texte ne s'y verra pas.");
  // Correctif de style : sous-objets complets (comme une Variante), seulement ce qui change
  const patch: StylePatch = {}, style = next.style as Record<string, unknown>;
  for (const k of Object.keys(style)) if (JSON.stringify(style[k]) !== JSON.stringify((doc.style as Record<string, unknown>)[k])) (patch as Record<string, unknown>)[k] = clone(style[k]);
  const illus: IllusPatch = {}, I0 = doc.illustration as Record<string, unknown>, I1 = next.illustration as Record<string, unknown>;
  for (const k of ['zoom', 'bright', 'contrast', 'satur', 'vintage', 'grain', 'paper', 'flat', 'mix']) if (JSON.stringify(I1[k]) !== JSON.stringify(I0[k])) (illus as Record<string, unknown>)[k] = clone(I1[k]);
  const places: PlacesPatch = {}, R0 = doc.places.route, R1 = next.places.route;
  if (R0 && R1) { const d: NonNullable<PlacesPatch['route']> = {}; if (R1.show !== R0.show) d.show = R1.show; if (R1.smooth !== R0.smooth) d.smooth = R1.smooth; if (Object.keys(d).length) places.route = d; }
  const diffTexts: TextPatch = {};
  for (const k of Object.keys(texts) as (keyof TextPatch)[]) if (texts[k] !== doc.texts[k]) diffTexts[k] = texts[k];
  const adds = readAdditions(body.additions, doc, ignored);
  const lines = describeDiff(doc, next);
  if (adds) lines.push(...addsLines(adds, doc));
  if (ambOk) lines.unshift(`Ambiance : « ${valueName(AMBIANCE_PATH, amb)} »`);
  return {index, title: clip(body.title, 60) || `Proposition ${index}`, explanation: clip(body.explanation, 400), lines, ignored, notes, patch, texts: diffTexts, illus, places, adds,
    empty: !adds && !Object.keys(patch).length && !Object.keys(diffTexts).length && !Object.keys(illus).length && !Object.keys(places).length};
}

/** Lit la réponse de l'IA pour l'affiche `doc` : jusqu'à trois propositions résolues, ou l'erreur à montrer */
export function parseDescribe(text: string, doc: PosterDoc): Parsed {
  try {
    const j = extractJson(text);
    if (!j.ok) return j;
    const root = j.value, notes: string[] = [];
    const list = Array.isArray(root.proposals) ? root.proposals : 'changes' in root ? [root] : null;
    if (!list) return {ok: false, error: 'Le JSON ne contient ni « proposals » ni « changes » : vérifiez que l\'IA a suivi le prompt.'};
    if (!list.length) return {ok: false, error: 'La réponse ne contient aucune proposition.'};
    if (list.length > MAX_PROPOSALS) notes.push(`${list.length - MAX_PROPOSALS} proposition${list.length - MAX_PROPOSALS > 1 ? 's' : ''} en trop ignorée${list.length - MAX_PROPOSALS > 1 ? 's' : ''} (${MAX_PROPOSALS} au plus).`);
    const proposals = list.slice(0, MAX_PROPOSALS).map((p, i) => resolve(doc, p, i + 1));
    return {ok: true, proposals, notes};
  } catch (e) {
    return {ok: false, error: `Réponse illisible : ${e instanceof Error ? e.message.slice(0, 80) : 'erreur inconnue'}.`};
  }
}
