// Séries (#127) : une affiche de la Série = style commun + son affiche ; style partagé, lieux indépendants, validation, fichier, ZIP.
import {describe, expect, test} from 'vitest';
import {addItem, createSeries, moveItem, orderedItems, parseSeries, posterOf, removeItem, renameSeries, SERIES_MAX_ITEMS, seriesFile, seriesFileName, splitPoster} from '../../src/core/doc/series.js';
import {crc32, zipStore} from '../../src/core/zip.js';
import {D} from './support.js';

const base = () => D({texts: {title: 'Blois', date: 'Le 1er mai 2020'}, style: {theme: 'cream', layout: 'classic'}});
const place = (lat: number, lon: number) => ({center: {lat, lon}, zoom: 13, marker: {lat, lon}});

describe('modèle de Série', () => {
  test('créée depuis une affiche : un style commun et une affiche, posterOf la restitue à l\'identique', () => {
    const p = base(), s = createSeries(p, 'Nos villes');
    expect(s.items).toHaveLength(1); expect(s.order).toEqual([s.items[0].id]);
    expect(posterOf(s, s.items[0].id)).toEqual(p);
  });
  test('posterOf = style commun + lieux et textes de l\'affiche ; les lieux sont indépendants', () => {
    let s = createSeries(base(), 'Nos villes');
    const a = s.items[0].id, {series, id: b} = addItem(s, a); s = series;
    // la seconde affiche change de lieu et de titre
    const pb = posterOf(s, b); pb.texts.title = 'Paris'; pb.places = {...pb.places, ...place(48.85, 2.35)};
    s = splitPoster(s, b, pb).series;
    expect(posterOf(s, a).texts.title).toBe('Blois'); expect(posterOf(s, a).places.center.lat).toBeCloseTo(47.5861, 3);
    expect(posterOf(s, b).texts.title).toBe('Paris'); expect(posterOf(s, b).places.center.lat).toBeCloseTo(48.85, 2);
    expect(posterOf(s, a).style).toEqual(posterOf(s, b).style);   // style commun
  });
  test('un réglage de style change toute la Série ; un réglage de texte ou de lieu une seule affiche', () => {
    let s = createSeries(base(), 'Nos villes'); const a = s.items[0].id; const r = addItem(s, a); s = r.series; const b = r.id;
    const styled = posterOf(s, a); styled.style.theme = 'onyx'; styled.output.format = '10x15';
    const res = splitPoster(s, a, styled); expect(res.sharedChanged).toBe(true); s = res.series;
    expect(posterOf(s, b).style.theme).toBe('onyx'); expect(posterOf(s, b).output.format).toBe('10x15');
    const texted = posterOf(s, b); texted.texts.title = 'Lyon';
    const res2 = splitPoster(s, b, texted); expect(res2.sharedChanged).toBe(false); expect(res2.itemChanged).toBe(true);
    expect(posterOf(res2.series, a).texts.title).toBe('Blois');
  });
  test('rien ne change : la même Série est rendue (pas de nouvelle copie)', () => {
    const s = createSeries(base(), 'x'), r = splitPoster(s, s.items[0].id, posterOf(s, s.items[0].id));
    expect(r.series).toBe(s); expect(r.sharedChanged || r.itemChanged).toBe(false);
  });
  test('ajouter, réordonner, retirer ; la dernière affiche ne se retire pas ; bornes', () => {
    let s = createSeries(base(), 'S'); const a = s.items[0].id;
    const b = (() => { const r = addItem(s, a); s = r.series; return r.id; })(), c = (() => { const r = addItem(s, b); s = r.series; return r.id; })();
    expect(orderedItems(s).map(i => i.id)).toEqual([a, b, c]);
    s = moveItem(s, c, -2); expect(orderedItems(s).map(i => i.id)).toEqual([c, a, b]);
    s = moveItem(s, c, -1); expect(orderedItems(s).map(i => i.id)).toEqual([c, a, b]);   // déjà en tête
    s = removeItem(s, a); expect(orderedItems(s).map(i => i.id)).toEqual([c, b]);
    expect(removeItem(removeItem(s, b), c).items).toHaveLength(1);
    let big = createSeries(base(), 'B'); for (let i = 1; i < SERIES_MAX_ITEMS; i++) big = addItem(big).series;
    expect(() => addItem(big)).toThrow(/au plus/);
  });
  test('les modifications ne touchent pas la Série d\'origine', () => {
    const s = createSeries(base(), 'S'), snap = JSON.stringify(s);
    addItem(s); moveItem(s, s.items[0].id, 1); renameSeries(s, 'Autre');
    expect(JSON.stringify(s)).toBe(snap);
  });
});

describe('validation et fichier de configuration', () => {
  test('aller-retour par le fichier', () => {
    let s = createSeries(base(), 'Nos villes'); s = addItem(s).series;
    expect(parseSeries(JSON.parse(JSON.stringify(seriesFile(s))))).toEqual(s);
  });
  test('champs invalides corrigés, identifiants rendus uniques', () => {
    const s = addItem(createSeries(base(), 'Nos villes')).series;
    const raw = JSON.parse(JSON.stringify(s)); raw.items[1].id = raw.items[0].id; raw.shared.style.theme = 'inexistant'; raw.shared.output.format = 42; raw.name = '  Voyage  ';
    const p = parseSeries(raw);
    expect(new Set(p.items.map(i => i.id)).size).toBe(2);
    expect(p.shared.style.theme).toBe('souvenir'); expect(p.shared.output.format).toBe('a4'); expect(p.name).toBe('Voyage');
    expect(() => posterOf(p, p.items[1].id)).not.toThrow();
  });
  test('refus : aucune affiche, version plus récente, contenu inexploitable', () => {
    expect(() => parseSeries({items: []})).toThrow(/aucune affiche/);
    expect(() => parseSeries({schemaVersion: 99, items: [{}]})).toThrow(/plus récente/);
    for (const bad of [null, 'x', 12, [], {format: 'city-map-studio/serie'}]) expect(() => parseSeries(bad)).toThrow();
  });
  test('au plus 12 affiches à la lecture', () => {
    const raw = JSON.parse(JSON.stringify(createSeries(base(), 'S'))); raw.items = Array.from({length: 20}, (_, i) => ({id: `abcdef${i}xyz`.slice(0, 12), texts: {title: `V${i}`}}));
    expect(parseSeries(raw).items).toHaveLength(SERIES_MAX_ITEMS);
  });
  test('noms de fichier : serie-<nom>-<n>-<ville>', () => {
    const s = createSeries(D({texts: {title: 'Saint-Étienne'}}), 'Nos villes d\'été');
    expect(seriesFileName(s, 0, s.items[0], 'png')).toBe('serie-nos-villes-d-ete-1-saint-etienne.png');
    expect(seriesFileName(s, 2, s.items[0], 'pdf')).toBe('serie-nos-villes-d-ete-3-saint-etienne.pdf');
  });
});

describe('archive ZIP', () => {
  test('CRC-32 connu', () => { expect(crc32(new TextEncoder().encode('123456789'))).toBe(0xCBF43926); });
  test('structure : en-têtes, répertoire central, contenu intact, noms en UTF-8', async () => {
    const files = [{name: 'serie-a-1-blois.png', data: new Blob([new Uint8Array([1, 2, 3, 4])])}, {name: 'é.pdf', data: new Blob(['%PDF'])}];
    const z = new Uint8Array(await (await zipStore(files, new Date(2026, 10, 29, 12, 0, 0), async () => {})).arrayBuffer()), dv = new DataView(z.buffer);
    expect(dv.getUint32(0, true)).toBe(0x04034B50);                         // en-tête local
    expect([...z.subarray(30 + 19, 30 + 19 + 4)]).toEqual([1, 2, 3, 4]);    // contenu stocké tel quel
    const end = z.length - 22; expect(dv.getUint32(end, true)).toBe(0x06054B50); expect(dv.getUint16(end + 10, true)).toBe(2);   // deux fichiers
    const cd = dv.getUint32(end + 16, true); expect(dv.getUint32(cd, true)).toBe(0x02014B50);
    expect(dv.getUint32(cd + 16, true)).toBe(crc32(new Uint8Array([1, 2, 3, 4])));
    expect(new TextDecoder().decode(z.subarray(cd + 46, cd + 46 + 19))).toBe('serie-a-1-blois.png');
  });
});
