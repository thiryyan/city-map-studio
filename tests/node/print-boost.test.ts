// Renfort pour l'impression maison : fonction de pixels pure (étirement des niveaux, gamma, saturation), garde-fous (papier teinté conservé,
// affiche sombre laissée telle quelle), pilote par bandes d'un canevas, et profils d'image calqués sur des affiches réelles qui sortaient
// pâles : carte en gris clairs sur blanc, illustration pastel, image voilée (tons comprimés, sans vrai blanc ni vrai noir).
// Oracles relatifs : le blanc reste blanc, le contraste augmente, la teinte ne dérive pas.
import {describe, expect, test} from 'vitest';
import {addStats, BOOST_PARAMS, boostCanvas, boostLuts, boostPixels, curveOf, newStats, type Curve, type PrintBoost} from '../../src/render/print-boost.js';
import {PRINT_BOOSTS, PRINT_BOOST_LABELS} from '../../src/content/enums.js';

type Px = [number, number, number];
const L = (c: ArrayLike<number>, i = 0) => (0.2126 * c[i]! + 0.7152 * c[i + 1]! + 0.0722 * c[i + 2]!) / 255;
/** Image RVBA opaque faite de pixels donnés : `parts` = [couleur, nombre de pixels] */
function image(parts: [Px, number][]) {
  const n = parts.reduce((a, [, k]) => a + k, 0), d = new Uint8ClampedArray(n * 4); let i = 0;
  for (const [c, k] of parts) for (let j = 0; j < k; j++, i += 4) { d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = 255; }
  return d;
}
const gray = (v: number): Px => [v, v, v];
const hist = (d: Uint8ClampedArray, stride = 1) => { const h = newStats(); addStats(h, d, stride); return h; };
/** Courbe sur toute l'échelle, sans papier teinté : gamma seul */
const plain = (gamma: number, sat = 1, black = 0, white = 1): Curve => ({black, white: [white, white, white], paper: null, gamma, sat});
type Level = Exclude<PrintBoost, 'none'>;
const LEVELS = PRINT_BOOSTS.filter((k): k is Level => k !== 'none');
/** Applique le niveau à une image comme le fait boostCanvas (histogramme, courbe, table, saturation) */
function run(d: Uint8ClampedArray, level: Level) {
  const curve = curveOf(hist(d), BOOST_PARAMS[level]), out = new Uint8ClampedArray(d); boostPixels(out, boostLuts(curve), curve.sat);
  return {out, curve};
}
const spread = (a: Uint8ClampedArray) => { const v: number[] = []; for (let i = 0; i < a.length; i += 4) v.push(L(a, i)); const m = v.reduce((x, y) => x + y, 0) / v.length; return Math.sqrt(v.reduce((x, y) => x + (y - m) ** 2, 0) / v.length); };
const mean = (a: Uint8ClampedArray) => { let s = 0; for (let i = 0; i < a.length; i += 4) s += L(a, i); return s / (a.length / 4); };

describe('niveaux', () => {
  test('quatre niveaux, « Aucun » d\'abord (défaut), chacun nommé', () => {
    expect([...PRINT_BOOSTS]).toEqual(['none', 'light', 'medium', 'strong']);
    for (const k of PRINT_BOOSTS) expect(PRINT_BOOST_LABELS[k], k).toBeTruthy();
    expect(Object.keys(BOOST_PARAMS)).toEqual(LEVELS);
  });
  test('plus le niveau monte, plus la courbe est marquée', () => {
    const g = LEVELS.map(k => BOOST_PARAMS[k]);
    for (let i = 1; i < g.length; i++) { expect(g[i]!.gamma).toBeGreaterThan(g[i - 1]!.gamma); expect(g[i]!.sat).toBeGreaterThan(g[i - 1]!.sat); expect(g[i]!.stretch).toBeGreaterThanOrEqual(g[i - 1]!.stretch); }
  });
});

describe('table de correspondance', () => {
  const full = (k: Level) => boostLuts(plain(BOOST_PARAMS[k].gamma))[0]!;
  test('le noir reste noir et le blanc reste blanc', () => { for (const k of LEVELS) { const t = full(k); expect(t[0]).toBe(0); expect(t[255]).toBe(255); } });
  test('croissante, et les tons clairs et moyens sont plus foncés qu\'avant', () => {
    for (const k of LEVELS) { const t = full(k);
      for (let i = 1; i < 256; i++) expect(t[i]!).toBeGreaterThanOrEqual(t[i - 1]!);
      for (const v of [128, 200, 230, 242]) expect(t[v]!, `${k} ${v}`).toBeLessThan(v); }
  });
  test('étirement : en deçà du point noir tout est noir, au-delà du point blanc tout est blanc', () => {
    const t = boostLuts(plain(1.55, 1, 0.2, 0.85))[0]!;
    expect(t[Math.floor(0.2 * 255)]).toBe(0); expect(t[Math.ceil(0.85 * 255)]).toBe(255); expect(t[0]).toBe(0); expect(t[255]).toBe(255);
  });
  test('papier teinté : chaque canal du papier est son propre blanc ; plus foncé, ça fonce ; plus clair que le papier, rien ne bouge', () => {
    const w: [number, number, number] = [0.94, 0.91, 0.85], luts = boostLuts({black: 0, white: w, paper: w, gamma: 1.55, sat: 1});
    for (let c = 0; c < 3; c++) { const t = luts[c]!, pc = Math.round(w[c]! * 255);
      expect(t[pc], `canal ${c}`).toBe(pc); expect(t[255], `canal ${c}`).toBe(255); expect(t[pc - 40], `canal ${c}`).toBeLessThan(pc - 40); expect(t[0]).toBe(0); }
  });
});

describe('courbe de l\'image', () => {
  test('image sur toute l\'échelle : aucun étirement', () => {
    const c = curveOf(hist(image([[gray(0), 100], [gray(128), 800], [gray(255), 100]])), BOOST_PARAMS.strong);
    expect(c.black).toBe(0); expect(c.white).toEqual([1, 1, 1]); expect(c.paper).toBeNull();
  });
  test('image voilée (tons de 0,19 à 0,87) : noir et blanc ramenés vers les extrêmes, jamais au-delà, d\'autant plus que le niveau est fort', () => {
    const d = image([[gray(48), 500], [gray(120), 3000], [gray(190), 2000], [gray(222), 500]]);
    for (const k of LEVELS) { const c = curveOf(hist(d), BOOST_PARAMS[k]);
      expect(c.black).toBeGreaterThan(0); expect(c.black).toBeLessThanOrEqual(48 / 255 + 1e-9);
      expect(c.white[0]).toBeLessThan(1); expect(c.white[0]).toBeGreaterThanOrEqual(222 / 255 - 1e-9); expect(c.paper).toBeNull(); }
    const a = curveOf(hist(d), BOOST_PARAMS.light), b = curveOf(hist(d), BOOST_PARAMS.strong);
    expect(b.black).toBeGreaterThan(a.black); expect(b.white[0]).toBeLessThan(a.white[0]);
  });
  test('quelques points isolés ne comptent pas (0,5 % ignorés à chaque bout)', () => {
    const c = curveOf(hist(image([[gray(255), 3], [gray(0), 3], [gray(38), 400], [gray(190), 600]])), {gamma: 1, sat: 1, stretch: 1});
    expect(c.black).toBeCloseTo(38 / 255, 2); expect(c.white[0]).toBeCloseTo(190 / 255, 2);   // 6 px sur 1006 : sous le seuil (0,5 % à chaque bout)
  });
  test('histogramme vide : courbe neutre', () => {
    expect(curveOf(newStats(), BOOST_PARAMS.strong)).toEqual({black: 0, white: [1, 1, 1], paper: null, gamma: 1, sat: 1});
  });
  test('l\'échantillonnage (un pixel sur N) donne la même courbe qu\'une lecture complète sur une image régulière', () => {
    const d = image([[gray(40), 3000], [gray(200), 3000]]);
    expect(curveOf(hist(d, 3), BOOST_PARAMS.medium)).toEqual(curveOf(hist(d, 1), BOOST_PARAMS.medium));
  });
});

describe('garde-fous', () => {
  // affiche à papier crème (thèmes « chauds » de l'application : luminosité 0,90 à 0,94) : un grand aplat clair presque uni
  const CREAM: Px = [240, 232, 218];
  const creme = () => image([[CREAM, 6000], [[200, 180, 160], 1500], [[120, 90, 70], 1500], [[30, 25, 22], 1000]]);
  test('papier teinté : reconnu, et jamais blanchi ni assombri, à aucun niveau', () => {
    for (const k of LEVELS) { const {out, curve} = run(creme(), k);
      expect(curve.paper, k).not.toBeNull(); for (let c = 0; c < 3; c++) expect(curve.paper![c]! * 255, `${k} canal ${c}`).toBeCloseTo(CREAM[c]!, 0);
      for (let c = 0; c < 3; c++) expect(Math.abs(out[c]! - CREAM[c]!), `${k} canal ${c}`).toBeLessThanOrEqual(4);   // le premier pixel est du papier : seule la saturation le touche, de peu
      const mid = 6000 * 4 + 1500 * 4;   // un brun moyen : plus foncé qu'avant
      expect(L(out, mid), k).toBeLessThan(L(creme(), mid)); }
  });
  test('papier blanc (carte) : pas pris pour un papier teinté, le blanc reste 255', () => {
    const {out, curve} = run(image([[gray(255), 5000], [gray(242), 3000], [gray(20), 500]]), 'strong');
    expect(curve.paper).toBeNull(); expect(out[0]).toBe(255);
  });
  test('papier teinté avec des blancs plus clairs que lui (plaque blanche, texte blanc) : ils ne sont ni écrêtés ni teintés', () => {
    const d = image([[CREAM, 6000], [gray(255), 200], [[200, 180, 160], 1500], [[30, 25, 22], 1000]]);   // 2 % de blanc pur : bien au-dessus du seuil de 0,5 % ignoré, donc le haut de l'histogramme est ce blanc
    for (const k of LEVELS) { const {out} = run(d, k), w = 6000 * 4;   // premier pixel blanc
      expect(out[w], k).toBeGreaterThanOrEqual(250); expect(out[w + 1], k).toBeGreaterThanOrEqual(250); expect(out[w + 2], k).toBeGreaterThanOrEqual(250); }
  });
  test('affiche sombre (thème Onyx & Or : papier 0,06, texte doré) : laissée telle quelle', () => {
    const d = image([[[15, 17, 21], 7000], [[212, 175, 55], 600], [[243, 229, 171], 400]]);
    for (const k of LEVELS) { const {out, curve} = run(d, k);
      expect(curve.gamma, k).toBe(1); expect(curve.sat, k).toBe(1); expect(curve.paper, k).toBeNull();
      for (let i = 0; i < d.length; i += 4 * 97) for (let c = 0; c < 3; c++) expect(Math.abs(out[i + c]! - d[i + c]!), `${k} ${i}`).toBeLessThanOrEqual(2); }
  });
  test('l\'effet s\'éteint progressivement avec la luminosité médiane (pas de saut)', () => {
    const g = [0.2, 0.3, 0.4, 0.5, 0.6, 0.8].map(v => curveOf(hist(image([[gray(Math.round(v * 255)), 800], [gray(255), 100], [gray(0), 100]])), BOOST_PARAMS.strong).gamma);
    expect(g[0]).toBe(1); for (let i = 1; i < g.length; i++) expect(g[i]!).toBeGreaterThanOrEqual(g[i - 1]!);
    expect(g[5]).toBeCloseTo(BOOST_PARAMS.strong.gamma, 5);
  });
});

describe('pixels', () => {
  test('l\'opacité n\'est jamais touchée', () => {
    const d = new Uint8ClampedArray([200, 100, 50, 37, 10, 20, 30, 255]);
    boostPixels(d, boostLuts(plain(1.75, 1.2)), 1.2); expect([d[3], d[7]]).toEqual([37, 255]);
  });
  test('un gris reste un gris (la saturation ne teinte pas)', () => {
    const {out} = run(image([[gray(40), 200], [gray(150), 500], [gray(230), 300]]), 'strong');
    for (let i = 0; i < out.length; i += 4) { expect(Math.abs(out[i]! - out[i + 1]!)).toBeLessThanOrEqual(1); expect(Math.abs(out[i + 1]! - out[i + 2]!)).toBeLessThanOrEqual(1); }
  });
  test('une couleur gagne en saturation sans changer de teinte dominante', () => {
    const c: Px = [200, 120, 100], chroma = (a: ArrayLike<number>) => Math.max(a[0]!, a[1]!, a[2]!) - Math.min(a[0]!, a[1]!, a[2]!);
    const d = image([[c, 500], [gray(20), 250], [gray(250), 250]]);
    for (const k of LEVELS) { const {out} = run(d, k);
      expect(chroma(out.subarray(0, 4)), k).toBeGreaterThan(chroma(c)); expect(out[0]! > out[1]! && out[1]! >= out[2]!, k).toBe(true); }
  });
});

describe('profils d\'affiches réelles', () => {
  // carte : 81 % de gris très clairs et blanc, quelques traits foncés ; saturation presque nulle
  const carte = () => image([[gray(255), 3500], [gray(242), 3500], [gray(228), 1500], [gray(170), 600], [gray(90), 500], [gray(15), 400]]);
  const CLAIR = 3500 * 4, MID = 7000 * 4, TRAIT = (7000 + 1500 + 600 + 500) * 4;
  test('carte en gris pâles : le blanc reste blanc, les gris clairs foncent (de plus en plus), les traits foncés restent foncés', () => {
    const base = carte(); let prev = 0;
    for (const k of LEVELS) { const {out} = run(base, k);
      expect(out[0], `${k} : blanc`).toBe(255);
      const d = L(base, CLAIR) - L(out, CLAIR); expect(d, `${k} : gris clair`).toBeGreaterThan(prev); prev = d;
      expect(L(out, MID), `${k} : gris`).toBeLessThan(L(base, MID) - 0.01);
      expect(L(out, TRAIT), `${k} : trait`).toBeLessThanOrEqual(L(base, TRAIT) + 0.01); }
    expect(L(base, CLAIR) - L(run(base, 'medium').out, CLAIR)).toBeGreaterThan(0.03);   // « Marqué » : un écart net avec le blanc
    expect(spread(run(base, 'strong').out)).toBeGreaterThan(spread(base));
  });
  // image voilée : tons de 0,19 à 0,87, ni blanc ni noir ; le niveau étire d'abord, puis la courbe assombrit
  const voile = () => image([[[50, 62, 80], 500], [[120, 130, 150], 2500], [[190, 175, 170], 2500], [[222, 205, 190], 500]]);
  test('image voilée : l\'étendue des tons grandit (plus de contraste), à tous les niveaux, d\'autant plus que le niveau est fort', () => {
    const base = voile(), span = (a: Uint8ClampedArray) => { const v = []; for (let i = 0; i < a.length; i += 4) v.push(L(a, i)); return Math.max(...v) - Math.min(...v); };
    for (const k of LEVELS) expect(span(run(base, k).out), k).toBeGreaterThan(span(base) + 0.05);
    expect(span(run(base, 'strong').out)).toBeGreaterThan(span(run(base, 'light').out));
  });
  test('illustration pastel : le contraste grandit, sans écraser au noir ni brûler au blanc', () => {
    const base = image([[[236, 226, 200], 2500], [[200, 215, 205], 2500], [[210, 120, 90], 600], [[60, 70, 90], 400]]);
    for (const k of LEVELS) { const {out} = run(base, k);
      expect(spread(out), k).toBeGreaterThan(spread(base)); expect(mean(out), k).toBeGreaterThan(0.25); expect(mean(out), k).toBeLessThan(0.97);
      expect(Math.max(out[5999 * 4]!, out[5999 * 4 + 1]!, out[5999 * 4 + 2]!), k).toBeGreaterThan(8); }   // le dernier pixel, le plus foncé : encore distinct du noir pur
  });
  test('une image déjà contrastée n\'est pas détruite par « Léger »', () => {
    const d = image([[gray(0), 500], [gray(128), 500], [gray(255), 500]]), {out} = run(d, 'light');
    expect(out[0]).toBe(0); expect(out[1000 * 4]).toBe(255); expect(L(out, 500 * 4)).toBeGreaterThan(0.25);
  });
});

describe('canevas entier, par bandes', () => {
  /** Faux contexte 2D adossé à un tampon : lit et écrit des bandes comme le vrai */
  function fakeCtx(w: number, h: number, fill: (x: number, y: number) => Px) {
    const buf = new Uint8ClampedArray(w * h * 4); let reads = 0, maxRows = 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const c = fill(x, y), i = (y * w + x) * 4; buf.set([c[0], c[1], c[2], 255], i); }
    const ctx = {
      getImageData: (_x: number, y: number, ww: number, hh: number) => { reads++; maxRows = Math.max(maxRows, hh); return {width: ww, height: hh, data: buf.slice(y * w * 4, (y + hh) * w * 4)}; },
      putImageData: (img: {data: Uint8ClampedArray}, _x: number, y: number) => { buf.set(img.data, y * w * 4); },
    };
    return {ctx: ctx as unknown as Parameters<typeof boostCanvas>[0], buf, reads: () => reads, maxRows: () => maxRows};
  }
  test('« Aucun » ne lit ni n\'écrit rien', () => {
    const f = fakeCtx(10, 10, () => gray(240)), before = f.buf.slice(); boostCanvas(f.ctx, 10, 10, 'none');
    expect(f.reads()).toBe(0); expect(f.buf).toEqual(before);
  });
  test('toute l\'image est retouchée, par bandes bornées (mémoire), comme en une seule fois', () => {
    const w = 37, h = 200, fill = (x: number, y: number): Px => (x + y) % 11 === 0 ? gray(30) : gray(236 + (y % 7));   // 200 lignes : plusieurs bandes, dont une dernière partielle
    const f = fakeCtx(w, h, fill), ref = fakeCtx(w, h, fill).buf.slice();
    boostCanvas(f.ctx, w, h, 'medium');
    expect(f.maxRows()).toBeLessThanOrEqual(64); expect(f.reads()).toBeGreaterThanOrEqual(2 * 4);
    const hs = newStats(); for (let y = 0; y < h; y += 64) addStats(hs, ref.subarray(y * w * 4, Math.min(h, y + 64) * w * 4));
    const curve = curveOf(hs, BOOST_PARAMS.medium); boostPixels(ref, boostLuts(curve), curve.sat);
    expect(f.buf).toEqual(ref);
    let changed = 0; for (let i = 0; i < ref.length; i += 4) if (f.buf[i] !== 236 + ((i / 4 / w | 0) % 7) && f.buf[i] !== 30) changed++; expect(changed).toBeGreaterThan(0);
  });
});
