/* City Map Studio — Journal d'emprises de l'aperçu (Horizon 2, lot 2, #126 ; remplace `ink` / `inkSink`).
 * Pendant le dessin de l'aperçu (passe « over »), chaque élément qui peut se régler — ligne de texte, repère, carte, illustration,
 * plaque, ornement, ciel — inscrit son emprise : { key, kind, bbox, section }. Le journal ne dessine rien et ne change pas
 * un pixel. Il sert à la zone de sécurité (#60), à l'inspecteur contextuel (toucher un élément ouvre l'étape et la section qui
 * le règlent) et à la couche d'accessibilité de l'aperçu (un libellé par élément).
 * Les boîtes sont en pixels du canevas (transformation courante appliquée) ; les jambages sous la ligne de base sont ignorés. */
import {doc, ui} from '../core/scene.js';
import type {Geom, Rect} from '../core/geo/geo.js';
import type {JournalEntry, JournalKind} from '../core/ui-state.js';
import type {Ctx} from './poster-types.js';

/** Clés de ligne qui sont aussi des genres ; les autres clés (mention des sources, légende des lieux, texte libre) gardent leur nom */
const TEXT_KINDS: readonly JournalKind[] = ['title', 'subtitle', 'dedication', 'names', 'date', 'coords'];
export const kindOf = (key: string): JournalKind =>
  (TEXT_KINDS as readonly string[]).includes(key) ? key as JournalKind
  : key === 'marker' ? 'marker' : key === 'attribution' ? 'attribution' : key === 'legend' ? 'legend' : 'text';

/** Section qui règle chaque genre : « étape.section ». L'interface (src/ui/inspector.ts) en tire l'étape, la section à déplier et le champ qui prend le focus. */
export const SECTION_OF: Record<JournalKind, string> = {
  title: 'story.title', subtitle: 'story.subtitle', dedication: 'story.dedication', names: 'story.names', date: 'story.date', coords: 'story.coords',
  marker: 'place.marker', map: 'place.frame', illustration: 'look.illustration', plate: 'look.plates', ornament: 'look.ornaments', sky: 'place.sky',
  attribution: 'look.sources', legend: 'place.places', text: 'story.title', qr: 'story.sound', wave: 'story.wave', loupe: 'place.loupe',
};
/** Rang de superposition : à la même place, l'élément le plus haut est celui que l'on touche */
const Z: Record<JournalKind, number> = {
  title: 9, subtitle: 9, dedication: 9, names: 9, date: 9, coords: 9, text: 9, attribution: 8, legend: 8, qr: 8, wave: 8, loupe: 8, marker: 7, plate: 5, ornament: 4, sky: 2, illustration: 1, map: 1,
};
/** Libellé lu par les lecteurs d'écran : « Titre : Blois, toucher pour modifier » */
const LABEL: Record<JournalKind, string> = {
  title: 'Titre', subtitle: 'Sous-titre', dedication: 'Dédicace', names: 'Noms', date: 'Date', coords: 'Coordonnées', marker: 'Repère', map: 'Carte',
  illustration: 'Illustration', plate: 'Plaque des textes', ornament: 'Ornements', sky: 'Ciel du jour J', attribution: 'Mention des sources', legend: 'Légende des lieux', text: 'Texte', qr: 'Code QR', wave: 'Onde sonore', loupe: 'Loupe',
};
export const labelOf = (e: JournalEntry, text?: string): string => `${LABEL[e.kind]}${text ? ' : ' + text : ''}, toucher pour modifier`;

const push = (e: JournalEntry) => { ui.journal!.push(e); };
export const journal = {
  /** Emprise d'un élément dans la transformation courante du contexte */
  box(ctx: Ctx, key: string, x1: number, y1: number, x2: number, y2: number, kind: JournalKind = kindOf(key)) {
    const m = ctx.getTransform(), P = [[x1, y1], [x2, y1], [x1, y2], [x2, y2]].map(([x, y]) => [m.a * x + m.c * y + m.e, m.b * x + m.d * y + m.f]);
    const xs = P.map(p => p[0]), ys = P.map(p => p[1]);
    push({key, kind, section: SECTION_OF[kind], bbox: {x1: Math.min(...xs), y1: Math.min(...ys), x2: Math.max(...xs), y2: Math.max(...ys)}});
  },
  /** Emprise d'un rectangle de la mise en page (déjà en pixels du canevas) */
  rect(key: string, kind: JournalKind, r: Rect | undefined | null) {
    if (!r || !(r.w > 0) || !(r.h > 0)) return;
    push({key, kind, section: SECTION_OF[kind], bbox: {x1: r.x, y1: r.y, x2: r.x + r.w, y2: r.y + r.h}});
  },
};

/** Éléments qui viennent de la mise en page elle-même : carte(s), illustration, ciel, plaque du gabarit, ornements */
export function journalLayout(g: Geom): void {
  if (!ui.journal) return;
  if (g.illus) journal.rect('illustration', 'illustration', g.illus);
  const views = g.places?.length ? g.places.map(p => p.rect) : (g.map && g.map.w > 0 ? [g.map] : []);
  views.forEach((r, i) => journal.rect('map' + (i || ''), 'map', r));
  if (g.sky) journal.rect('sky', 'sky', g.sky);
  const o = doc.style.ornaments;
  if (doc.kind !== 'illustration' && o && (o.scale || o.compass || o.grid)) views.forEach((r, i) => journal.rect('ornament' + (i || ''), 'ornament', r));
  if (g.box) journal.rect('plate', 'plate', g.box);
}

/** Élément le plus haut sous le point (x, y) du canevas, ou null ; à rang égal, le plus petit */
export function pickEntry(entries: readonly JournalEntry[], x: number, y: number): JournalEntry | null {
  let best: JournalEntry | null = null, bz = -1, ba = Infinity;
  for (const e of entries) {
    const b = e.bbox; if (x < b.x1 || x > b.x2 || y < b.y1 || y > b.y2 || !(b.x2 > b.x1)) continue;
    const z = Z[e.kind], a = (b.x2 - b.x1) * (b.y2 - b.y1);
    if (z > bz || (z === bz && a < ba)) { best = e; bz = z; ba = a; }
  }
  return best;
}
