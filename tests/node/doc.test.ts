// PosterDoc (#118, version 2 : #125) : document versionné, anciennes versions converties, versions futures refusées.
import {describe, expect, test} from 'vitest';
import {parseDoc, SCHEMA_VERSION, toDoc} from '../../src/core/doc/poster-doc.js';
import {DEFAULT_DOC} from '../../src/core/doc/schema.js';
import {D, FALLBACK_DOC} from './support.js';

describe('toDoc / parseDoc (version 2)', () => {
  test('toDoc : document de la version courante, copie indépendante', () => {
    const s = D({texts: {title: 'Blois'}}), d = toDoc(s); s.texts.title = 'Autre';
    expect(d.schemaVersion).toBe(SCHEMA_VERSION); expect(SCHEMA_VERSION).toBe(2);
    expect(d.texts.title).toBe('Blois');
  });
  test('parseDoc : aller-retour sans perte', () => {
    const s = D({style: {layout: 'classic', theme: 'night'}, texts: {title: 'Tours'}});
    expect(parseDoc(JSON.parse(JSON.stringify(toDoc(s))))).toEqual(s);
  });
  test('parseDoc : valeurs forgées corrigées champ par champ, jamais rejetées en bloc', () => {
    const s = parseDoc({schemaVersion: 2, texts: {title: 'Ancien'}, output: {format: 'A0'}, places: {zoom: 'x'}});
    expect(s.texts.title).toBe('Ancien'); expect(s.output.format).toBe('a4'); expect(typeof s.places.zoom).toBe('number');
  });
});

describe('versions antérieures', () => {
  test('version 0 : état nu d\'avant #118 converti en version 2', () => {
    const s = parseDoc({texts: {title: 'Ancien'}, format: 'A0', zoom: 'x', theme: 'nuit', mode: 'illus'});
    expect(s.texts.title).toBe('Ancien'); expect(s.output.format).toBe('a4'); expect(s.style.theme).toBe('night'); expect(s.kind).toBe('illustration');
    expect(s.schemaVersion).toBe(2);
  });
  test('version 1 : enveloppe { schemaVersion: 1, poster } convertie ; le moteur n\'est plus dans le document', () => {
    const s = parseDoc({schemaVersion: 1, poster: {engine: 'file', layout: 'classic', waterMult: 2, orient: 'landscape', fx: {glow: true}, focusR: 40, orn: {scale: true}, coordFormat: 'dms'}});
    expect(s.style.layout).toBe('classic'); expect(s.style.waterScale).toBe(2); expect(s.output.orientation).toBe('landscape');
    expect(s.style.effects.glow).toBe(true); expect(s.style.focusRadius).toBe(40); expect(s.style.ornaments.scale).toBe(true);
    expect(s.style.typography.coordFormat).toBe('dms'); expect((s as Record<string, unknown>).engine).toBeUndefined();
  });
  test('document par défaut v1 → les valeurs par défaut v2', () => { expect(parseDoc({schemaVersion: 1, poster: {}})).toEqual(FALLBACK_DOC()); });
});

describe('refus', () => {
  test('version future refusée avec le message actuel ; enveloppe invalide refusée', () => {
    expect(() => parseDoc({schemaVersion: 3, poster: {}})).toThrow(/version plus récente/);
    expect(() => parseDoc({schemaVersion: 1, poster: 'x'})).toThrow(/document invalide/);
    expect(() => parseDoc({schemaVersion: 'x'})).toThrow(/document invalide/);
    expect(() => parseDoc(null)).toThrow(/document invalide/);
    expect(() => parseDoc([1])).toThrow(/document invalide/);
  });
});
