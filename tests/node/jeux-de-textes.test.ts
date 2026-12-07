// Jeux de textes (#199) : lecture et écriture du fichier .txt, noms reconnus, bornes
import {describe, expect, test} from 'vitest';
import {parseTxt, SET_FIELDS, toTxt, txtName, VALUE_MAX, type TextSet} from '../../src/features/text-sets.js';

const full: TextSet['texts'] = {title: 'Tours', subtitle: 'Indre-et-Loire', dedication: 'Là : où tout a commencé', names: 'Léa & Tom', date: 'Le 1er mai 2024', coordsManual: '', label1: 'Notre rencontre', label2: 'Notre mariage'};

describe('fichier .txt des textes', () => {
  test('aller-retour : tous les textes reviennent tels quels, deux-points compris', () => {
    const r = parseTxt(toTxt(full, 'Mon jeu'));
    expect(r.texts).toEqual(full); expect(r.ignored).toBe(0); expect(r.name).toBe('Mon jeu');
  });
  test('une ligne par texte, avec son nom ; en-têtes en commentaire', () => {
    const t = toTxt(full, 'x').split('\r\n');
    expect(t.filter(l => l.startsWith('#'))).toHaveLength(2);
    expect(t.filter(l => l && !l.startsWith('#'))).toHaveLength(SET_FIELDS.length);
  });
  test('noms reconnus sans accents ni casse ; synonymes ; lignes inconnues comptées ; BOM et fins de ligne Windows', () => {
    const r = parseTxt('﻿TITRE : Blois\r\nsous-titre: Loir-et-Cher\r\nDEDICACE :Pour toi\nNom: Alice\nCoordonnées affichées : 47° N\nLegende 1 : Ici\nCouleur : rouge\nsans deux points\n');
    expect(r.texts).toEqual({title: 'Blois', subtitle: 'Loir-et-Cher', dedication: 'Pour toi', names: 'Alice', coordsManual: '47° N', label1: 'Ici'});
    expect(r.ignored).toBe(2);
  });
  test('un texte vide dans le fichier vide le champ ; un champ absent n\'est pas touché', () => {
    const r = parseTxt('Noms :\nDate : Le 2 mai');
    expect(r.texts).toEqual({names: '', date: 'Le 2 mai'}); expect('title' in r.texts).toBe(false);
  });
  test('texte trop long borné ; fichier sans texte reconnu : rien', () => {
    expect(parseTxt('Titre : ' + 'a'.repeat(1000)).texts.title).toHaveLength(VALUE_MAX);
    expect(Object.keys(parseTxt('bonjour\n# rien').texts)).toHaveLength(0);
  });
  test('nom du fichier : titre, noms, date et heure : deux exports ne portent jamais le même nom', () => {
    const a = txtName('Tours Léa & Tom', new Date('2026-12-07T18:30:05Z')), b = txtName('Tours Léa & Tom', new Date('2026-12-07T18:30:06Z'));
    expect(a).toBe('textes-tours-lea-tom-20261207-183005.txt'); expect(b).not.toBe(a);
    expect(txtName('', new Date('2026-12-07T18:30:05Z'))).toBe('textes-ville-20261207-183005.txt');
  });
});
