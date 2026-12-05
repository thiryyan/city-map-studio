// Ordre des calques (#187, lot 9) : ordre d'origine par défaut ; liste lue indulgemment (doublons écartés, inconnus retirés, manquants remis
// à leur rang) ; relecture.
import {describe, expect, test} from 'vitest';
import {DEFAULT_DOC, fullOrder, normDoc} from '../../src/core/doc/schema.js';
import {LAYER_ORDER} from '../../src/content/enums.js';

const read = (o: unknown) => { const d = JSON.parse(JSON.stringify(DEFAULT_DOC)); d.style.layerOrder = o; return normDoc(d).style.layerOrder; };

describe('ordre des calques', () => {
  test('ordre d\'origine par défaut, et pour un ancien document', () => {
    expect(DEFAULT_DOC.style.layerOrder).toEqual([...LAYER_ORDER]);
    const old = JSON.parse(JSON.stringify(DEFAULT_DOC)); delete old.style.layerOrder;
    expect(normDoc(old).style.layerOrder).toEqual([...LAYER_ORDER]);
  });
  test('un ordre complet est gardé tel quel', () => expect(read(['roads', 'rail', 'buildings', 'water', 'parks'])).toEqual(['roads', 'rail', 'buildings', 'water', 'parks']));
  test('doublons écartés, manquants remis à leur rang, inconnus retirés', () => {
    expect(fullOrder(['water', 'water', 'parks'])).toEqual(['water', 'parks', 'buildings', 'rail', 'roads']);
    expect(fullOrder(['roads', 'parks'])).toEqual(['roads', 'water', 'buildings', 'rail', 'parks']);
    expect(read(['buildings', 'zzz', 'parks'])).toHaveLength(5);
    expect(new Set(read(['buildings', 'zzz', 'parks']))).toEqual(new Set(LAYER_ORDER));
    expect(read('n\'importe quoi')).toEqual([...LAYER_ORDER]);
  });
});
