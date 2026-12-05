// Recettes de style (#167, D12) : frontière style / données personnelles, lien réduit aux écarts, fichier, application.
import {describe, expect, it} from 'vitest';
import {applyRecipe, parseRecipe, parseRecipeFile, recipeDiff, recipeFile, recipeOf, RECIPE_FORMAT} from '../../src/core/doc/recipe.js';
import {defaultDoc, normDoc, type PosterDoc} from '../../src/core/doc/schema.js';

/** Les seules parties d'une affiche qu'une recette garde */
const RECIPE_PARTS = ['kind', 'output', 'style'];
/** Recette d'une affiche neuve */
const startingRecipe = () => recipeOf(defaultDoc());

/** Affiche pleine de données personnelles reconnaissables */
const personal = (): PosterDoc => normDoc({
  kind: 'map-illustration',
  places: {center: {lat: 12.3456, lon: 65.4321}, marker: {lat: 12.3456, lon: 65.4321}, markerLabel: 'LieuSecret', markers2: [{lat: 1.1, lon: 2.2, label: 'AutreLieu', date: 'DateLieu'}],
    route: {name: 'ItineraireSecret', pts: [[12.3, 65.4], [12.4, 65.5]], show: true}},
  texts: {title: 'TitreSecret', subtitle: 'SousTitreSecret', dedication: 'DedicaceSecrete', names: 'NomsSecrets', date: 'DateSecrete', label1: 'Legende1', label2: 'Legende2', coordsManual: 'CoordSecretes'},
  qr: {content: 'https://example.org/qr-secret', caption: 'LegendeQrSecrete', kind: 'url'},
  illustration: {img: {ref: 'ab'.repeat(32), name: 'photo-secrete.png', w: 900, h: 1200}, prompt: {hints: ['IndiceSecret']}},
  style: {theme: 'neon', layout: 'polaroid', effects: {riso: true, pencil: true}, typography: {illusText: {free: {x: 0.3, y: 0.7}, ffree: {x: 0.5, y: 0.9}}}},
  output: {format: 'a3', orientation: 'landscape'},
});

describe('frontière style / données personnelles', () => {
  it('une recette ne nomme que le type d\'affiche, le style et la sortie', () => {
    expect(Object.keys(recipeOf(personal())).sort()).toEqual(RECIPE_PARTS);
  });
  it('ne contient jamais de lieu, de texte, de code QR, d\'onde ni d\'image', () => {
    const json = JSON.stringify(recipeOf(personal()));
    for (const s of ['LieuSecret', 'AutreLieu', 'DateLieu', 'ItineraireSecret', 'TitreSecret', 'SousTitreSecret', 'DedicaceSecrete', 'NomsSecrets', 'DateSecrete', 'Legende1', 'CoordSecretes',
      'qr-secret', 'LegendeQrSecrete', 'photo-secrete', 'IndiceSecret', '12.3456', '65.4321', '"markers2":', '"route":', '"qr":', '"wave":', '"illustration":', '"places":', '"texts":', 'abababab']) expect(json, s).not.toContain(s);
  });
  it('idem dans le fichier et dans l\'écart du lien', () => {
    const r = recipeOf(personal());
    for (const out of [JSON.stringify(recipeFile('x', r)), JSON.stringify(recipeDiff(r))])
      for (const s of ['LieuSecret', 'TitreSecret', 'qr-secret', 'photo-secrete', '"wave":', '"places":', '"texts":', '"qr":']) expect(out, s).not.toContain(s);
  });
  it('une source qui glisse des données personnelles dans une recette est nettoyée à la lecture', () => {
    const r = parseRecipe({kind: 'map', style: {theme: 'neon'}, places: {marker: {lat: 9, lon: 9}}, texts: {title: 'Intrus'}, qr: {content: 'https://x.org'}, wave: {bars: 'AAAA'}, illustration: {img: null}});
    expect(Object.keys(r).sort()).toEqual(RECIPE_PARTS); expect(JSON.stringify(r)).not.toContain('Intrus');
  });
});

describe('application', () => {
  it('remplace style, type et format ; garde lieux, textes, code QR et illustration', () => {
    const base = personal(), target = recipeOf(normDoc({kind: 'map', style: {theme: 'encre', layout: 'souvenir', margin: 9}, output: {format: '50x70', orientation: 'portrait'}}));
    const out = applyRecipe(base, target);
    expect(out.style).toEqual(target.style); expect(out.kind).toBe('map'); expect(out.output).toEqual(target.output);
    expect(out.places).toEqual(base.places); expect(out.texts).toEqual(base.texts); expect(out.qr).toEqual(base.qr); expect(out.illustration).toEqual(base.illustration);
  });
  it('ne modifie pas l\'affiche d\'origine', () => {
    const base = personal(), s = JSON.stringify(base); applyRecipe(base, startingRecipe()); expect(JSON.stringify(base)).toBe(s);
  });
  it('les positions libres de texte voyagent avec le style', () => {
    const r = recipeOf(personal()); expect(r.style.typography.illusText.free).toEqual({x: 0.3, y: 0.7}); expect(r.style.typography.illusText.ffree).toEqual({x: 0.5, y: 0.9});
    expect(applyRecipe(defaultDoc(), r).style.typography.illusText.free).toEqual({x: 0.3, y: 0.7});
  });
});

describe('lien #s= : seuls les écarts aux valeurs par défaut', () => {
  it('une recette par défaut ne code rien', () => { expect(recipeDiff(parseRecipe({}))).toEqual({}); });
  it('aller-retour : la recette lue d\'après son écart est identique', () => {
    const r = recipeOf(personal()); expect(parseRecipe(recipeDiff(r))).toEqual(r);
    const s = startingRecipe(); expect(parseRecipe(recipeDiff(s))).toEqual(s);
  });
  it('l\'écart est court : une recette typique tient en quelques centaines de caractères avant compression', () => {
    const d = JSON.stringify(recipeDiff(recipeOf(personal())));
    expect(d.length).toBeLessThan(500); expect(d).toContain('neon'); expect(d).not.toContain('"serif"');
  });
});

describe('fichier .cms-style.json', () => {
  it('enveloppe nommée et versionnée, relue à l\'identique', () => {
    const r = recipeOf(personal()), f = recipeFile('  Mon style  ', r);
    expect(f).toMatchObject({format: RECIPE_FORMAT, version: 1, name: 'Mon style'});
    const back = parseRecipeFile(JSON.parse(JSON.stringify(f)))!; expect(back.name).toBe('Mon style'); expect(back.recipe).toEqual(r);
  });
  it('refuse ce qui n\'est pas une recette', () => {
    for (const x of [null, [], 'x', {}, {format: 'city-map-studio/configuration', style: {}}, {format: RECIPE_FORMAT}, {format: RECIPE_FORMAT, style: 'x'}]) expect(parseRecipeFile(x), JSON.stringify(x)).toBeNull();
  });
  it('lecture indulgente : champ invalide → défaut, champ inconnu ignoré, nom absent → « Ma recette »', () => {
    const b = parseRecipeFile({format: RECIPE_FORMAT, version: 99, style: {theme: 'inexistant', margin: 999, futur: 1}, output: {format: 'a3'}})!;
    expect(b.name).toBe('Ma recette'); expect(b.recipe.style.theme).toBe('souvenir'); expect(b.recipe.style.margin).toBe(6.5); expect(b.recipe.output.format).toBe('a3');
  });
});
