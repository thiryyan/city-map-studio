// Registre des réglages (#166, D8) : identifiants uniques, sections connues, cibles de l'inspecteur inchangées, options générées des catalogues.
// La correspondance registre ↔ panneau (chaque entrée désigne un élément présent, chaque data-k a une entrée) est vérifiée par le parcours 24.
import {describe, expect, test} from 'vitest';
import {AMBIANCES, MARKERS, TEXTURES, THEMES} from '../../src/content/config.js';
import {TYPO_TYPES} from '../../src/content/typo-types.js';
import {LAYOUT_LIST} from '../../src/content/layouts/index.js';
import {DENSITIES, LAYER_TREATMENTS, LINE_CAPS, PRINT_BOOSTS, PRINT_TONES, TUNNEL_STYLES} from '../../src/content/enums.js';
import {BASE_SETTINGS, inapplicable, pathOf, SECTIONS, selectorOf, settingById, settings} from '../../src/content/settings.js';

describe('registre des réglages', () => {
  test('identifiants uniques, sections connues, un sélecteur ou une commande pour chaque entrée', () => {
    const ids = settings().map(s => s.id);
    expect(ids.filter((id, i) => ids.indexOf(id) !== i)).toEqual([]);
    for (const s of settings()) {
      expect(SECTIONS[s.section], s.id).toBeDefined();
      expect(selectorOf(s) || s.cmd, s.id).toBeTruthy();
      if (s.kind === 'choice') expect(s.sel, s.id).toBeTruthy();
    }
  });
  test('taille : environ 200 entrées, dont une option par élément des catalogues', () => {
    const n = AMBIANCES.length + Object.keys(THEMES).length + LAYOUT_LIST.length + TYPO_TYPES.length + TEXTURES.length + MARKERS.length + DENSITIES.length + LINE_CAPS.length + TUNNEL_STYLES.length + PRINT_TONES.length + PRINT_BOOSTS.length + Object.values(LAYER_TREATMENTS).flat().length;
    expect(settings().length).toBe(BASE_SETTINGS.length + n);
    expect(settings().length).toBeGreaterThan(150); expect(settings().length).toBeLessThan(280);
  });
  test('cibles de l’inspecteur : celles de la table écrite à la main jusqu’à la 2.3.0 (« input[data-k=…] » devenu « [data-k=…] », même élément)', () => {
    const t = Object.fromEntries(BASE_SETTINGS.filter(s => s.journal).map(s => [s.journal, {step: s.step, focus: selectorOf(s)}]));
    expect(t).toEqual({
      'story.title': {step: 'story', focus: '[data-k="texts.title"]'},
      'story.subtitle': {step: 'story', focus: '[data-k="texts.subtitle"]'},
      'story.dedication': {step: 'story', focus: '[data-k="texts.dedication"]'},
      'story.names': {step: 'story', focus: '[data-k="texts.names"]'},
      'story.date': {step: 'story', focus: '[data-k="texts.date"]'},
      'story.coords': {step: 'story', focus: '#coordsManual'},
      'story.sound': {step: 'story', focus: '#qr-content, #sound summary'},
      'story.wave': {step: 'story', focus: '#sound summary'},
      'place.marker': {step: 'place', focus: '#marks .card.on, #marks .card'},
      'place.frame': {step: 'place', focus: '#zoom'},
      'place.loupe': {step: 'place', focus: '[data-k="style.loupe.on"]'},
      'place.sky': {step: 'place', focus: '#sky-when'},
      'place.places': {step: 'place', focus: '#btn-add-place'},
      'look.illustration': {step: 'look', focus: '#illustration-section button, #illustration-section input'},
      'look.plates': {step: 'look', focus: '#t-deco-seg .chip.on, #t-deco-seg .chip'},
      'look.ornaments': {step: 'look', focus: '[data-k="style.ornaments.scale"]'},
      'look.sources': {step: 'look', focus: '[data-k="style.attribution"]'},
    });
  });
  test('chemin affiché', () => {
    expect(pathOf(settingById('look.effects.outline')!)).toBe('L’allure › Plus de réglages › Effets');
    expect(pathOf(settingById('look.theme.onyx')!)).toBe('L’allure › Réglages de l’allure › Thème');
    expect(pathOf(settingById('bar.undo')!)).toBe('Barre d’actions');
    expect(pathOf(settingById('story.text.title')!)).toBe('L’histoire › Vos textes');
  });
  test('réglage sans objet : raison donnée selon le type d’affiche et le gabarit', () => {
    const fx = settingById('look.effects.hatch')!, lab = settingById('story.label1')!;
    expect(inapplicable(fx, {kind: 'map', layout: 'classic'})).toBe('');
    expect(inapplicable(fx, {kind: 'illustration', layout: 'classic'})).toMatch(/Sans objet/);
    expect(inapplicable(lab, {kind: 'map', layout: 'classic'})).toMatch(/Deux lieux/);
    expect(inapplicable(lab, {kind: 'map', layout: 'diptych'})).toBe('');
  });
});
