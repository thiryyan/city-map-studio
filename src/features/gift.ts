/* City Map Studio — Présentoir (H5, #169, bloc C ; décisions D15, E14) : lien `#view=gift&a=…`.
 * Écran d'accueil « Une affiche vous attend » puis l'affiche éclairée, sans menus. Même lien `#a=` et même validation que le partage
 * (decodeShare → parseDoc) ; `view=gift` ne change que l'affichage.
 * Sécurité : ce chemin remplace le démarrage de l'atelier — il ne lit ni n'écrit IndexedDB (pas de loadStorage, pas d'enregistrement),
 * ne télécharge rien et n'ouvre aucune action (export, Mes affiches) sans geste du destinataire. Le bouton « Découvrir » annonce le
 * chargement de la carte depuis OpenFreeMap et vaut accord réseau. Chargé à la demande (import()), précaché. */
import {h} from '../core/dom.js';
import {replaceState} from '../core/doc/store.js';
import {ui} from '../core/doc/state.js';
import {exportSpec} from '../core/geo/geo.js';
import type {PosterDoc} from '../core/doc/schema.js';
import {acceptConsent} from '../services/consent.js';
import {loadMaplibre} from '../map/engines.js';
import {buildLightLayers, EFFECTS, freeLayers} from '../view/light-layers.js';
import {lightControls, mountStage} from '../view/light-stage.js';
import {decodeShare} from './share.js';

/** Peut-on offrir cette affiche ? Seules les affiches de carte (moteur GPU) : ni illustrations (l'image n'est pas dans le lien) ni moteur Fichier */
export const giftable = (d: PosterDoc) => d.kind === 'map';

export async function runGift(a: string): Promise<void> {
  document.getElementById('app')?.setAttribute('inert', '');   // l'atelier, jamais monté, reste hors d'atteinte
  const root = h('main', {className: 'gift', role: 'dialog'}); root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-label', 'Une affiche vous attend');
  document.body.append(root);
  const open = h('button', {type: 'button', className: 'btn sm gift-open'}, 'Ouvrir dans l\'atelier');
  // « Ouvrir dans l'atelier » : geste du destinataire ; la page repart en mode atelier avec le même lien `#a=`
  open.addEventListener('click', () => { location.replace(location.pathname + location.search + '#a=' + a); location.reload(); });
  const say = (title: string, text: string, extra: Node[] = []) => { root.classList.remove('staged'); root.replaceChildren(h('h1', {}, title), h('p', {role: 'status'}, text), ...extra, open); };
  let d: PosterDoc;
  try { d = await decodeShare(a); }
  catch (e) { say('Lien illisible', 'Ce lien d\'affiche ne peut pas être lu : ' + ((e as Error).message || e)); return; }
  if (!giftable(d)) { say('Affiche non disponible ici', 'Cette affiche (illustration ou moteur Fichier) ne peut pas être présentée par lien : l\'image n\'est pas dans le lien.'); return; }
  const go = h('button', {type: 'button', className: 'btn pri'}, 'Découvrir');
  say('Une affiche vous attend', 'Découvrir charge la carte depuis OpenFreeMap (un service tiers) : en touchant « Découvrir », vous acceptez cette connexion.', [go]);
  go.focus();
  go.addEventListener('click', async () => {
    go.disabled = true; acceptConsent();   // « Découvrir » vaut accord réseau (D15, E14)
    const status = h('p', {role: 'status', className: 'light-status'}, 'Chargement de la carte…');
    root.replaceChildren(status, open);
    try {
      replaceState(d); ui.engine = 'maplibre';   // en mémoire seulement : rien n'est enregistré
      if (!(await loadMaplibre())) throw new Error('la librairie cartographique est injoignable');
      const spec = exportSpec(), ar = spec.W / spec.H, dpr = Math.min(2, devicePixelRatio || 1);
      const maxH = Math.min(innerHeight * 0.74, innerWidth * 0.92 / ar), H = Math.min(1500, Math.round(maxH * dpr)), W = Math.round(H * ar);
      const L = await buildLightLayers(W, H, EFFECTS.map(e => e.id), t => { status.textContent = t; });
      const host = h('div', {className: 'gift-stage light-wall'}); root.classList.add('staged'); root.replaceChildren(host, status, open);
      const st = mountStage(host, L); status.textContent = '';
      root.insertBefore(lightControls(st), status);
      addEventListener('pagehide', () => { st.dispose(); freeLayers(L); }, {once: true});
    } catch (e) { say('Affiche indisponible', 'La carte n\'a pas pu être chargée : ' + ((e as Error).message || e)); }
  });
}
