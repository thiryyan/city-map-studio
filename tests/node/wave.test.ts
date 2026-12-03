// Onde sonore (#167, D13) : réduction, échelle perceptive, quantification, codage sur signaux synthétiques (silence, sinus, rampe, clic isolé).
import {describe, expect, it} from 'vitest';
import {ALPHABET, barsOf, barsValid, clipRange, decodeBars, effectiveN, encodeBars, envelope, FLOOR_DB, LEVELS, reduceRms, resampleLevels, stretch, toLevels, WAVE_N, WAVE_RATE} from '../../src/core/wave.js';

const N = 8000;   // 1 s
const silence = new Float32Array(N);
const sine = (amp = 0.5, hz = 440, len = N) => Float32Array.from({length: len}, (_, i) => amp * Math.sin(2 * Math.PI * hz * i / WAVE_RATE));
const ramp = Float32Array.from({length: N}, (_, i) => i / N);
const click = (() => { const x = new Float32Array(N); x[4000] = 1; return x; })();

describe('réduction RMS', () => {
  it('silence : zéros', () => { expect([...reduceRms(silence, 10)].every(v => v === 0)).toBe(true); });
  it('sinus : RMS = amplitude / √2 dans chaque bloc', () => { for (const v of reduceRms(sine(0.5), 10)) expect(v).toBeCloseTo(0.5 / Math.SQRT2, 2); });
  it('rampe : blocs croissants', () => { const r = [...reduceRms(ramp, 10)]; for (let i = 1; i < r.length; i++) expect(r[i]).toBeGreaterThan(r[i - 1]); });
  it('clic isolé : un seul bloc non nul', () => { const r = [...reduceRms(click, 10)]; expect(r.filter(v => v > 0)).toHaveLength(1); expect(r[5]).toBeGreaterThan(0); });
  it('un extrait [début, fin) ne lit que cet intervalle', () => { const r = reduceRms(click, 4, 0, 4000); expect([...r].every(v => v === 0)).toBe(true); });
  it('autant de blocs que demandé, même pour un signal très court', () => { expect(reduceRms(new Float32Array(3), 10)).toHaveLength(10); });
});

describe('échelle perceptive (décibels, plancher −48 dB, 64 niveaux)', () => {
  it('silence : tous à 0', () => { expect(toLevels(reduceRms(silence, 20))).toEqual(Array(20).fill(0)); });
  it('sinus : tous au maximum, normalisé sur l\'extrait', () => { expect(new Set(toLevels(reduceRms(sine(0.1), 20)))).toEqual(new Set([LEVELS - 1])); });
  it('la normalisation rend le résultat indépendant du volume', () => { expect(toLevels(reduceRms(sine(0.9), 12))).toEqual(toLevels(reduceRms(sine(0.01), 12))); });
  it('−6 dB ≈ 7 niveaux de moins (63 niveaux sur 48 dB) ; −48 dB et au-delà : 0', () => {
    const l = toLevels([1, 0.5, 10 ** (FLOOR_DB / 20), 10 ** (-60 / 20), 0]);
    expect(l[0]).toBe(63); expect(l[1]).toBe(Math.round((42 / 48) * 63)); expect(l[2]).toBe(0); expect(l[3]).toBe(0); expect(l[4]).toBe(0);
  });
  it('rampe : niveaux croissants jusqu\'au maximum', () => { const l = toLevels(reduceRms(ramp, 10)); for (let i = 1; i < l.length; i++) expect(l[i]).toBeGreaterThanOrEqual(l[i - 1]); expect(l[9]).toBe(63); expect(l[0]).toBeLessThan(l[9] / 1.5); });
  it('clic isolé : un pic à 63, le reste au plancher', () => { const l = toLevels(reduceRms(click, 10)); expect(l.filter(v => v === 63)).toHaveLength(1); expect(l.filter(v => v === 0)).toHaveLength(9); });
  it('tous les niveaux restent entre 0 et 63', () => { for (const v of toLevels([0.3, 1e-9, 5, 0.001])) { expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThanOrEqual(63); } });
});

describe('codage : une lettre base64url par barre', () => {
  it('l\'alphabet a 64 lettres distinctes, sans « + », « / » ni « = »', () => { expect(ALPHABET).toHaveLength(64); expect(new Set(ALPHABET).size).toBe(64); expect(ALPHABET).not.toMatch(/[+/=]/); });
  it('80 barres = 80 caractères ; le niveau est l\'indice de la lettre', () => {
    const s = barsOf(sine(0.5, 440, 16000), 80); expect(s).toHaveLength(80); expect(s).toBe('_'.repeat(80));
    expect(encodeBars([0, 1, 26, 52, 62, 63])).toBe('ABa0-_');
  });
  it('aller-retour sans perte', () => { const l = Array.from({length: 64}, (_, i) => i); expect(decodeBars(encodeBars(l))).toEqual(l); });
  it('refuse tout caractère hors de l\'alphabet', () => { expect(decodeBars('AB+C')).toBeNull(); expect(decodeBars('AB C')).toBeNull(); expect(decodeBars('')).toEqual([]); });
  it('barsValid : longueur égale à n et alphabet', () => { expect(barsValid('A'.repeat(80), 80)).toBe(true); expect(barsValid('A'.repeat(79), 80)).toBe(false); expect(barsValid('A'.repeat(79) + '+', 80)).toBe(false); });
  it('du signal au texte pour chaque nombre de barres permis', () => { for (const n of WAVE_N) expect(barsOf(ramp, n)).toHaveLength(n); });
});

describe('extrait et frise', () => {
  it('envelope : n points entre 0 et 1, maximum à 1, silence à zéro', () => {
    const e = envelope(click, 300); expect(e).toHaveLength(300); expect(Math.max(...e)).toBe(1); expect(Math.min(...e)).toBe(0);
    expect([...envelope(silence)].every(v => v === 0)).toBe(true); expect(envelope(new Float32Array(0))).toHaveLength(300);
  });
  it('clipRange : 1 à 30 s, rangé dans le signal', () => {
    const total = 60 * WAVE_RATE;
    expect(clipRange(total, 10, 20)).toEqual([10 * WAVE_RATE, 20 * WAVE_RATE]);
    const [a, b] = clipRange(total, 0, 50); expect((b - a) / WAVE_RATE).toBe(30);   // 30 s au plus
    const [c, d] = clipRange(total, 5, 5.2); expect((d - c) / WAVE_RATE).toBe(1);   // 1 s au moins
    const [e, f] = clipRange(total, 58, 70); expect(f).toBe(total); expect((f - e) / WAVE_RATE).toBeLessThanOrEqual(12);
    expect(clipRange(0, 0, 1)).toEqual([0, 0]); expect(clipRange(total, NaN, NaN)[0]).toBe(0);
  });
});

describe('N barres et épaisseur minimale', () => {
  const thick = (widthMm: number) => (n: number) => widthMm / n * 0.6;
  it('conserve n quand les barres sont assez épaisses', () => { expect(effectiveN(80, thick(60))).toEqual({n: 80, reduced: false}); });
  it('réduit n (avec signalement) quand une barre serait plus fine que 0,3 mm', () => {
    const r = effectiveN(120, thick(40)); expect(r.reduced).toBe(true); expect(r.n).toBeLessThan(120); expect(thick(40)(r.n)).toBeGreaterThanOrEqual(0.3);
  });
  it('trop petit même à 40 barres : le plus petit nombre est gardé, signalé', () => { expect(effectiveN(80, thick(10))).toEqual({n: 40, reduced: true}); });
});

describe('resampleLevels', () => {
  it('garde la longueur demandée, le maximum des groupes à la réduction', () => {
    expect(resampleLevels([1, 5, 2, 9], 2)).toEqual([5, 9]); expect(resampleLevels([3, 7], 4)).toEqual([3, 3, 7, 7]); expect(resampleLevels([], 3)).toEqual([0, 0, 0]);
  });
});

// ---------- Schéma, Série, géométrie (#167) ----------
import {normDoc, defaultDoc} from '../../src/core/doc/schema.js';
import {createSeries, posterOf, splitPoster, addItem} from '../../src/core/doc/series.js';
import {BAR_FILL, waveCount, waveThickMm} from '../../src/core/wave-geom.js';

describe('schéma : champ wave sans migration (D6)', () => {
  it('un document sans onde reçoit les valeurs par défaut', () => {
    const w = normDoc({}).wave; expect(w.bars).toBe(''); expect(w.n).toBe(80); expect(w.style).toBe('bars'); expect(w.pos).toBe('auto'); expect(w.free).toBeNull();
    expect(defaultDoc().wave).toEqual(w);
  });
  it('une onde valide est gardée', () => { const bars = 'A'.repeat(40); expect(normDoc({wave: {bars, n: 40, style: 'circle'}}).wave).toMatchObject({bars, n: 40, style: 'circle'}); });
  it('longueur différente de n, lettre étrangère ou style inconnu : corrigés, jamais de rejet du document', () => {
    expect(normDoc({wave: {bars: 'AB', n: 80}}).wave.bars).toBe('');
    expect(normDoc({wave: {bars: '!'.repeat(80), n: 80}}).wave.bars).toBe('');
    const d = normDoc({texts: {title: 'Blois'}, wave: {style: 'zzz', size: 9999}}); expect(d.texts.title).toBe('Blois'); expect(d.wave.style).toBe('bars'); expect(d.wave.size).toBeLessThanOrEqual(120);
  });
  it('le document reste petit : 120 barres = 120 caractères', () => { expect(JSON.stringify(normDoc({wave: {bars: 'B'.repeat(120), n: 120}}).wave).length).toBeLessThan(260); });
});
describe('Série : l’onde est propre à chaque affiche', () => {
  it('conservée par affiche, jamais partagée', () => {
    const p = normDoc({wave: {bars: 'C'.repeat(80), n: 80}}); let s = createSeries(p, 'S');
    const a = s.items[0].id, {series, id: b} = addItem(s, a); s = series;
    expect(posterOf(s, a).wave.bars).toHaveLength(80);
    const pb = posterOf(s, b); pb.wave = {...pb.wave, bars: ''}; s = splitPoster(s, b, pb).series;
    expect(posterOf(s, a).wave.bars).toHaveLength(80); expect(posterOf(s, b).wave.bars).toBe('');
  });
});
describe('géométrie : jamais de barre plus fine que 0,3 mm', () => {
  it('une grande onde garde ses barres, une petite en perd', () => {
    expect(waveCount({style: 'bars', n: 80, size: 60})).toEqual({n: 80, reduced: false});
    const c = waveCount({style: 'bars', n: 120, size: 20}); expect(c.reduced).toBe(true); expect(c.n).toBeLessThan(120); expect(waveThickMm('bars', c.n, 20)).toBeGreaterThanOrEqual(0.3);
  });
  it('épaisseur d’une barre = pas × remplissage', () => { expect(waveThickMm('bars', 80, 80)).toBeCloseTo(80 / 80 * BAR_FILL); });
  it('la ligne n’est jamais contrainte', () => { expect(waveCount({style: 'line', n: 120, size: 20})).toEqual({n: 120, reduced: false}); });
});

describe('contraste d\'un morceau compressé', () => {
  it('des barres groupées dans le haut de l\'échelle sont étirées', () => {
    const flat = [63, 62, 61, 60, 62, 63, 59, 61, 62, 60], out = stretch(flat);
    expect(Math.max(...out) - Math.min(...out)).toBeGreaterThan(Math.max(...flat) - Math.min(...flat) + 20);
    expect(Math.max(...out)).toBe(63);
  });
  it('un signal constant ou déjà contrasté n\'est pas modifié', () => {
    expect(stretch(Array(10).fill(63))).toEqual(Array(10).fill(63));
    const wide = [0, 10, 20, 30, 40, 50, 63, 5, 15, 25]; expect(stretch(wide)).toEqual(wide);
  });
  it('l\'ordre des barres est conservé', () => {
    const flat = [63, 55, 60, 50, 62, 58], out = stretch(flat);
    for (let i = 0; i < flat.length; i++) for (let j = 0; j < flat.length; j++) if (flat[i] < flat[j]) expect(out[i]).toBeLessThanOrEqual(out[j]);
  });
});
