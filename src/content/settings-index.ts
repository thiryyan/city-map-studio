/* City Map Studio — Index du registre des réglages chargé au démarrage (#166). PRODUIT par `npm run registre` depuis
 * src/content/settings.ts : ne pas modifier à la main (tests/node/registre.test.ts échoue s'il n'est pas à jour). */
import type {StepId} from './settings-sections.js';

/** Cibles de l'inspecteur : section du journal d'emprises → étape et élément du panneau qui prend le focus */
export const JOURNAL_TARGETS: Record<string, {step: StepId; focus: string}> = {
  "story.title": {step: 'story', focus: "[data-k=\"texts.title\"]"},
  "story.subtitle": {step: 'story', focus: "[data-k=\"texts.subtitle\"]"},
  "story.dedication": {step: 'story', focus: "[data-k=\"texts.dedication\"]"},
  "story.names": {step: 'story', focus: "[data-k=\"texts.names\"]"},
  "story.date": {step: 'story', focus: "[data-k=\"texts.date\"]"},
  "story.coords": {step: 'story', focus: "#coordsManual"},
  "story.sound": {step: 'story', focus: "#qr-content, #sound summary"},
  "story.wave": {step: 'story', focus: "#sound summary"},
  "place.frame": {step: 'place', focus: "#zoom"},
  "place.marker": {step: 'place', focus: "#marks .card.on, #marks .card"},
  "place.places": {step: 'place', focus: "#btn-add-place"},
  "place.sky": {step: 'place', focus: "#sky-when"},
  "look.ornaments": {step: 'look', focus: "[data-k=\"style.ornaments.scale\"]"},
  "look.sources": {step: 'look', focus: "[data-k=\"style.attribution\"]"},
  "look.illustration": {step: 'look', focus: "#illustration-section button, #illustration-section input"},
  "look.plates": {step: 'look', focus: "#t-deco-seg .chip.on, #t-deco-seg .chip"},
};

/** Champs de « Plus de réglages » dont l'écart au défaut ouvre la section d'office, par étape */
export const WATCHED: Partial<Record<StepId, readonly string[]>> = {
  story: ['style.typography.textScaleAll', 'style.typography.textScale.title', 'style.typography.textScale.subtitle', 'style.typography.textScale.dedication', 'style.typography.textScale.names', 'style.typography.textScale.date', 'style.typography.textScale.coords', 'style.typography.dedWrap', 'texts.coordsManual', 'style.typography.coordFormat'],
  look: ['style.effects.foil', 'style.stroke', 'style.waterScale', 'style.effects.hatch', 'style.effects.outline', 'style.effects.pencil', 'style.effects.glow', 'style.effects.waterlines', 'style.effects.dots', 'style.effects.parkHatch', 'style.effects.riso', 'style.effects.halo', 'style.effects.quarter', 'style.ornaments.scale', 'style.ornaments.compass', 'style.ornaments.grid', 'style.layers.parks', 'style.layers.buildings', 'style.layers.rail', 'style.attribution', 'style.typography.illusText.off', 'style.typography.illusText.plate.alpha', 'style.typography.illusText.plate.gap', 'style.typography.illusText.plate.w'],
};
