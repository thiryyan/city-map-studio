/* City Map Studio — Ambiance proposée au premier lancement (#59) (#118, issu de features.ts). */
import {$, toast} from '../core/dom.js';
import {welcomePicked, welcomeShown} from '../core/ui-signals.js';
import {AMBIANCES, FONTS, THEMES} from '../content/config.js';
import {useEffect, useRef} from 'preact/hooks';
import {render} from 'preact';
import {applyAmbiance} from '../features/presets.js';
import {thumb} from '../view/thumbnails.js';
import {ExpressButton} from './express.js';
// ---------- Ambiance au premier lancement ----------
// Proposée une seule fois : première visite sans affiche enregistrée, ni lien partagé ; après la demande d'accord.
const WELCOME_KEY='cms:welcomed';
let welcomeDone=true;
/** Au démarrage, une fois le stockage relu : première visite = ni proposition déjà vue, ni affiche enregistrée, ni lien partagé */
function initWelcome(hadDoc: boolean){
  let seen=true; try{ seen=!!localStorage.getItem(WELCOME_KEY); }catch(e){}
  welcomeDone=seen || hadDoc || /^#a=/.test(location.hash);
}
/** Premier lancement (#59) : une proposition d'ambiance non bloquante en tête des réglages, après l'éventuelle demande d'accord.
 *  L'affiche par défaut est visible tout de suite ; la proposition se ferme d'un toucher et ne revient plus, une fois fermée ou utilisée. */
function maybeWelcome(){
  try{ if(localStorage.getItem(WELCOME_KEY)) welcomeDone=true; }catch(e){}   // choix fait dans un autre onglet ou depuis le démarrage
  if(welcomeDone || welcomeShown.value) return;
  if($('consent').classList.contains('show')) return;   // repris après le choix d'accord (giveConsent / declineConsent)
  welcomePicked.value=''; welcomeShown.value=true; document.querySelector<HTMLElement>('.tabbody')!.scrollTop=0;
}
/** La proposition ne reviendra plus (utilisée ou fermée). hide=false : choix d'une ambiance, la proposition reste affichée
 *  pour en essayer d'autres jusqu'à sa fermeture */
function closeWelcome(hide=true){
  welcomeDone=true; try{ localStorage.setItem(WELCOME_KEY,'1'); }catch(e){}
  if(!hide) return;
  const had=document.getElementById('wel-strip')?.contains(document.activeElement); welcomeShown.value=false;
  if(had) document.querySelector<HTMLElement>('#tabs .on')?.focus();
}

export {closeWelcome, initWelcome, maybeWelcome, WELCOME_KEY, welcomeDone};

/** Vignette d'une ambiance : dessinée à l'affichage, puis redessinée quand ses polices sont chargées */
function AmbThumb({k}: {k: string}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const p = AMBIANCES.find(a => a[0] === k)![2];
    const draw = () => ref.current && thumb(ref.current, {'style.layout': p.layout, 'style.colors': THEMES[p.theme].c, 'style.typography.font': p.font, 'style.typography.fontTitle': p.fontTitle, 'style.markerStyle': p.markerStyle});
    draw();
    Promise.all([p.font, p.fontTitle].filter(Boolean).flatMap(f => FONTS[f].load).map(f => document.fonts.load(f).catch(() => 0))).then(draw);
  }, []);
  return <canvas ref={ref} width={70} height={99} />;
}

/** Proposition du premier lancement (#59, #182 chantier D) : le choix explicite du parcours (Express ou Atelier complet), la palette de commandes en avant,
 *  puis des ambiances ; non bloquante, fermée d'un toucher, elle ne revient plus une fois fermée ou utilisée */
function Welcome() {
  const picked = welcomePicked.value, touch = matchMedia('(pointer:coarse)').matches;
  return <section class="welstrip" id="wel-strip" aria-labelledby="wel-title" hidden={!welcomeShown.value}>
    <div class="welhead"><h2 id="wel-title">Par où commencer ?</h2>
      <button class="btn sm" type="button" id="wel-close" aria-label="Fermer la proposition de départ" onClick={() => { closeWelcome(); toast('Express reste proposé dans l\'étape L\'histoire, les ambiances dans L\'allure'); }}>✕</button></div>
    <div class="row mb8">
      <ExpressButton id="wel-express" class="btn pri grow" label="Créer en cinq gestes (Express)" />
      <button type="button" class="btn grow" id="wel-full" onClick={() => { closeWelcome(); toast('Atelier complet : quatre étapes, du texte à l\'objet'); }}>Atelier complet</button></div>
    <p class="hint" id="wel-search">Un réglage à retrouver ? {touch ? 'Touchez la loupe, à droite des étapes.' : <>Tapez <kbd>Ctrl</kbd> / <kbd>⌘</kbd> + <kbd>K</kbd> ou touchez la loupe, à droite des étapes.</>}</p>
    <p class="sublbl" id="wel-amb-label">Ou partir d'une ambiance</p>
    <p class="hint">Thème, polices, gabarit, repère et papier assortis, en un toucher ; tout reste modifiable, et « Annuler » revient en arrière.</p>
    <div class="fonts ambs" id="wel-amb" role="group" aria-labelledby="wel-amb-label">
      {welcomeShown.value && AMBIANCES.map(([k, n]) =>
        <button type="button" key={k} data-v={k} aria-pressed={picked === k} class={picked === k ? 'on' : ''} onClick={() => { closeWelcome(false); applyAmbiance(k); welcomePicked.value = k; }}><AmbThumb k={k} /><small>{n}</small></button>)}
    </div>
  </section>;
}
export function mountWelcome(): void { render(<Welcome />, document.getElementById('welcome-root')!); }
