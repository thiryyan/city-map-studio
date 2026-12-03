// Maquette de la lumière (H5, #168) — génère l'affiche (jour, nuit) et les masques par effet, de façon reproductible.
// Usage : node maquettes/outils/generer-assets.mjs   (Playwright : npm ci ; dessin en canvas 2D dans Chromium, graine fixe)
// Sorties dans maquettes/assets/ :
//   affiche-jour.png, affiche-nuit.png          l'affiche et sa variante nuit
//   masque-or.png, masque-eau.png               masques (blanc + alpha = intensité) de la dorure et de l'eau
//   masque-lumieres.png, -a.png, -b.png         lumières de la ville (a et b : deux moitiés, pour le scintillement en CSS)
//   hauteur.png                                 R : relief du papier (fibres, dorure en creux), G : phase de scintillement de chaque lumière
import {chromium} from 'playwright';
import {mkdirSync, writeFileSync} from 'node:fs';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';

const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'assets');
mkdirSync(OUT, {recursive: true});
const W = 1000, H = 1414;   // proportion A (1 : √2)

const browser = await chromium.launch({executablePath: process.env.CHROMIUM_PATH || undefined});
const page = await browser.newPage();
const files = await page.evaluate(async ([W, H]) => {
  // --- aléa à graine (mulberry32) : mêmes images à chaque exécution
  const rng = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const R = rng(168);

  // --- géométrie commune, tirée une fois : les masques épousent exactement l'affiche
  const M = 70, MAP = {x: M, y: M, w: W - 2 * M, h: H - 2 * M - 260};   // zone de carte ; cartouche du titre dessous
  // fleuve : courbe de Bézier épaisse du haut gauche vers un bassin en bas
  const river = [[M - 10, 330], [330, 250], [330, 560], [560, 600], [700, 640], [760, 840], [MAP.x + MAP.w + 10, 900]];
  const basin = {x: 560, y: 880, w: MAP.x + MAP.w - 560, h: MAP.y + MAP.h - 880};
  const parks = [[190, 640, 120, 70], [820, 330, 90, 120], [330, 1000, 110, 60]];
  // îlots : une grille tournée de 12°, rectangles évités dans l'eau (test de proximité simple)
  const blocks = [];
  const ang = -0.21, ca = Math.cos(ang), sa = Math.sin(ang);
  const inWater = (x, y) => {
    if (x > basin.x - 20 && y > basin.y - 20) return true;
    // distance au fleuve (échantillonnage de la courbe)
    for (let t = 0; t <= 1; t += 0.02) { const [px, py] = bez(river, t); if (Math.hypot(px - x, py - y) < 52) return true; }
    return parks.some(([cx, cy, rx, ry]) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 < 1.2);
  };
  function bez(pts, t) { // Catmull-Rom → points : simple interpolation linéaire par morceaux lissée
    const n = pts.length - 1, f = t * n, i = Math.min(n - 1, Math.floor(f)), u = f - i, s = u * u * (3 - 2 * u);
    return [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * s, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * s];
  }
  for (let gx = -700; gx < 700; gx += 46) for (let gy = -700; gy < 700; gy += 46) {
    const x = W / 2 + gx * ca - gy * sa, y = MAP.y + MAP.h / 2 + gx * sa + gy * ca;
    if (x < MAP.x + 14 || x > MAP.x + MAP.w - 14 || y < MAP.y + 14 || y > MAP.y + MAP.h - 14) continue;
    if (inWater(x, y) || R() < 0.07) continue;
    blocks.push({x, y, w: 30 + R() * 8, h: 30 + R() * 8, lit: R()});
  }
  // lumières : fenêtres allumées (une partie des îlots), lampadaires le long du fleuve ; phase au hasard
  const lights = [];
  for (const b of blocks) {
    if (b.lit > 0.62) continue;
    const n = 1 + Math.floor(R() * 3);
    for (let i = 0; i < n; i++) lights.push({x: b.x + (R() - .5) * b.w * .7, y: b.y + (R() - .5) * b.h * .7, r: 5 + R() * 5, a: .55 + R() * .45, ph: R()});
  }
  for (let t = 0; t <= 1; t += 0.012) {   // lampadaires des deux quais : décalés le long de la normale du fleuve
    const [x, y] = bez(river, t), [x2, y2] = bez(river, Math.min(1, t + 0.01)), d = Math.hypot(x2 - x, y2 - y) || 1, nx = -(y2 - y) / d, ny = (x2 - x) / d;
    for (const s of [-1, 1]) lights.push({x: x + s * nx * 56, y: y + s * ny * 56, r: 7, a: 1, ph: R()});
  }
  for (let x = basin.x - 10; x < basin.x + 20; x += 14) for (let y = basin.y; y < basin.y + basin.h; y += 40) lights.push({x, y, r: 7, a: 1, ph: R()});

  for (let i = lights.length - 1; i >= 0; i--) { const l = lights[i]; if (l.x < MAP.x + 8 || l.x > MAP.x + MAP.w - 8 || l.y < MAP.y + 8 || l.y > MAP.y + MAP.h - 8) lights.splice(i, 1); }   // dans le cadre de la carte
  const mk = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; return [c, c.getContext('2d')]; };
  const GOLD = '#b88a2e', GOLD_NIGHT = '#d9b25a';

  // --- les couches de dessin ; `m` = mode : 'jour', 'nuit' ou un masque ('or', 'eau', 'lumieres')
  function paper(ctx, m) { ctx.fillStyle = m === 'nuit' ? '#0c1424' : '#f2ead8'; ctx.fillRect(0, 0, W, H); }
  function land(ctx, m) {
    const n = m === 'nuit';
    ctx.fillStyle = n ? '#18223a' : '#e6dcc2'; ctx.fillRect(MAP.x, MAP.y, MAP.w, MAP.h);
    ctx.fillStyle = n ? '#1b3a2f' : '#b9cf9d';
    for (const [cx, cy, rx, ry] of parks) { ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, 7); ctx.fill(); }
    // rues : grille tournée, traits fins
    ctx.save(); ctx.beginPath(); ctx.rect(MAP.x, MAP.y, MAP.w, MAP.h); ctx.clip();
    ctx.translate(W / 2, MAP.y + MAP.h / 2); ctx.rotate(ang);
    ctx.strokeStyle = n ? '#0f1830' : '#fbf6ea'; ctx.lineWidth = 7;
    for (let g = -700; g < 700; g += 46) { ctx.beginPath(); ctx.moveTo(g + 23, -700); ctx.lineTo(g + 23, 700); ctx.moveTo(-700, g + 23); ctx.lineTo(700, g + 23); ctx.stroke(); }
    ctx.restore();
    ctx.fillStyle = n ? '#2a3858' : '#cdbf9d';
    for (const b of blocks) ctx.fillRect(b.x - b.w / 2, b.y - b.h / 2, b.w, b.h);
  }
  function waterShapes(ctx, color) {
    ctx.fillStyle = color; ctx.strokeStyle = color; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.lineWidth = 92; ctx.beginPath();
    for (let t = 0; t <= 1.0001; t += 0.01) { const [x, y] = bez(river, t); t === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y); }
    ctx.stroke();
    ctx.fillRect(basin.x, basin.y, basin.w, basin.h);
  }
  function water(ctx, m) {
    ctx.save(); ctx.beginPath(); ctx.rect(MAP.x, MAP.y, MAP.w, MAP.h); ctx.clip();
    waterShapes(ctx, m === 'nuit' ? '#12304f' : '#9cc4d8');
    // lignes de bathymétrie, discrètes
    ctx.globalAlpha = .35; ctx.strokeStyle = m === 'nuit' ? '#1d4a70' : '#ffffff'; ctx.lineWidth = 2;
    for (let y = basin.y + 22; y < basin.y + basin.h; y += 22) { ctx.beginPath(); ctx.moveTo(basin.x + 20, y); ctx.lineTo(basin.x + basin.w, y); ctx.stroke(); }
    ctx.restore();
  }
  function waterMask(ctx) { ctx.save(); ctx.beginPath(); ctx.rect(MAP.x, MAP.y, MAP.w, MAP.h); ctx.clip(); waterShapes(ctx, '#fff'); ctx.restore(); }
  // La dorure : cadre, filets, titre, rose des vents, coordonnées, graduations
  function gold(ctx, m) {
    const c = m === 'or' ? '#fff' : m === 'nuit' ? GOLD_NIGHT : GOLD;
    ctx.fillStyle = c; ctx.strokeStyle = c; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    ctx.lineWidth = 5; ctx.strokeRect(M - 28, M - 28, W - 2 * (M - 28), H - 2 * (M - 28));
    ctx.lineWidth = 2; ctx.strokeRect(M - 14, M - 14, W - 2 * (M - 14), H - 2 * (M - 14));
    ctx.lineWidth = 3; ctx.strokeRect(MAP.x, MAP.y, MAP.w, MAP.h);
    // graduations sur le cadre
    ctx.lineWidth = 2;
    for (let x = MAP.x; x <= MAP.x + MAP.w; x += 43) { ctx.beginPath(); ctx.moveTo(x, MAP.y - 12); ctx.lineTo(x, MAP.y); ctx.stroke(); }
    const ty = MAP.y + MAP.h + 100;
    ctx.font = '700 120px "Liberation Serif","DejaVu Serif",Georgia,serif';
    ctx.fillText('PORT-ANCRE', W / 2, ty + 36);
    ctx.lineWidth = 3; for (const y of [ty - 84, ty + 60]) { ctx.beginPath(); ctx.moveTo(M + 60, y); ctx.lineTo(W - M - 60, y); ctx.stroke(); }
    ctx.font = 'italic 400 36px "Liberation Serif","DejaVu Serif",Georgia,serif';
    ctx.fillText('43°17′ N  ·  5°22′ E', W / 2, ty + 112);
    ctx.font = '400 26px "Liberation Serif","DejaVu Serif",Georgia,serif'; ctx.fillText('CITÉ PORTUAIRE · FONDÉE EN 1602', W / 2, ty + 152);
    // rose des vents dans la carte, en haut à droite
    const cx = MAP.x + MAP.w - 85, cy = MAP.y + 95;
    ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(cx, cy, 50, 0, 7); ctx.stroke(); ctx.beginPath(); ctx.arc(cx, cy, 40, 0, 7); ctx.stroke();
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4 - Math.PI / 2, L = i % 2 ? 36 : 62, w = i % 2 ? 7 : 11;
      ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * L, cy + Math.sin(a) * L);
      ctx.lineTo(cx + Math.cos(a + Math.PI / 2) * w, cy + Math.sin(a + Math.PI / 2) * w); ctx.lineTo(cx, cy);
      ctx.lineTo(cx + Math.cos(a - Math.PI / 2) * w, cy + Math.sin(a - Math.PI / 2) * w); ctx.closePath(); ctx.fill();
    }
    ctx.font = '700 22px "Liberation Serif","DejaVu Serif",serif'; ctx.fillText('N', cx, cy - 70);
    // noms de quartiers
    ctx.font = 'italic 400 28px "Liberation Serif","DejaVu Serif",serif';
    ctx.fillText('Vieux-Port', basin.x + basin.w / 2, basin.y + basin.h - 36);
    ctx.fillText('Quartier des Phares', 300, 440); ctx.fillText('La Corniche', 780, 560);
  }
  function lightsDraw(ctx, m, pick) {
    // m : 'nuit' (couleur chaude sur l'affiche) ou 'lumieres' (blanc, pour les masques)
    for (const l of lights) {
      if (pick && !pick(l)) continue;
      const rr = l.r * 3.2, g = ctx.createRadialGradient(l.x, l.y, 0, l.x, l.y, rr);
      if (m === 'lumieres') { g.addColorStop(0, `rgba(255,255,255,${l.a})`); g.addColorStop(.3, `rgba(255,255,255,${l.a * .55})`); g.addColorStop(1, 'rgba(255,255,255,0)'); }
      else { g.addColorStop(0, 'rgba(255,236,170,.95)'); g.addColorStop(.25, 'rgba(255,196,96,.45)'); g.addColorStop(1, 'rgba(255,170,60,0)'); }
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(l.x, l.y, rr, 0, 7); ctx.fill();
    }
  }

  const png = c => c.toDataURL('image/png').split(',')[1];
  const out = {};
  // affiche jour / nuit
  for (const m of ['jour', 'nuit']) {
    const [c, ctx] = mk(); paper(ctx, m); land(ctx, m); water(ctx, m); gold(ctx, m);
    if (m === 'nuit') { lightsDraw(ctx, 'nuit', l => l.a > .75); }   // la nuit, un peu de lumière dans l'affiche elle-même ; le reste = effet
    out[`affiche-${m}.png`] = png(c);
  }
  // masques (alpha = intensité ; blanc)
  { const [c, ctx] = mk(); gold(ctx, 'or'); out['masque-or.png'] = png(c); }
  { const [c, ctx] = mk(); waterMask(ctx); out['masque-eau.png'] = png(c); }
  { const [c, ctx] = mk(); lightsDraw(ctx, 'lumieres'); out['masque-lumieres.png'] = png(c); }
  { const [c, ctx] = mk(); lightsDraw(ctx, 'lumieres', l => l.ph < .5); out['masque-lumieres-a.png'] = png(c); }
  { const [c, ctx] = mk(); lightsDraw(ctx, 'lumieres', l => l.ph >= .5); out['masque-lumieres-b.png'] = png(c); }
  // hauteur : R = relief du papier (fibres + dorure en creux), G = phase des lumières
  {
    const [gc, gctx] = mk(); gold(gctx, 'or');
    const gd = gctx.getImageData(0, 0, W, H).data;
    const [pc, pctx] = mk(); pctx.fillStyle = '#000'; pctx.fillRect(0, 0, W, H);
    for (const l of lights) { pctx.fillStyle = `rgb(0,${Math.round(l.ph * 255)},0)`; pctx.beginPath(); pctx.arc(l.x, l.y, l.r * 2.6, 0, 7); pctx.fill(); }
    const pd = pctx.getImageData(0, 0, W, H).data;
    const [hc, hctx] = mk(); const img = hctx.createImageData(W, H), d = img.data;
    const hash = (x, y) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263); h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
    const vnoise = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
      return (hash(xi, yi) * (1 - u) + hash(xi + 1, yi) * u) * (1 - v) + (hash(xi, yi + 1) * (1 - u) + hash(xi + 1, yi + 1) * u) * v; };
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = 4 * (y * W + x);
      // fibres : bruit étiré (anisotrope) + grain fin
      let h = .5 * vnoise(x / 2.2, y / 9) + .3 * vnoise(x / 6, y / 3) + .2 * hash(x, y);
      h = h * .55 + .2;   // plage centrée, laisse la place au creux de dorure
      h -= .18 * gd[i + 3] / 255;
      d[i] = Math.max(0, Math.min(255, h * 255)); d[i + 1] = pd[i + 1]; d[i + 2] = 0; d[i + 3] = 255;
    }
    hctx.putImageData(img, 0, 0); out['hauteur.png'] = png(hc);
  }
  return out;
}, [W, H]);
await browser.close();
for (const [n, b64] of Object.entries(files)) { writeFileSync(join(OUT, n), Buffer.from(b64, 'base64')); console.log(n, (Buffer.from(b64, 'base64').length / 1024).toFixed(0) + ' Ko'); }
