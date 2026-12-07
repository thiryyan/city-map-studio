/* City Map Studio — Jeux de textes (#199) : enregistrer seulement les textes de l'affiche (titre, sous-titre, dédicace, noms, date, coordonnées saisies,
 * légendes des deux lieux) pour les remettre sur une autre affiche, et les échanger par un fichier .txt lisible et modifiable hors de l'application.
 * Les jeux sont gardés dans l'appareil (localStorage, « cms:textSets », 30 au plus : quelques centaines d'octets chacun) ; restaurer ne touche à rien
 * d'autre qu'aux textes (ni ambiance, ni polices, ni lieux) et reste annulable en un geste. Module chargé à la demande (src/ui/text-sets.tsx). */
import {toast} from '../core/dom.js';
import {commitHistory} from '../core/doc/history.js';
import {doc} from '../core/doc/state.js';
import {update} from '../core/doc/store.js';
import {prefKey} from '../core/prefs.js';
import {slug} from '../core/text.js';
import {cmpSnap, noteChange} from './compare.js';
import {changed} from '../view/preview.js';

/** Textes d'un jeu : clé du document, nom dans le fichier .txt, ligne à afficher quand le texte n'est pas vide */
export const SET_FIELDS = [
  ['title', 'Titre', 'title'], ['subtitle', 'Sous-titre', 'subtitle'], ['dedication', 'Dédicace', 'dedication'], ['names', 'Noms', 'names'], ['date', 'Date', 'date'],
  ['coordsManual', 'Coordonnées', 'coords'], ['label1', 'Légende du lieu 1', ''], ['label2', 'Légende du lieu 2', '']
] as const;
export type SetKey = (typeof SET_FIELDS)[number][0];
export type TextSet = {id: string; name: string; at: string; texts: Partial<Record<SetKey, string>>};
export const SETS_MAX = 30, FILE_MAX = 64 * 1024, VALUE_MAX = 300;
const KEY = prefKey('textSets');

const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
/** Noms reconnus dans un fichier (sans accents ni espaces ni casse) */
const ALIASES: Record<string, SetKey> = {};
for (const [k, label] of SET_FIELDS) ALIASES[norm(label)] = k;
Object.assign(ALIASES, {soustitre: 'subtitle', region: 'subtitle', ville: 'title', coords: 'coordsManual', coordonneesaffichees: 'coordsManual', legende1: 'label1', legende2: 'label2', label1: 'label1', label2: 'label2', dedicace: 'dedication', nom: 'names'});

const clean = (v: unknown) => typeof v === 'string' ? v.replace(/\r?\n/g, ' ').slice(0, VALUE_MAX) : '';
/** Jeux relus : champs connus seulement, textes bornés, les enregistrements inexploitables sont ignorés */
function normSet(r: unknown): TextSet | null {
  if (!r || typeof r !== 'object') return null;
  const o = r as Record<string, unknown>, t = o.texts as Record<string, unknown> | undefined;
  if (typeof o.id !== 'string' || typeof o.name !== 'string' || !t || typeof t !== 'object') return null;
  const texts: TextSet['texts'] = {};
  for (const [k] of SET_FIELDS) if (typeof t[k] === 'string') texts[k] = clean(t[k]);
  return {id: o.id.slice(0, 24), name: o.name.trim().slice(0, 60) || 'Mes textes', at: typeof o.at === 'string' ? o.at : '', texts};
}
export function listSets(): TextSet[] {
  try { const a = JSON.parse(localStorage.getItem(KEY) || '[]'); return (Array.isArray(a) ? a : []).map(normSet).filter((x): x is TextSet => !!x); } catch { return []; }
}
function writeSets(a: TextSet[]): boolean { try { localStorage.setItem(KEY, JSON.stringify(a)); return true; } catch { return false; } }
/** Nom libre : « Mes textes », puis « Mes textes (2) »… */
export function freeName(name: string, sets = listSets()): string {
  const base = name.trim().slice(0, 54) || 'Mes textes', taken = new Set(sets.map(s => s.name.toLowerCase()));
  if (!taken.has(base.toLowerCase())) return base;
  for (let i = 2; i < 1000; i++) if (!taken.has(`${base} (${i})`.toLowerCase())) return `${base} (${i})`;
  return base;
}
/** Textes de l'affiche ouverte */
export const currentTexts = (): TextSet['texts'] => Object.fromEntries(SET_FIELDS.map(([k]) => [k, clean((doc.texts as Record<string, string>)[k] ?? '')])) as TextSet['texts'];
/** Enregistre les textes de l'affiche sous un nom (un nom déjà pris reçoit un numéro) ; renvoie le jeu, ou null si le stockage refuse ou si 30 jeux existent */
export function saveSet(name: string, texts = currentTexts()): TextSet | null {
  const sets = listSets();
  if (sets.length >= SETS_MAX) { toast(`${SETS_MAX} jeux de textes au plus : supprimez-en un d'abord`, true); return null; }
  const s: TextSet = {id: Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4), name: freeName(name, sets), at: new Date().toISOString(), texts};
  if (!writeSets([s, ...sets])) { toast('Enregistrement impossible : le stockage de l\'appareil est refusé', true); return null; }
  return s;
}
export function deleteSet(id: string): void { writeSets(listSets().filter(s => s.id !== id)); }
export function renameSet(id: string, name: string): void {
  const sets = listSets(), others = sets.filter(s => s.id !== id), s = sets.find(x => x.id === id); if (!s) return;
  s.name = freeName(name, others); writeSets(sets);
}

/** Pose les textes d'un jeu sur l'affiche ouverte (une étape d'historique) : un texte non vide rend sa ligne visible ; rien d'autre ne change */
export function applySet(texts: TextSet['texts'], label: string): number {
  commitHistory(0);
  const before = cmpSnap(); let n = 0;
  for (const [k, , line] of SET_FIELDS) {
    const v = texts[k]; if (v === undefined) continue;
    n++; update(s => ((s.texts as Record<string, string>)[k] = v));
    if (line && v.trim()) update(s => ((s.style.typography.show as Record<string, boolean>)[line] = true));
  }
  noteChange(before, label);
  changed();   // redessine l'aperçu et enregistre
  commitHistory();
  return n;
}

/** Fichier .txt : une ligne « Nom : valeur » par texte, lisible et modifiable dans n'importe quel éditeur */
export function toTxt(texts: TextSet['texts'], name: string): string {
  return ['# City Map Studio — jeu de textes « ' + name + ' »',
    '# Une ligne par texte, au format « Nom : valeur ». Modifiez ce qui suit les deux-points ; gardez les noms. Les lignes qui commencent par # sont ignorées.',
    ...SET_FIELDS.map(([k, label]) => `${label} : ${texts[k] ?? ''}`), ''].join('\r\n');
}
/** Lit un fichier .txt : noms reconnus sans tenir compte des accents ni de la casse ; renvoie les textes lus et les lignes ignorées */
export function parseTxt(src: string): {texts: TextSet['texts']; ignored: number; name: string} {
  const texts: TextSet['texts'] = {}; let ignored = 0, name = '';
  for (const raw of src.replace(/^﻿/, '').split(/\r?\n|\r/)) {
    const line = raw.trim(); if (!line) continue;
    if (line.startsWith('#')) { const m = /jeu de textes\s*[«"]\s*(.+?)\s*[»"]\s*$/i.exec(line); if (m) name = m[1]; continue; }
    const i = line.indexOf(':'), key = i > 0 ? ALIASES[norm(line.slice(0, i))] : undefined;
    if (!key) { ignored++; continue; }
    texts[key] = clean(line.slice(i + 1).trim());
  }
  return {texts, ignored, name};
}
/** Nom du fichier : le nom du jeu (ou le titre et les noms de l'affiche) et la date et l'heure de l'export, pour qu'un export n'écrase jamais le précédent */
export const txtName = (name: string, now = new Date()) => `textes-${slug(name) || 'affiche'}-${now.toISOString().slice(0, 19).replace(/[-:]/g, '').replace('T', '-')}.txt`;
