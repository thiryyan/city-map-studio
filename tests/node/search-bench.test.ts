// Banc de requêtes de la recherche (#182) : saisies réalistes d'utilisateurs, chacune avec le ou les résultats acceptables, qui doivent figurer dans les 3 premiers.
// Sert à mesurer chaque réglage de la recherche (src/core/search.ts, src/content/search-terms.ts) plutôt qu'à tâtonner.
import {describe, expect, test} from 'vitest';
import {settings} from '../../src/content/settings.js';
import {core, matchRanges} from '../../src/core/search.js';
import {searchHits} from '../../src/features/search-settings.js';
import type {Setting} from '../../src/content/settings.js';

/** Réponses dans l'ordre de la palette : les premières, puis « Afficher les autres » */
const searchSettings = (all: readonly Setting[], q: string): Setting[] => { const r = searchHits(all, q); return [...r.top, ...r.more].map(h => h.s); };

const BANC: [string, string[]][] = [
  ['titre', ['story.text.title']], ['date', ['story.text.date']], ['noms', ['story.text.names']], ['dedicace', ['story.text.dedication']],
  ['sous titre', ['story.text.subtitle']], ['ville', ['story.text.title', 'place.search']], ['adresse', ['place.search']],
  ['taille titre', ['story.size.title']], ['plus gros', ['story.size.all']], ['agrandir texte', ['story.size.all']], ['texte trop petit', ['story.size.all']],
  ['dore', ['look.effects.foil']], ['dorure', ['look.effects.foil']], ['or', ['look.effects.foil']], ['neon', ['look.effects.glow', 'look.theme.neon']],
  ['sombre', ['look.theme.']], ['couleurs', ['look.colors']], ['fond', ['look.texture.none', 'look.colors', 'look.plates.alpha']],
  ['exporter pdf', ['object.export.pdf']], ['imprimer', ['object.export.pdf', 'object.export']], ['telecharger', ['object.export', 'object.export.pdf', 'object.export.png']],
  ['partager', ['object.share', 'object.gift']], ['annuler', ['bar.undo']], ['refaire', ['bar.redo']],
  ['mariage', ['look.ambiance.mariage']], ['naissance', ['look.ambiance.naissance']], ['voyage', ['look.ambiance.voyage', 'look.layout.travel', 'look.duo.voyage']],
  ['qr', ['story.sound']], ['musique', ['story.wave', 'story.sound']], ['gps', ['story.show.coords', 'story.coords.manual', 'place.geo']], ['coordonnees', ['story.show.coords', 'story.coords.manual', 'story.coords.format']],
  ['riviere', ['look.trace.water', 'look.effects.hatch']], ['police', ['look.duo.', 'story.size.']], ['papier', ['look.texture.', 'look.paper.']],
  ['coeur', ['look.layout.heart', 'place.marker.style.heart']], ['cadre', ['look.layout.classic', 'look.form.margin']], ['marge', ['look.form.margin']],
  ['itineraire', ['place.route.show', 'place.route.gpx']], ['randonnee', ['place.route.gpx']], ['etoiles', ['place.sky.lines', 'place.sky.when']], ['lune', ['place.sky.moon']],
  ['video', ['object.video']], ['mur', ['object.mockup']], ['sauvegarder', ['object.backup', 'object.saves', 'object.cfg']], ['flou', ['look.focus.halo']],
  ['pointilles', ['place.route.dash', 'look.effects.dots']], ['rose des vents', ['look.ornaments.compass']], ['echelle', ['look.ornaments.scale', 'place.zoom']],
  ['illustration', ['look.illustration']], ['express', ['story.express']], ['zoom', ['place.zoom', 'look.illus.zoom']], ['gabarit', ['look.layout.classic', 'look.layout.souvenir']],
  ['repere', ['place.marker.']], ['ombre', ['look.plates.off']], ['train', ['look.layers.rail']], ['parcs', ['look.layers.parks', 'look.effects.parkHatch']],
];

describe('polices : un raccourci vers la police du titre et vers celle du texte', () => {
  const all = settings(), first = (q: string, n: number) => searchHits(all, q).top.slice(0, n).map(h => h.s.id);
  test.each(['police', 'polices', 'typo', 'changer de police'])('« %s » : les deux polices dans les premières réponses, avant les duos', q => {
    const top = first(q, 3);
    expect(top, q).toContain('look.font.title'); expect(top, q).toContain('look.font.text');
  });
  test('« police du titre » et « police du texte » mènent chacune à la leur, en premier', () => {
    expect(first('police du titre', 1)).toEqual(['look.font.title']);
    expect(first('police du texte', 1)).toEqual(['look.font.text']);
  });
  test('elles mènent à « Plus de réglages › Textes » de L\'allure', () => {
    const s = settings().find(x => x.id === 'look.font.title')!;
    expect([s.step, s.sel]).toEqual(['look', '#font-title-seg']);
  });
});

describe('banc de requêtes', () => {
  const all = settings();
  test.each(BANC)('« %s » : un résultat attendu dans les 3 premiers', (q, ok) => {
    const top = searchSettings(all, q).slice(0, 3).map(s => s.id);
    expect(top.some(id => ok.some(o => o.endsWith('.') ? id.startsWith(o) : id === o)), `${q} → ${top.join(', ')}`).toBe(true);
  });
  test('peu de résultats affichés d\'emblée : au plus 12 pour une saisie courante', () => {
    for (const [q] of BANC) expect(searchHits(all, q).top.length, q).toBeLessThanOrEqual(12);
  });
});

describe('aides de la recherche', () => {
  test('mots de liaison ignorés quand il reste d\'autres mots', () => {
    expect(core('je veux changer la taille du titre')).toBe('taille titre');
    expect(core('plus')).toBe('plus');
  });
  test('« cœur » se trouve en tapant « coeur »', () => {
    expect(searchSettings(settings(), 'coeur').some(s => s.id === 'look.layout.heart')).toBe(true);
  });
  test('la partie trouvée est repérée sans tenir compte des accents', () => {
    expect(matchRanges('Épaisseur de l’itinéraire', 'itineraire')).toEqual([[15, 25]]);
    expect(matchRanges('Taille du titre', 'taille titre')).toEqual([[0, 6], [10, 15]]);
  });
  test('les réponses faibles ne noient pas les bonnes (« tra » ne remonte pas « illustration »)', () => {
    expect(searchSettings(settings(), 'tra').some(s => /illustration/i.test(s.label))).toBe(false);
  });
});
