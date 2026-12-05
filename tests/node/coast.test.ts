// Ligne de côte (#187, lot 8) : sans trait par défaut ; ancien document sans le champ ; bornes.
import {describe, expect, test} from 'vitest';
import {DEFAULT_DOC, normDoc} from '../../src/core/doc/schema.js';

describe('ligne de côte', () => {
  test('sans trait par défaut, sans double trait', () => expect(DEFAULT_DOC.style.coast).toEqual({width: 0, double: false}));
  test('un ancien document sans le champ reçoit le défaut ; les bornes sont tenues', () => {
    const old = JSON.parse(JSON.stringify(DEFAULT_DOC)); delete old.style.coast;
    expect(normDoc(old).style.coast).toEqual({width: 0, double: false});
    old.style.coast = {width: 9, double: true};
    expect(normDoc(old).style.coast.width).toBeLessThanOrEqual(3);
  });
});
