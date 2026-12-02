/* City Map Studio — Séries (#127) : « Les villes de notre vie ». Une Série est un style commun et des affiches qui ne changent que par
 * leurs lieux, leurs textes et leurs dates. Fonctions pures, sans DOM ni état global (testées sous Node).
 *   Series = {id, name, shared: {kind, style, output, mix}, items: [{id, places, texts, illustration?}], order}
 * Une affiche de la Série = `shared` + son `item` (posterOf) ; modifier l'affiche ouverte se répartit entre les deux (splitPoster) :
 * ce qui est du style, du type ou de la sortie va à toute la Série, ce qui est du lieu ou du texte à cette affiche seule.
 * Le schéma réutilise ceux du document (schema.ts) : bornes, valeurs par défaut et lecture indulgente (parseLenient) sont les mêmes. */
import * as v from 'valibot';
import {slug} from '../text.js';
import {parseLenient} from './lenient.js';
import {defaultDoc, normDoc, PosterDocSchema, SCHEMA_VERSION, type PosterDoc} from './schema.js';

export const SERIES_VERSION = 1, SERIES_MAX_ITEMS = 12, SERIES_MAX = 20;
/** Format du fichier de configuration d'une Série (export / import) */
export const SERIES_FORMAT = 'city-map-studio/serie';

const E = PosterDocSchema.entries;
const Illustration = E.illustration.wrapped;   // le schéma d'illustration, sans son enveloppe « optional »
const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x));
/** Identifiant court (12 caractères a-z0-9) : aléa du navigateur ou de Node */
export function makeId(): string {
  const a = new Uint8Array(9); crypto.getRandomValues(a);
  return [...a].map(b => (b % 36).toString(36)).join('');
}
const ID = /^[a-z0-9]{6,24}$/;
const id = () => v.optional(v.pipe(v.string(), v.regex(ID)), makeId);

const Item = v.object({id: id(), places: E.places, texts: E.texts, qr: E.qr, wave: E.wave, illustration: v.optional(v.nullable(Illustration), null)});
const Shared = v.object({kind: E.kind, style: E.style, output: E.output, mix: Illustration.entries.mix});
export const SeriesSchema = v.object({
  schemaVersion: v.optional(v.literal(SERIES_VERSION), SERIES_VERSION),
  id: id(),
  name: v.optional(v.pipe(v.string(), v.transform(s => s.trim().slice(0, 80))), 'Ma série'),
  shared: v.optional(Shared, () => defaultShared() as v.InferOutput<typeof Shared>),
  items: v.pipe(v.array(Item), v.transform(a => a.slice(0, SERIES_MAX_ITEMS)), v.minLength(1)),
  order: v.optional(v.array(v.string()), []),
});
type Raw = v.InferOutput<typeof SeriesSchema>;
/** Affiche d'une Série : lieux et textes (et illustration propre) */
export type SeriesItem = Omit<Raw['items'][number], 'places' | 'texts' | 'qr' | 'wave'> & {places: PosterDoc['places']; texts: PosterDoc['texts']; qr: PosterDoc['qr']; wave: PosterDoc['wave']};
/** Série : style commun, affiches, ordre d'affichage */
export type Series = Omit<Raw, 'items' | 'shared'> & {
  shared: {kind: PosterDoc['kind']; style: PosterDoc['style']; output: PosterDoc['output']; mix: PosterDoc['illustration']['mix']};
  items: SeriesItem[];
};

type SharedDoc = {kind: PosterDoc['kind']; style: PosterDoc['style']; output: PosterDoc['output']; mix: PosterDoc['illustration']['mix']};
function defaultShared(): SharedDoc { const d = defaultDoc(); return {kind: d.kind, style: d.style, output: d.output, mix: d.illustration.mix}; }
const sharedOf = (p: PosterDoc): SharedDoc => clone({kind: p.kind, style: p.style, output: p.output, mix: p.illustration.mix});
const DEFAULT_ILLUSTRATION = JSON.stringify(defaultDoc().illustration);
/** Illustration propre à l'affiche : omise tant qu'elle est celle par défaut (hors composition, qui est commune) */
function itemIllustration(p: PosterDoc): SeriesItem['illustration'] {
  const il = clone(p.illustration), d = clone(JSON.parse(DEFAULT_ILLUSTRATION));
  il.mix = d.mix; return JSON.stringify(il) === JSON.stringify(d) ? null : il;
}
const itemOf = (id: string, p: PosterDoc): SeriesItem => clone({id, places: p.places, texts: p.texts, qr: p.qr, wave: p.wave, illustration: itemIllustration(p)}) as SeriesItem;

// ---------- Construction ----------
/** Série d'une seule affiche : celle du document donné (son style devient le style commun) */
export function createSeries(poster: PosterDoc, name: string, seriesId = makeId()): Series {
  const itemId = makeId();
  return {schemaVersion: SERIES_VERSION, id: seriesId, name: name.trim().slice(0, 80) || 'Ma série', shared: sharedOf(poster), items: [itemOf(itemId, poster)], order: [itemId]};
}
/** Affiches dans l'ordre d'affichage : `order` d'abord, puis celles qu'il n'a pas nommées, dans l'ordre de création */
export function orderedItems(s: Series): SeriesItem[] {
  const by = new Map(s.items.map(i => [i.id, i])), seen = new Set<string>(), out: SeriesItem[] = [];
  for (const k of s.order) { const i = by.get(k); if (i && !seen.has(k)) { seen.add(k); out.push(i); } }
  for (const i of s.items) if (!seen.has(i.id)) out.push(i);
  return out;
}
/** Document de l'affiche `itemId` : style commun, type et sortie de la Série, lieux et textes de l'affiche */
export function posterOf(s: Series, itemId: string): PosterDoc {
  const item = s.items.find(i => i.id === itemId);
  if (!item) throw new Error(`affiche de la Série introuvable : ${itemId}`);
  const base = defaultDoc().illustration;
  return normDoc(clone({
    schemaVersion: SCHEMA_VERSION, kind: s.shared.kind, places: item.places, texts: item.texts, qr: item.qr, wave: item.wave, style: s.shared.style, output: s.shared.output,
    illustration: {...base, ...(item.illustration ?? {}), mix: s.shared.mix},
  }));
}
/** Série mise à jour d'après l'affiche ouverte modifiée : le style, le type et la sortie vont à toute la Série, les lieux, textes et
 *  l'illustration à l'affiche seule. `sharedChanged` : le style commun a changé (bandeau « change les N affiches »). */
export function splitPoster(s: Series, itemId: string, poster: PosterDoc): {series: Series; sharedChanged: boolean; itemChanged: boolean} {
  const sh = sharedOf(poster), item = itemOf(itemId, poster), prev = s.items.find(i => i.id === itemId);
  const sharedChanged = JSON.stringify(sh) !== JSON.stringify(s.shared), itemChanged = JSON.stringify(item) !== JSON.stringify(prev);
  if (!sharedChanged && !itemChanged) return {series: s, sharedChanged, itemChanged};
  return {series: {...s, shared: sh, items: s.items.map(i => i.id === itemId ? item : i)}, sharedChanged, itemChanged};
}

// ---------- Modifications (copies : la Série d'origine n'est jamais modifiée) ----------
/** Ajoute une affiche après `afterId` (à la fin par défaut) : copie des lieux et textes de cette affiche, à régler ensuite */
export function addItem(s: Series, afterId?: string): {series: Series; id: string} {
  if (s.items.length >= SERIES_MAX_ITEMS) throw new Error(`${SERIES_MAX_ITEMS} affiches au plus par Série`);
  const order = orderedItems(s), at = afterId ? order.findIndex(i => i.id === afterId) : order.length - 1, src = order[at < 0 ? order.length - 1 : at];
  const nid = makeId(), item: SeriesItem = {...clone(src), id: nid}, ids = order.map(i => i.id);
  ids.splice((at < 0 ? order.length - 1 : at) + 1, 0, nid);
  return {series: {...s, items: [...s.items, item], order: ids}, id: nid};
}
/** Déplace une affiche de `delta` rangs (−1 : plus tôt) */
export function moveItem(s: Series, itemId: string, delta: number): Series {
  const ids = orderedItems(s).map(i => i.id), from = ids.indexOf(itemId), to = Math.max(0, Math.min(ids.length - 1, from + delta));
  if (from < 0 || to === from) return s;
  ids.splice(to, 0, ids.splice(from, 1)[0]);
  return {...s, order: ids};
}
/** « Appliquer à toute la Série » (#141, Q8) : le code QR de l'affiche `fromId` devient celui de chaque affiche (copie) */
export function applyQrToAll(s: Series, fromId: string): Series {
  const src = s.items.find(i => i.id === fromId);
  return src ? {...s, items: s.items.map(i => ({...i, qr: clone(src.qr)}))} : s;
}
/** Retire une affiche (la dernière ne se retire pas : une Série garde au moins une affiche) */
export function removeItem(s: Series, itemId: string): Series {
  if (s.items.length <= 1 || !s.items.some(i => i.id === itemId)) return s;
  return {...s, items: s.items.filter(i => i.id !== itemId), order: s.order.filter(k => k !== itemId)};
}
export const renameSeries = (s: Series, name: string): Series => ({...s, name: name.trim().slice(0, 80) || s.name});

// ---------- Fichier de configuration (export / import) ----------
/** Enveloppe du fichier de configuration d'une Série (aucune image : seulement des références) */
export const seriesFile = (s: Series) => ({format: SERIES_FORMAT, version: SERIES_VERSION, series: clone(s)});
/** Série relue d'un fichier ou d'un enregistrement : chaque champ invalide reprend sa valeur par défaut, les identifiants sont uniques ;
 *  lève une erreur si rien n'est exploitable (aucune affiche) */
export function parseSeries(input: unknown): Series {
  let raw: unknown = input;
  if (raw && typeof raw === 'object' && !Array.isArray(raw) && (raw as {format?: unknown}).format === SERIES_FORMAT) raw = (raw as {series?: unknown}).series;
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Error('Série invalide');
  const ver = (raw as {schemaVersion?: unknown}).schemaVersion;
  if (typeof ver === 'number' && ver > SERIES_VERSION) throw new Error(`Série d'une version plus récente (${ver}) : mettez l'application à jour`);
  const items = (raw as {items?: unknown}).items;
  if (!Array.isArray(items) || !items.length) throw new Error('Série invalide : aucune affiche');
  const s = parseLenient(SeriesSchema, raw) as unknown as Series;
  const used = new Set<string>();
  const unique = s.items.map(i => { let k = i.id; while (used.has(k)) k = makeId(); used.add(k); return k === i.id ? i : {...i, id: k}; });
  return {...s, items: unique, order: s.order.filter(k => used.has(k))};
}

// ---------- Noms de fichier ----------
/** `serie-<nom>-<n>-<ville>.<ext>` : n est le rang de l'affiche (à partir de 1), la ville est son titre */
export function seriesFileName(s: Series, index: number, item: SeriesItem, ext: string): string {
  return `serie-${slug(s.name)}-${index + 1}-${slug(item.texts.title)}.${ext}`;
}
