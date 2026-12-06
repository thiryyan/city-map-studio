// Lumière, Présentoir et vidéo en boucle (#169, lot 3 de l'Horizon 5) : parties pures (paramètres de la boucle, commandes, masques, nuit, lien).
import {describe, expect, test} from 'vitest';
import {LOOP, LOOP_FRAMES, REST, VIDEO_SIZES, loopParams, posFromTilt, quadCorners} from '../../src/core/light.js';
import {MASK_ON, maskedCtx} from '../../src/render/mask.js';
import {maskStyle} from '../../src/render/mask-style.js';
import {nightColors, nightDoc} from '../../src/render/night.js';
import {lum} from '../../src/core/color.js';
import {THEMES} from '../../src/content/config.js';
import {defaultDoc} from '../../src/core/doc/schema.js';
import {giftData, giftUrl} from '../../src/features/share.js';
import {perf} from '../../src/core/perf.js';

describe('boucle de 4 s', () => {
  test('4 s à 30 images par seconde, 3 Mbit/s ; formats 1080 × 1350 et 1080 × 1920', () => {
    expect([LOOP.seconds, LOOP.fps, LOOP_FRAMES, LOOP.bitrate]).toEqual([4, 30, 120, 3_000_000]);
    expect(VIDEO_SIZES['4x5']).toMatchObject({w: 1080, h: 1350}); expect(VIDEO_SIZES.story).toMatchObject({w: 1080, h: 1920});
    for (const s of Object.values(VIDEO_SIZES)) expect([s.w % 2, s.h % 2], 'dimensions paires (H.264)').toEqual([0, 0]);
  });
  test('sans couture : image 0 et image N identiques (même inclinaison, rayon éteint hors cadre)', () => {
    const a = loopParams(0), b = loopParams(1);
    expect(a.tiltX).toBeCloseTo(b.tiltX, 12); expect(a.tiltY).toBeCloseTo(b.tiltY, 12);
    expect(a.intensity).toBe(0); expect(b.intensity).toBe(0);
    expect(Math.abs(a.beamPos)).toBeGreaterThan(0.8); expect(Math.abs(b.beamPos)).toBeGreaterThan(0.8);   // le rayon entre et sort hors cadre
  });
  test('inclinaison 3D bornée à ±6° ; le rayon traverse l\'affiche', () => {
    let max = 0, mid = 0;
    for (let i = 0; i <= 240; i++) { const p = loopParams(i / 240); max = Math.max(max, Math.abs(p.tiltX), Math.abs(p.tiltY)); mid = Math.max(mid, p.intensity); }
    expect(max).toBeLessThanOrEqual(6 * Math.PI / 180 + 1e-9); expect(max).toBeGreaterThan(5 * Math.PI / 180);
    expect(mid).toBeCloseTo(1, 5); expect(loopParams(0.5).beamPos).toBeCloseTo(0, 9);
  });
  test('affiche en perspective : sans inclinaison un rectangle centré qui tient dans le cadre ; incliné, toujours dans le cadre', () => {
    const c = quadCorners({tiltX: 0, tiltY: 0}, 0.707, 0.8);
    expect(c[0][0]).toBeCloseTo(-c[1][0], 9); expect(c[0][1]).toBeCloseTo(-c[2][1], 9);
    for (let i = 0; i < 120; i++) for (const q of quadCorners(loopParams(i / 120), 0.707, 1080 / 1920)) { expect(Math.abs(q[0])).toBeLessThan(1); expect(Math.abs(q[1])).toBeLessThan(1); }
  });
  test('budget « Vidéo prête » : 15 s', () => expect(perf.BUDGET['video-prete']).toBe(15000));
});

describe('commandes de la lumière', () => {
  test('inclinaison relative à la première mesure (recalibrage), bornée à l\'affiche', () => {
    expect(posFromTilt(10, 40, {g: 10, b: 40})).toEqual({x: 0.5, y: 0.5});
    expect(posFromTilt(80, 40, {g: 10, b: 40}).x).toBe(1); expect(posFromTilt(-80, -90, {g: 10, b: 40})).toEqual({x: 0, y: 0});
    expect(REST.x).toBeGreaterThan(0); expect(REST.x).toBeLessThan(1);
  });
});

describe('masque : contexte noir et blanc', () => {
  const fake = () => { const calls: string[] = []; const t: any = {fillStyle: '', strokeStyle: '', shadowColor: '', globalAlpha: 1, fillRect: () => calls.push('fillRect'), drawImage: () => calls.push('drawImage')}; return {t, calls}; };
  test('tout est noir sauf la sentinelle ; les images sont ignorées', () => {
    const {t, calls} = fake(), c: any = maskedCtx(t);
    c.fillStyle = '#C5A059'; expect(t.fillStyle).toBe('#000'); c.fillStyle = {gradient: true}; expect(t.fillStyle).toBe('#000');
    c.strokeStyle = MASK_ON; expect(t.strokeStyle).toBe('#fff'); c.strokeStyle = '#ffffff'; expect(t.strokeStyle, 'un blanc ordinaire n\'est pas un marquage').toBe('#000');
    c.shadowColor = 'red'; expect(t.shadowColor).toBe('rgba(0,0,0,0)');
    c.drawImage({}, 0, 0); c.fillRect(0, 0, 1, 1); expect(calls).toEqual(['fillRect']);
    c.globalAlpha = 0.5; expect(t.globalAlpha, 'les autres réglages passent au contexte réel').toBe(0.5);
  });
});

describe('style MapLibre de masque', () => {
  const style = {version: 8, sources: {}, layers: [
    {id: 'bg', type: 'background', paint: {'background-color': '#fff'}},
    {id: 'landcover', type: 'fill', paint: {'fill-color': '#0a0'}},
    {id: 'waterway', type: 'line', paint: {'line-color': '#00f', 'line-width': 2}}, {id: 'water', type: 'fill', paint: {'fill-pattern': 'pat:hatch:1'}},
    {id: 'building', type: 'fill', paint: {'fill-color': '#888'}}, {id: 'road-primary', type: 'line', paint: {'line-color': '#000', 'line-blur': 3}},
    {id: 'road-path-0', type: 'line', paint: {'line-color': '#000'}}, {id: 'rail', type: 'line', paint: {}}, {id: 'water-plate', type: 'fill', paint: {}}]};
  test('eau : fond noir, couches d\'eau en blanc, motifs retirés', () => {
    const m = maskStyle(style as never, 'water'), ids = m.layers.map(l => l.id);
    expect(ids).toEqual(['bg', 'waterway', 'water']);
    expect(m.layers[0].paint).toEqual({'background-color': '#000000'});
    expect((m.layers[2].paint as Record<string, string>)['fill-color']).toBe('#ffffff'); expect(m.layers[2].paint).not.toHaveProperty('fill-pattern');
  });
  test('lumières : bâtiments et rues seulement, en blanc, sans flou', () => {
    const m = maskStyle(style as never, 'lights');
    expect(m.layers.map(l => l.id)).toEqual(['bg', 'building', 'road-primary', 'road-path-0']);
    expect(m.layers[2].paint).toMatchObject({'line-color': '#ffffff'}); expect(m.layers[2].paint).not.toHaveProperty('line-blur');
    expect(style.layers).toHaveLength(9);   // le style d'origine n'est pas modifié
  });
});

describe('variante nuit', () => {
  test('tout thème clair devient sombre à rues claires ; un thème sombre reste tel quel', () => {
    for (const [k, t] of Object.entries(THEMES)) {
      const n = nightColors(t.c);
      expect(lum(n.paper), `${k} : fond sombre`).toBeLessThan(0.3);
      if (lum(t.c.paper) >= 0.3) { expect(lum(n.roadMajor), `${k} : rues claires`).toBeGreaterThan(0.5); expect(lum(n.paper)).toBeLessThan(0.1); }
      else expect(n).toEqual(t.c);
    }
  });
  test('le document d\'origine n\'est pas modifié ; seules les couleurs changent', () => {
    const d = defaultDoc(), before = JSON.stringify(d), n = nightDoc(d);
    expect(JSON.stringify(d)).toBe(before);
    expect({...n, style: {...n.style, colors: 0}}).toEqual({...d, style: {...d.style, colors: 0}});
  });
});

describe('lien Présentoir', () => {
  test('même ancre a=, view=gift seulement ; paramètres dans n\'importe quel ordre', () => {
    expect(giftUrl('https://x.test/app/#a=zABC_-9')).toBe('https://x.test/app/#view=gift&a=zABC_-9');
    expect(giftData('#view=gift&a=zABC_-9')).toBe('zABC_-9'); expect(giftData('#a=jXY&view=gift')).toBe('jXY');
  });
  test('refuse tout autre lien : pas de view=gift, donnée mal formée, autres paramètres sans effet', () => {
    expect(giftData('#a=zABC')).toBeNull(); expect(giftData('#view=gift')).toBeNull(); expect(giftData('#view=gift&a=')).toBeNull();
    expect(giftData('#view=gift&a=xABC')).toBeNull(); expect(giftData('#view=gift&a=z"><script>')).toBeNull(); expect(giftData('#view=other&a=zAB')).toBeNull();
    expect(giftData('')).toBeNull();
  });
});

describe('néon qui clignote (#187, lot 22)', () => {
  test('allumé presque tout le temps, quelques sautes brèves ; boucle sans couture ; image 0 = image N', async () => {
    const {neonFlicker, NEON_BURSTS, LOOP_FRAMES} = await import('../../src/core/light.js');
    const f = Array.from({length: LOOP_FRAMES}, (_, i) => neonFlicker(i / LOOP_FRAMES));
    expect(neonFlicker(0)).toBeCloseTo(neonFlicker(1)); expect(f.every(v => v >= 0 && v <= 1)).toBe(true);
    const dark = f.filter(v => v < 0.5).length;
    expect(dark).toBeGreaterThanOrEqual(3); expect(dark).toBeLessThanOrEqual(LOOP_FRAMES * 0.1);
    expect(f.filter(v => v > 0.9).length).toBeGreaterThan(LOOP_FRAMES * 0.85);
    for (const [a, b] of NEON_BURSTS) expect(b * LOOP_FRAMES - a * LOOP_FRAMES).toBeGreaterThanOrEqual(1);   // chaque saute dure au moins une image
  });
});
