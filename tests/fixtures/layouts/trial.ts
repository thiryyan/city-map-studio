// Gabarit d'essai : un fichier de données pures, et une ligne dans le registre (tests/node/layout-trial.test.ts).
import type {LayoutDef} from '../../../src/content/layouts/types.js';
import {below, col} from '../../../src/content/layouts/shared.js';

export const trial: LayoutDef = {
  id: 'trial', name: 'Essai',
  traits: {family: 'map', frame: 'hairline'},
  portrait: {zones: {map: {x: 'm', y: 'm', w: 'W - 2*m', h: '0.5*U'}, text: below('map', 0.03)}},
  landscape: {zones: {map: {x: 'm', y: 'm', w: 'W*0.5', h: 'H - 2*m'}, ...col('map.x + map.w')}},
};
