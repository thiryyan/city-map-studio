// Autour du repère et calques personnels (#187, lots 18 à 21) : loupe, couleur en dégradé, halo de forme libre, zones teintées et
// annotations. Oracles relatifs (rendu avec / sans) : tout reste dans la carte ; la loupe change le coin choisi ; le dégradé désature
// le loin et garde la couleur près du repère ; le cœur et le tracé diffèrent du cercle.
import {describe, expect, test} from 'vitest';
import type {PosterDoc} from '../../src/core/doc/schema.js';
import {withScene} from '../../src/core/scene.js';
import {geom} from '../../src/render/layout.js';
import {project, unproject} from '../../src/core/geo/geo.js';
import {loupeGeom} from '../../src/render/loupe.js';
import {compose, referenceDocs, sizeOf} from './support.js';

const base = new Map(referenceDocs()).get('gabarit-classic')!;
const edit = (f: (d: PosterDoc) => void): PosterDoc => { const d = JSON.parse(JSON.stringify(base)) as PosterDoc; d.style.texture = 'none'; f(d); return d; };
const px = async (d: PosterDoc) => { const [w, h] = sizeOf(d); return {w, h, p: (await compose(d, w, h)).getContext('2d')!.getImageData(0, 0, w, h).data}; };
type R = {x: number; y: number; w: number; h: number};
const rectOf = (d: PosterDoc, w: number, h: number) => withScene({doc: d, ui: {}}, () => geom(d, w, h)).places[0]!;
/** Pixels changés : dans la carte, hors de la carte, et dans la zone `z` (facultative) */
const delta = (a: Uint8ClampedArray, b: Uint8ClampedArray, w: number, h: number, r: R, z?: R) => {
  let inside = 0, out = 0, inZ = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4; if (Math.abs(a[i]! - b[i]!) + Math.abs(a[i + 1]! - b[i + 1]!) + Math.abs(a[i + 2]! - b[i + 2]!) < 12) continue;
    if (x >= r.x - 1 && x <= r.x + r.w + 1 && y >= r.y - 1 && y <= r.y + r.h + 1) inside++; else out++;
    if (z && x >= z.x && x <= z.x + z.w && y >= z.y && y <= z.y + z.h) inZ++; }
  return {inside, out, inZ};
};
/** Saturation moyenne (max − min des canaux) dans un carré de côté 2s autour de (cx, cy) */
const sat = (p: Uint8ClampedArray, w: number, cx: number, cy: number, s: number) => {
  let t = 0, n = 0;
  for (let y = Math.round(cy - s); y < cy + s; y++) for (let x = Math.round(cx - s); x < cx + s; x++) { const i = (y * w + x) * 4; t += Math.max(p[i]!, p[i + 1]!, p[i + 2]!) - Math.min(p[i]!, p[i + 1]!, p[i + 2]!); n++; }
  return t / n;
};

describe('autour du repère', () => {
  test('loupe : le médaillon change son coin de la carte, rien hors de la carte', async () => {
    const off = await px(edit(() => {})), on = edit(d => { Object.assign(d.style.loupe, {on: true, pos: 'top-left'}); });
    const pl = rectOf(on, off.w, off.h), g = loupeGeom(pl.rect, pl.view, on.style.loupe);
    const box = {x: g.x - g.R * 0.7, y: g.y - g.R * 0.7, w: g.R * 1.4, h: g.R * 1.4};
    const d = delta(off.p, (await px(on)).p, off.w, off.h, pl.rect, box);
    expect(d.out).toBe(0);
    expect(d.inZ).toBeGreaterThan(box.w * box.h * 0.15);
    expect(g.x).toBeLessThan(pl.rect.x + pl.rect.w / 2); expect(g.y).toBeLessThan(pl.rect.y + pl.rect.h / 2);
  });

  test('couleur en dégradé : le loin perd sa couleur, le pourtour du repère la garde', async () => {
    const d = edit(d => { d.style.effects.gradient = true; d.style.focusRadius = 30; d.style.colors.marker = '#e63946'; });
    const off = await px(edit(d => { d.style.colors.marker = '#e63946'; })), on = await px(d), pl = rectOf(d, off.w, off.h);
    expect(delta(off.p, on.p, off.w, off.h, pl.rect).out).toBe(0);
    const m = project(d.places.marker.lat, d.places.marker.lon, pl.rect, pl.view);
    const far = {x: m.x < pl.rect.x + pl.rect.w / 2 ? pl.rect.x + pl.rect.w - 12 : pl.rect.x + 12, y: m.y < pl.rect.y + pl.rect.h / 2 ? pl.rect.y + pl.rect.h - 12 : pl.rect.y + 12};
    expect(sat(on.p, on.w, far.x, far.y, 8)).toBeLessThan(6);   // gris neutre au loin
    const nearOn = sat(on.p, on.w, m.x + 14, m.y + 14, 6), farOn = sat(on.p, on.w, far.x, far.y, 8);
    expect(nearOn).toBeGreaterThan(farOn + 10);                // teinte du repère près du lieu
  });

  test('halo : le cœur et le contour tracé diffèrent du cercle, tous dans la carte', async () => {
    const mk = (shape: 'circle' | 'heart' | 'drawn', pts: [number, number][] = []) => edit(d => { d.style.effects.halo = true; d.style.halo.shape = shape; d.places.haloPts = pts; });
    const circle = mk('circle'), c = await px(circle), pl = rectOf(circle, c.w, c.h);
    const m = project(circle.places.marker.lat, circle.places.marker.lon, pl.rect, pl.view), R = Math.min(pl.rect.w, pl.rect.h) * 0.25;
    const tri: [number, number][] = [[0, -R], [R, R * 0.8], [-R * 1.2, R * 0.6]].map(([x, y]) => { const ll = unproject(m.x + x!, m.y + y!, pl.rect, pl.view); return [ll.lat, ll.lon]; });
    for (const d of [mk('heart'), mk('drawn', tri)]) {
      const r = await px(d), dd = delta(c.p, r.p, c.w, c.h, pl.rect);
      expect(dd.inside).toBeGreaterThan(300); expect(dd.out).toBe(0);
    }
  });
});

describe('calques personnels', () => {
  test('zone teintée et annotations : dans la carte seulement ; la teinte suit l\'opacité', async () => {
    const off = await px(edit(() => {})), pl = rectOf(base, off.w, off.h), r = pl.rect, ll = (x: number, y: number) => unproject(r.x + r.w * x, r.y + r.h * y, r, pl.view);
    const square = [[0.3, 0.3], [0.7, 0.3], [0.7, 0.7], [0.3, 0.7]].map(([x, y]) => { const p = ll(x!, y!); return [p.lat, p.lon] as [number, number]; });
    const zone = (alpha: number) => edit(d => { d.places.zones = [{pts: square, name: 'Carré'}]; d.style.zoneStyle.alpha = alpha; d.style.zoneStyle.outline = false; });
    const inner = {x: r.x + r.w * 0.35, y: r.y + r.h * 0.35, w: r.w * 0.3, h: r.h * 0.3};
    const lo = delta(off.p, (await px(zone(0.15))).p, off.w, off.h, r, inner), hi = delta(off.p, (await px(zone(0.8))).p, off.w, off.h, r, inner);
    expect(lo.out).toBe(0); expect(hi.out).toBe(0);
    expect(hi.inZ).toBeGreaterThan(inner.w * inner.h * 0.5); expect(hi.inZ).toBeGreaterThanOrEqual(lo.inZ);
    const a = ll(0.2, 0.2), b = ll(0.5, 0.5), w = ll(0.6, 0.8);
    const notes = edit(d => { d.places.notes = [{kind: 'arrow', a: {lat: a.lat, lon: a.lon}, b: {lat: b.lat, lon: b.lon}, text: ''}, {kind: 'word', a: {lat: w.lat, lon: w.lon}, text: 'Notre café'}]; });
    const dn = delta(off.p, (await px(notes)).p, off.w, off.h, r);
    expect(dn.out).toBe(0); expect(dn.inside).toBeGreaterThan(400);
  });
});
