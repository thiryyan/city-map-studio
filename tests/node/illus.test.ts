// Tests sans navigateur (Vitest sous Node, projet « node ») : npm run unit
import { test } from 'vitest';
import assert from 'node:assert/strict';
import { load, ev } from './load.js';

const ctx = await load(['src/content/config.ts', 'src/map/maplibre-loader.ts', 'src/services/geocoder.ts', 'src/core/doc/state.ts', 'src/core/geo/geo.ts', 'src/render/layout.ts', 'src/core/scene.ts', 'src/core/scene.ts', 'src/core/illustration-state.ts', 'src/render/illustration-image.ts', 'src/render/illustration-text.ts', 'src/render/illustration-draw.ts', 'src/storage/illustration-images.ts', 'src/features/illustration-prompt.ts', 'src/ui/illustration-hits.ts', 'src/ui/illustration-text.ts', 'src/ui/illustration.ts']);
ev(ctx, 'useLive(st, ui)');   // le rendu suit l'état vivant (src/render/scene.ts, #119)
const J = (expr: string): any => JSON.parse(JSON.stringify(ev(ctx, expr)));
const S = (patch: string) => `Object.assign(structuredClone(DEFAULT_STATE), ${patch})`;

test('qualité d\'impression : 1696 × 2528 px → A4 bonne, A3 juste, 50 × 70 insuffisante', () => {
  const q = J(`CMS.illus.quality(${S('{}')},1696,2528)`);
  assert.deepEqual(q.map(f => [f.key, f.dpi, f.grade]), [['a4', 205, 'ok'], ['a3', 145, 'mid'], ['50x70', 86, 'bad'], ['10x15', 428, 'ok']]);
});

test('qualité : zoom (ppp divisés), image entière (côté le moins contraint), agrandissement ×2 (lissage crédité)', () => {
  const z = J(`CMS.illus.quality(${S("{illus:{...DEFAULT_STATE.illus,zoom:200}}")},1696,2528)`);
  assert.equal(z[0].dpi, 103);
  const c = J(`CMS.illus.quality(${S("{illus:{...DEFAULT_STATE.illus,fit:'contain'}}")},1696,2528)`);
  assert.equal(c[0].dpi, 216);
  const u = J(`CMS.illus.quality(${S("{illus:{...DEFAULT_STATE.illus,upscale:true}}")},1696,2528)`);
  assert.deepEqual(u.map(f => f.grade), ['ok', 'ok', 'bad', 'ok']);
});

test('qualité 10 × 15 cm : seuils 300 / 200 ppp (petite photo regardée de près)', () => {
  // 1000 × 1500 px : 254 ppp en 10 × 15 (juste, alors qu\'il serait « bonne » avec les seuils 200 / 140), 121 ppp en A4
  const q = J(`CMS.illus.quality(${S('{}')},1000,1500)`);
  assert.deepEqual(q.map(f => [f.key, f.dpi, f.grade]), [['a4', 121, 'bad'], ['a3', 86, 'bad'], ['50x70', 51, 'bad'], ['10x15', 254, 'mid']]);
  assert.equal(J(`CMS.illus.quality(${S('{}')},1200,1800)`)[3].grade, 'ok');
  assert.equal(J(`CMS.illus.quality(${S('{}')},700,1050)`)[3].grade, 'bad');
});

test('placement : remplir, contenir, zoom et décalage', () => {
  const I = "{fit:'cover',zoom:100,ox:0,oy:0}";
  assert.deepEqual(J(`CMS.illus.placement(100,200,100,100,${I})`), { x: -50, y: 0, w: 200, h: 200 });
  assert.deepEqual(J(`CMS.illus.placement(100,200,100,100,{fit:'contain',zoom:100,ox:0,oy:0})`), { x: 0, y: 50, w: 100, h: 100 });
  assert.deepEqual(J(`CMS.illus.placement(100,200,100,100,{fit:'contain',zoom:200,ox:0.1,oy:-0.1})`), { x: -40, y: -20, w: 200, h: 200 });
});

test('retouches : neutres par défaut, luminosité, aplats', () => {
  const px = (I: string, rgb: string) => J(`Array.from(CMS.illus.processPixels(new Uint8ClampedArray([${rgb},255]), CMS.illus.adjust({...DEFAULT_STATE.illus, ...${I}})).slice(0,3))`);
  assert.deepEqual(px('{}', '10,128,250'), [10, 128, 250]);
  assert.deepEqual(px('{bright:50}', '100,100,100'), [150, 150, 150]);
  assert.deepEqual(px('{flat:true}', '30,100,240'), [51, 102, 255]);
});

test('prompt : interdictions, ville, format, zone du titre, choix imposés, pistes, anglais', () => {
  const p = ev(ctx, `CMS.illus.buildPrompt(${S('{}')})`);
  assert.match(p, /^RÈGLE ABSOLUE/);
  assert.match(p, /AUCUN cadre, marge ou bordure/);
  assert.match(p, /no text, no letters, no title/);
  assert.match(p, /illustration de BLOIS \(Val de Loire • France\)/);
  assert.match(p, /portrait, proportions 1:1,414 \(A4\)/);
  assert.match(p, /EN HAUT \(environ 25 %/);
  assert.match(p, /moment de la journée, saison ou événement, palette/);
  const q = ev(ctx, `CMS.illus.buildPrompt(${S("{orient:'landscape',format:'50x70',illusText:{...DEFAULT_STATE.illusText,pos:'bd'},illus:{...DEFAULT_STATE.illus,prompt:{pistes:['Château royal','La Loire'],moment:'nuit',saison:'hiver',palette:'photo',lang:'fr'}}}")})`);
  assert.match(q, /paysage, proportions 7:5/);
  assert.match(q, /4000 px/);
  assert.match(q, /EN BAS \(environ 25 % de la hauteur\), plutôt à droite/);
  assert.match(q, /PISTES À PRIVILÉGIER \(choisies par moi\) : Château royal, La Loire\./);
  assert.match(q, /IMPOSÉ : moment de la journée : nuit ; saison : hiver ; je te fournirai une photo/);
  assert.match(q, /en partant des pistes ci-dessus/);
  assert.match(q, /questions : éléments à inclure ou à éviter, point de vue\./);
  const e = ev(ctx, `CMS.illus.buildPrompt(${S("{illus:{...DEFAULT_STATE.illus,prompt:{...DEFAULT_STATE.illus.prompt,lang:'en',moment:'couchant'}}}")})`);
  assert.match(e, /^ABSOLUTE RULE/);
  assert.match(e, /FIXED: time of day: sunset\./);
  assert.match(e, /portrait, aspect ratio 1:1\.414 \(A4\)/);
});

test('prompt sans titre : « la ville choisie »', () => {
  const p = ev(ctx, `CMS.illus.buildPrompt(${S("{texts:{...DEFAULT_STATE.texts,title:'  '}}")})`);
  assert.match(p, /illustration de la ville choisie,/);
});

test('normState : mode et réglages de l\'illustration validés', () => {
  const n = J(`normState({mode:'illus',illus:{zoom:150,ox:5,bright:-80,prompt:{pistes:['  Port   de pêche ','Port de pêche',7]}},illusText:{pos:'bd',shadow:'',color:'#abcdef'}})`);
  assert.equal(n.mode, 'illus');
  assert.equal(n.illus.zoom, 150); assert.equal(n.illus.ox, 1); assert.equal(n.illus.bright, -50);
  assert.deepEqual(n.illus.prompt.pistes, ['Port de pêche']);
  assert.equal(n.illusText.pos, 'bd'); assert.equal(n.illusText.shadow, ''); assert.equal(n.illusText.color, '#abcdef');
  assert.equal(J("normState({})").mode, 'map');
});

test('normState : référence de l\'illustration (empreinte SHA-256) validée', () => {
  const ok = 'ab'.repeat(32);
  assert.deepEqual(J(`normState({illus:{img:{ref:'${ok}',name:'blois.png',w:1696.4,h:2528,extra:1}}}).illus.img`), { ref: ok, name: 'blois.png', w: 1696, h: 2528 });
  for (const bad of ["{ref:'AB'.repeat(32)}", "{ref:'ab'.repeat(31)}", "{ref:'<script>'}", "'x'", '42'])
    assert.equal(J(`normState({illus:{img:${bad}}}).illus.img`), null, bad);
  assert.equal(J(`normState({illus:{img:{ref:'${ok}',name:'x'.repeat(500),w:-5,h:1e9}}}).illus.img.name.length`), 120);
  assert.deepEqual(J(`(({w,h})=>[w,h])(normState({illus:{img:{ref:'${ok}',w:-5,h:1e9}}}).illus.img)`), [1, 100000]);
});

test('Carte + illustration : prompt et zone de l\'illustration selon la composition', () => {
  const med = S("{mode:'mix',mix:{compo:'med',shape:'arch',pos:'centre'}}"), vig = S("{mode:'mix',mix:{compo:'vig',shape:'circle',pos:'bas'}}");
  const pm = ev(ctx, `CMS.illus.buildPrompt(${med})`), pv = ev(ctx, `CMS.illus.buildPrompt(${vig})`);
  assert.match(ev(ctx, `CMS.illus.buildPrompt(${S("{format:'10x15'}")})`), /FORMAT : portrait, proportions 2:3, dans la plus haute/);
  assert.match(pm, /pour le titre\..*Laisser aussi une zone calme et peu détaillée au centre de l’image.*une arche d’environ 45 %/s);
  assert.match(pv, /petite vignette en forme d’arche/);
  assert.match(pv, /FORMAT : portrait, proportions 3:4/);
  assert.doesNotMatch(pv, /pour le titre/);
  assert.deepEqual(J(`CMS.illus.region(${med})`), { fw: 1, fh: 1 });
  const r = J(`CMS.illus.region(${vig})`);
  assert.ok(r.fw > 0.25 && r.fw < 0.35 && Math.abs(r.fh / r.fw * 1.4142 - 1.34) < 0.02, JSON.stringify(r));
  assert.equal(ev(ctx, `CMS.illus.compoLine(${med})`).startsWith('Laisser une zone calme'), true);
});

test('pistes : étiquettes OSM et couches OpenMapTiles pondérées, classement, doublons', () => {
  assert.deepEqual(J("CMS.illus.osmPiste({historic:'castle',name:'Château royal de Blois'})"), { name: 'Château royal de Blois', w: 10 });
  assert.equal(J("CMS.illus.osmPiste({amenity:'place_of_worship',name:'Cathédrale Saint-Louis'})").w, 9);
  assert.equal(J("CMS.illus.osmPiste({amenity:'place_of_worship',name:'Chapelle Saint-Jean'})").w, 4);
  assert.deepEqual(J("CMS.illus.osmPiste({landuse:'vineyard'})"), { name: 'Vignobles', w: 6 });
  for (const t of ["{amenity:'bench',name:'Banc'}", "{highway:'primary',name:'Rue'}", "{historic:'castle'}"]) assert.equal(J(`CMS.illus.osmPiste(${t})`), null, t);
  assert.equal(J("CMS.illus.omtPiste('poi',{class:'castle',name:'Château de Chambord','name:fr':'Château de Chambord',rank:1})").w, 10);
  assert.equal(J("CMS.illus.omtPiste('waterway',{class:'river',name:'La Loire'})").name, 'La Loire');
  assert.equal(J("CMS.illus.omtPiste('waterway',{class:'stream',name:'Ru'})"), null);
  assert.equal(J("CMS.illus.omtPiste('water',{class:'ocean'})").name, 'Bord de mer');
  const r = J(`CMS.illus.rankPistes([{name:'Musée',w:5,rank:2},{name:'Château',w:10,rank:20,d:3},{name:'château',w:10,rank:1},{name:'Parc',w:3},
    {name:'Loire',w:8},{name:'Vignobles',w:6},{name:'A',w:1},{name:'B',w:1},null])`);
  assert.deepEqual(r, ['château', 'Loire', 'Vignobles', 'Musée', 'Parc', 'A']);
});

test('proportions demandées : zone la plus proche et secours parmi les formats des générateurs', () => {
  const L = "({ratioOf:(o,l,a)=>o+' '+l+(a?' / '+a:''),orient:{p:'portrait',l:'paysage',c:'carré',w:'panoramique'}})";
  assert.equal(ev(ctx, `CMS.illus.ratioText(1/1.4142,${L})`), 'portrait 1:1,414 / 3:4');
  assert.equal(ev(ctx, `CMS.illus.ratioText(1.38,${L})`), 'paysage 1,414:1 / 4:3');
  assert.equal(ev(ctx, `CMS.illus.ratioText(1.06,${L})`), 'carré 1:1');
  assert.equal(ev(ctx, `CMS.illus.ratioText(1.45,${L},true)`), 'paysage 1.414:1 / 3:2');
});
