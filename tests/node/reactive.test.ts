// Objets d'état réactifs (#126) : champs lisibles comme des signals, identité de l'objet conservée.
import {effect} from '@preact/signals-core';
import {describe, expect, test} from 'vitest';
import {makeReactive} from '../../src/core/reactive.js';

describe('makeReactive', () => {
  test('un effet qui lit un champ est relancé quand il change, pas quand on réécrit la même valeur', () => {
    const o = makeReactive({a: 1, b: 'x'}), seen: number[] = [];
    const stop = effect(() => { seen.push(o.a); });
    o.a = 2; o.a = 2; o.b = 'y';
    expect(seen).toEqual([1, 2]);
    stop(); o.a = 3; expect(seen).toEqual([1, 2]);
  });
  test('l\'objet garde son identité, ses champs et sa sérialisation', () => {
    const base = {n: 0, list: ['a']}, o = makeReactive(base);
    expect(o).toBe(base); o.n = 5; o.list = ['b'];
    expect(JSON.parse(JSON.stringify(o))).toEqual({n: 5, list: ['b']});
    expect(Object.keys(o)).toEqual(['n', 'list']);
  });
});
