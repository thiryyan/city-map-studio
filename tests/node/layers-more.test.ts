// Calques du lot 4 (#187) : métro et tramway, nature, ferries ; ponts et tunnels. Défauts sans effet (calques masqués, tunnels estompés,
// ponts sans liseré : aucune migration), couleurs tirées des teintes existantes, valeurs relues par le schéma.
import {describe, expect, test} from 'vitest';
import {DEFAULT_DOC} from '../../src/core/doc/schema.js';
import {parseDoc} from '../../src/core/doc/poster-doc.js';

const schemaVersion = 2;
import {extraColors, NATURE_MIX} from '../../src/render/layer-paint.js';
import {mix} from '../../src/core/color.js';
import {TUNNEL_STYLES} from '../../src/content/enums.js';

describe('calques du lot 4', () => {
  test('par défaut : nouveaux calques masqués, ponts sans liseré, tunnels estompés, intensité pleine', () => {
    const s = DEFAULT_DOC.style;
    expect([s.layers.transit, s.layers.nature, s.layers.ferry]).toEqual([false, false, false]);
    expect([s.trace.bridges, s.trace.tunnels]).toEqual([false, 'faded']);
    expect([s.layerTone.transit, s.layerTone.nature, s.layerTone.ferry]).toEqual([1, 1, 1]);
  });
  test('un document d\'avant le lot 4 se relit avec ces défauts, sans migration', () => {
    const old = JSON.parse(JSON.stringify(DEFAULT_DOC)); old.schemaVersion = schemaVersion;
    delete old.style.layers.transit; delete old.style.layers.nature; delete old.style.layers.ferry;
    delete old.style.trace.bridges; delete old.style.trace.tunnels; delete old.style.layerTone.ferry;
    const d = parseDoc(old);
    expect(d.style.layers).toEqual(DEFAULT_DOC.style.layers); expect(d.style.trace).toEqual(DEFAULT_DOC.style.trace); expect(d.style.layerTone).toEqual(DEFAULT_DOC.style.layerTone);
  });
  test('valeurs relues et bornées par le schéma', () => {
    for (const t of TUNNEL_STYLES) { const o = JSON.parse(JSON.stringify(DEFAULT_DOC)); o.schemaVersion = schemaVersion; o.style.trace.tunnels = t; expect(parseDoc(o).style.trace.tunnels).toBe(t); }
    const o = JSON.parse(JSON.stringify(DEFAULT_DOC)); o.schemaVersion = schemaVersion; o.style.trace.tunnels = 'nope'; o.style.layerTone.nature = 0;
    const d = parseDoc(o); expect(d.style.trace.tunnels).toBe('faded'); expect(d.style.layerTone.nature).toBeGreaterThanOrEqual(0.15);
  });
  test('couleurs : métro à la teinte des voies ferrées, nature plus pâle que les parcs ; l\'intensité les fond dans la terre', () => {
    const c = DEFAULT_DOC.style.colors, x = extraColors(c, DEFAULT_DOC.style.layerTone);
    expect(x.transit).toBe(c.rail); expect(x.nature).toBe(mix(c.land, c.park, NATURE_MIX));
    const y = extraColors(c, {...DEFAULT_DOC.style.layerTone, transit: 0.5, nature: 0.5});
    expect(y.transit).toBe(mix(c.land, c.rail, 0.5)); expect(y.nature).not.toBe(x.nature);
  });
});
