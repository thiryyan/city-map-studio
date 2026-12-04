// Variantes (#127) : neuf correctifs distincts, trois à carte propre et six à carte partagée, déterministes, fidèles au type d'affiche.
import {describe, expect, test} from 'vitest';
import {applyVariant, changesMap, generateVariants, OWN_MAP_COUNT, styleWith, VARIANT_COUNT} from '../../src/features/variants.js';
import {D} from './support.js';

const key = (d: ReturnType<typeof D>, p: Parameters<typeof styleWith>[1]) => JSON.stringify(styleWith(d.style, p));

describe('génération des Variantes', () => {
  const doc = D();
  const vs = generateVariants(doc, 0);

  test('basculer la dorure ou la lueur ne rebat pas les ambiances et gabarits proposés (#182)', () => {
    const d2 = D(); d2.style.effects.glow = !d2.style.effects.glow; d2.style.effects.foil = !d2.style.effects.foil;
    const pick = (l: ReturnType<typeof generateVariants>) => l.map(v => JSON.stringify([v.patch.theme, v.patch.layout, v.patch.ambiance]));
    expect(pick(generateVariants(d2, 0))).toEqual(pick(vs));
  });
  test('neuf variantes, dont trois à carte propre et six à carte partagée', () => {
    expect(vs).toHaveLength(VARIANT_COUNT);
    expect(vs.filter(v => v.needsOwnMap)).toHaveLength(OWN_MAP_COUNT);
    expect(vs.filter(v => !v.needsOwnMap)).toHaveLength(VARIANT_COUNT - OWN_MAP_COUNT);
  });
  test('les six cartes partagées passent en premier (affichage progressif)', () => {
    expect(vs.slice(0, 6).every(v => !v.needsOwnMap)).toBe(true);
    expect(vs.slice(6).every(v => v.needsOwnMap)).toBe(true);
  });
  test('jamais deux fois le même résultat, jamais l\'état courant', () => {
    const keys = vs.map(v => key(doc, v.patch));
    expect(new Set(keys).size).toBe(VARIANT_COUNT);
    expect(keys).not.toContain(JSON.stringify(doc.style));
    expect(new Set(vs.map(v => v.id)).size).toBe(VARIANT_COUNT);
  });
  test('needsOwnMap dit vrai : la carte change ou non', () => {
    for (const v of vs) expect(changesMap(doc, v.patch)).toBe(v.needsOwnMap);
    // les cartes propres ont des thèmes différents entre elles et de l'état courant
    const themes = vs.filter(v => v.needsOwnMap).map(v => applyVariant(doc, v).style.theme);
    expect(new Set([...themes, doc.style.theme]).size).toBe(OWN_MAP_COUNT + 1);
  });
  test('déterministe pour un même document et un même tirage ; un autre tirage donne d\'autres variantes', () => {
    expect(generateVariants(D(), 0)).toEqual(vs);
    const next = generateVariants(doc, 1);
    expect(next).toHaveLength(VARIANT_COUNT);
    expect(next.map(v => v.id)).not.toEqual(vs.map(v => v.id));
  });
  test('chaque variante a un nom accessible numéroté', () => {
    vs.forEach((v, i) => expect(v.label).toMatch(new RegExp(`^Variante ${i + 1} : .+`)));
  });
  test('adopter une variante ne change que le style', () => {
    const next = applyVariant(doc, vs[0]);
    expect(next.texts).toEqual(doc.texts); expect(next.places).toEqual(doc.places); expect(next.output).toEqual(doc.output);
    expect(next.style).not.toEqual(doc.style);
  });
  test('les gabarits partagés gardent le cadre de la carte ; Deux lieux et Ciel ne sont jamais proposés', () => {
    for (let seed = 0; seed < 6; seed++) for (const v of generateVariants(doc, seed))
      expect(['diptych', 'sky']).not.toContain(applyVariant(doc, v).style.layout);
  });
});

describe('respect du type d\'affiche', () => {
  test('illustration seule : neuf variantes sans carte, gabarit ni repère', () => {
    const illus = D({kind: 'illustration'}), vs = generateVariants(illus, 0);
    expect(vs).toHaveLength(VARIANT_COUNT);
    for (const v of vs) {
      expect(v.needsOwnMap).toBe(false);
      expect(v.patch.layout).toBeUndefined(); expect(v.patch.markerStyle).toBeUndefined(); expect(v.patch.theme).toBeUndefined(); expect(v.patch.ornaments).toBeUndefined();
    }
  });
  test('carte + illustration : jamais de gabarit (la composition en tient lieu)', () => {
    const mix = D({kind: 'map-illustration'});
    for (const v of generateVariants(mix, 0)) expect(v.patch.layout).toBeUndefined();
    expect(generateVariants(mix, 0)).toHaveLength(VARIANT_COUNT);
  });
  test('l\'orientation paysage donne aussi neuf variantes', () => {
    expect(generateVariants(D({output: {orientation: 'landscape'}}), 0)).toHaveLength(VARIANT_COUNT);
  });
  test('partant de n\'importe quel gabarit, neuf variantes distinctes', () => {
    for (const layout of ['classic', 'medallion', 'polaroid', 'typo']) {
      const d = D({style: {layout}}), vs = generateVariants(d, 2);
      expect(vs).toHaveLength(VARIANT_COUNT); expect(new Set(vs.map(v => key(d, v.patch))).size).toBe(VARIANT_COUNT);
    }
  });
});
