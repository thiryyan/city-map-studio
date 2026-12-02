/* City Map Studio — « Mes recettes » (Horizon 5, lot 2, #167) : contenu de la section de l'étape L'allure, chargé à la demande avec src/features/recipes.ts
 * (hôte : src/ui/recipes-fold.tsx). Une recette garde l'allure de l'affiche (gabarit, thème, couleurs, effets, papier, typographie, repère…), son type et son
 * format ; jamais le lieu, les textes, le code QR, l'onde ni l'image. Enregistrer, appliquer (comparer avant / après), lien, fichier, supprimer. */
import {useEffect, useState} from 'preact/hooks';
import {RECIPE_MAX} from '../core/doc/recipe.js';
import {applyRecipeNow, copyRecipeLink, downloadRecipe, importRecipeFile, initRecipes, recipes, removeRecipe, saveRecipe, suggestedName} from '../features/recipes.js';
import {LAYOUTS, THEMES} from '../content/config.js';
import type {RecipeRecord} from '../storage/recipes.js';

const FORMATS_NAME: Record<string, string> = {a4: 'A4', a3: 'A3', '50x70': '50 × 70 cm', '10x15': '10 × 15 cm'};
const describe = (r: RecipeRecord) => {
  const s = r.recipe.style, lay = LAYOUTS.find(l => l[0] === s.layout)?.[1] ?? s.layout;
  return `${lay} · ${THEMES[s.theme]?.name ?? s.theme} · ${FORMATS_NAME[r.recipe.output.format] ?? r.recipe.output.format}${r.recipe.output.orientation === 'landscape' ? ' paysage' : ''}`;
};
function Item({r}: {r: RecipeRecord}) {
  const [sure, setSure] = useState(false);
  useEffect(() => { if (!sure) return; const t = setTimeout(() => setSure(false), 4000); return () => clearTimeout(t); }, [sure]);
  return <li class="save">
    {r.thumb ? <img src={r.thumb} alt="" width={56} height={79} /> : <span class="nothumb" aria-hidden="true" />}
    <div class="meta"><b>{r.name}</b><small>{describe(r)}</small></div>
    <div class="acts">
      <button type="button" class="btn sm pri" aria-label={`Appliquer la recette « ${r.name} »`} onClick={() => applyRecipeNow(r.recipe, r.name)}>Appliquer</button>
      <button type="button" class="btn sm" aria-label={`Copier le lien de « ${r.name} »`} title="Copier le lien (#s=)" onClick={() => { void copyRecipeLink(r); }}>🔗</button>
      <button type="button" class="btn sm" aria-label={`Télécharger « ${r.name} »`} title="Télécharger le fichier .cms-style.json" onClick={() => downloadRecipe(r)}>⤓</button>
      <button type="button" class={'btn sm' + (sure ? ' confirm' : '')} aria-label={`Supprimer « ${r.name} »`} title="Supprimer" onClick={() => { if (!sure) { setSure(true); return; } void removeRecipe(r.id); }}>{sure ? 'Supprimer ?' : '✕'}</button>
    </div>
  </li>;
}
export function RecipesPanel() {
  const [name, setName] = useState('');
  useEffect(() => { void initRecipes(); }, []);
  const list = recipes.value;
  return <>
    <p class="hint">Une recette garde l'allure de l'affiche : gabarit, thème, couleurs, marges, effets, papier, plis, repère, typographie, et son format. Jamais le lieu, les textes, le code QR, l'onde ni l'image : on peut la réutiliser sur une autre affiche.</p>
    <form id="recipe-form" class="row" onSubmit={e => { e.preventDefault(); void saveRecipe(name).then(ok => { if (ok) setName(''); }); }}>
      <input type="text" id="recipe-name" class="grow" maxLength={80} aria-label="Nom de la recette" placeholder={suggestedName()} autocomplete="off" value={name} onInput={e => setName((e.currentTarget as HTMLInputElement).value)} />
      <button class="btn pri" type="submit" id="btn-recipe-save" disabled={list.length >= RECIPE_MAX}>Enregistrer</button></form>
    {list.length >= RECIPE_MAX - 5 && <p class="hint" role="status">{list.length >= RECIPE_MAX ? `Limite atteinte : ${RECIPE_MAX} recettes. Supprimez-en une pour en enregistrer une autre.` : `${list.length} recettes sur ${RECIPE_MAX}.`}</p>}
    <ul class="saves" id="recipes-list" aria-label="Mes recettes">{list.map(r => <Item key={r.id} r={r} />)}</ul>
    <p class="hint" id="recipes-empty" hidden={list.length > 0}>Aucune recette pour l'instant : réglez l'allure de l'affiche, puis « Enregistrer ».</p>
    <label class="btn wide mt8">Ouvrir un fichier de recette (.cms-style.json)<input type="file" id="recipe-in" accept=".json,application/json" hidden
      onChange={e => { const t = e.currentTarget as HTMLInputElement; const f = t.files?.[0]; if (f) void importRecipeFile(f).then(ok => { if (!ok) import('../core/dom.js').then(m => m.toast('Ce fichier n\'est pas une recette de style', true)); }); t.value = ''; }} /></label>
  </>;
}
