// Saisie des coordonnées (#150, dette de test P1) : table de cas acceptés et refusés de `parseCoords` (src/core/geo/coords.ts).
import {describe, expect, test} from 'vitest';
import {parseCoords} from '../../src/core/geo/coords.js';

const close = (a: number, b: number) => expect(a).toBeCloseTo(b, 6);
const BLOIS = {lat: 47.5861, lon: 1.3359};
// DMS de Blois : 47°35'10" N, 1°20'9" E = 47,586111… ; 1,335833…
const DMS = {lat: 47 + 35 / 60 + 10 / 3600, lon: 1 + 20 / 60 + 9 / 3600};

describe('parseCoords : saisies acceptées', () => {
  const ok: [string, string, {lat: number; lon: number}][] = [
    ['décimal, virgule de séparation', '47.5861, 1.3359', BLOIS],
    ['décimal, espace seul', '47.5861 1.3359', BLOIS],
    ['décimal, virgule décimale française et point-virgule', '47,5861 ; 1,3359', BLOIS],
    ['décimal négatif', '-33.8688, 151.2093', {lat: -33.8688, lon: 151.2093}],
    ['décimal avec hémisphères suffixes', '47.5861N 1.3359E', BLOIS],
    ['hémisphère Sud et Ouest (W)', '47.5 S, 1.3 W', {lat: -47.5, lon: -1.3}],
    ['hémisphère Ouest en français (O)', '47.5 N, 1.3 O', {lat: 47.5, lon: -1.3}],
    ['hémisphères intervertis : l\'hémisphère décide', '1.3 E 47.5 N', {lat: 47.5, lon: 1.3}],
    ['degrés entiers avec hémisphère', '47°N 1°W', {lat: 47, lon: -1}],
    ['DMS suffixé', '47°35\'10"N 1°20\'9"E', DMS],
    ['DMS préfixé', 'N 47°35\'10" E 1°20\'9"', DMS],
    ['DMS, Ouest en français', '47°35\'10" N, 1°20\'9" O', {lat: DMS.lat, lon: -DMS.lon}],
    ['DM (degrés, minutes décimales)', '47°35.17\'N, 1°20.15\'E', {lat: 47 + 35.17 / 60, lon: 1 + 20.15 / 60}],
    ['DMS sud-est', '33°52\'S 151°12\'E', {lat: -(33 + 52 / 60), lon: 151.2}],
    ['limite : latitude 85°', '85, 1', {lat: 85, lon: 1}],
    ['limite : latitude −85°', '-85, -180', {lat: -85, lon: -180}],
    ['zéro séparé par une espace', '0 0', {lat: 0, lon: 0}],
    ['lien Google Maps (@lat,lon,zoom)', 'https://www.google.com/maps/@47.5861,1.3359,15z', BLOIS],
    ['lien Google Maps d\'un lieu', 'https://www.google.com/maps/place/Blois/@47.5861,1.3359,13z/data=!3m1', BLOIS],
    ['lien Google Maps (?q=lat,lon)', 'https://www.google.com/maps?q=47.5861,1.3359', BLOIS],
    ['lien Google Maps (?q= avec virgule encodée)', 'https://www.google.com/maps?q=47.5861%2C1.3359', BLOIS],
    ['lien Google Maps (?ll=)', 'https://maps.google.com/?ll=47.5861,1.3359', BLOIS],
    ['lien OpenStreetMap (#map=zoom/lat/lon)', 'https://www.openstreetmap.org/#map=15/47.5861/1.3359', BLOIS],
    ['lien OpenStreetMap (mlat / mlon : le repère l\'emporte sur la vue)', 'https://www.openstreetmap.org/?mlat=47.5861&mlon=1.3359#map=15/47.5/1.3', BLOIS],
    ['espaces autour', '   47.5861,1.3359  ', BLOIS],
  ];
  test.each(ok)('%s : « %s »', (_n, input, want) => {
    const r = parseCoords(input); close(r.lat, want.lat); close(r.lon, want.lon);
  });
});

describe('parseCoords : saisies refusées, avec le message qui guide', () => {
  const HEMI = 'Indiquez une latitude (N/S) et une longitude (E/O).', FORMAT = /^Format non reconnu/, LIMITS = /hors limites/, MIN = /Minutes et secondes/;
  const ko: [string, string, string | RegExp][] = [
    ['vide', '', 'Saisissez des coordonnées.'],
    ['espaces seuls', '   ', 'Saisissez des coordonnées.'],
    ['du texte', 'Blois', FORMAT],
    ['un seul nombre', '47.5', FORMAT],
    ['nombre impair de valeurs', '1 2 3', FORMAT],
    ['trop de valeurs (altitude ou zoom collés)', '47.5861,1.3359,15', FORMAT],
    ['hémisphère dupliqué (deux N)', '47.5 N, 1.3 N', HEMI],
    ['hémisphère dupliqué (deux E)', '47.5 E, 1.3 E', HEMI],
    ['hémisphère manquant sur la longitude', '47.5 N 1.3', HEMI],
    ['hémisphère manquant sur la latitude', '47.5 1.3 E', HEMI],
    ['un hémisphère seul', 'N47.5', HEMI],
    ['minutes ≥ 60', '47°75\'N 1°E', MIN],
    ['minutes = 60', '47 60\' N 1 E', MIN],
    ['secondes ≥ 60', '47°35\'60"N 1°E', MIN],
    ['latitude au-delà de 85°', '86, 1', LIMITS],
    ['latitude juste au-delà de 85°', '85.01, 1', LIMITS],
    ['latitude −86°', '-86, 1', LIMITS],
    ['longitude au-delà de 180°', '47, 181', LIMITS],
    ['pôle (90°)', '90 N 0 E', LIMITS],
    ['latitude hors limites en DMS', '89°N 1°E', LIMITS],
  ];
  test.each(ko)('%s : « %s »', (_n, input, msg) => {
    if (typeof msg === 'string') expect(() => parseCoords(input)).toThrow(msg); else expect(() => parseCoords(input)).toThrow(msg);
  });
  test('ambiguïté connue : « 0,0 » et « 90,0 » se lisent comme un seul nombre décimal français (refus), « 0 0 » est accepté', () => {
    expect(() => parseCoords('0,0')).toThrow(FORMAT); expect(() => parseCoords('90,0')).toThrow(FORMAT);
    expect(parseCoords('0 0')).toEqual({lat: 0, lon: 0});
  });
  test('la valeur d\'entrée n\'est jamais modifiée et le résultat est toujours fini', () => {
    for (const [, i] of [['', '47.5861,1.3359'], ['', '33°52\'S 151°12\'E']] as const) { const r = parseCoords(i); expect(Number.isFinite(r.lat) && Number.isFinite(r.lon)).toBe(true); }
  });
});
