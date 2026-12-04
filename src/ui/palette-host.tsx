/* City Map Studio — Ouverture de la palette de commandes (Horizon 5, lot 1, #166 ; décisions D2, D4, D8).
 * Seule partie chargée au démarrage : la loupe (bout de la barre des étapes, toujours visible, à portée de pouce), la fenêtre et son
 * champ, les raccourcis (Ctrl + K, Cmd + K, « / » hors d'un champ) et le retour Android. Le champ prend le focus dans le geste même
 * de l'ouverture : iOS et Android ouvrent alors le clavier tout de suite, avant que le composant (src/ui/command-palette.tsx,
 * morceau import() précaché) ne soit chargé ; ce qui est tapé pendant le chargement est gardé. */
import {toast} from '../core/dom.js';
import {closeDialog, dlgCancel, openDialog} from './dialogs.js';

const ID = 'cmdk';
let pushed = false, loading: Promise<{attach: (d: HTMLDialogElement, input: HTMLInputElement) => void}> | null = null;
const dialog = () => document.getElementById(ID) as HTMLDialogElement;
const input = () => document.getElementById('cmdk-q') as HTMLInputElement;

/** Loupe : placée au bout de la barre des étapes (src/ui/step-bar.tsx) */
export const SearchButton = () => <button type="button" class="cmdk-btn" id="btn-cmdk" aria-label="Rechercher un réglage" aria-haspopup="dialog" aria-keyshortcuts="Control+K Meta+K /"
  title="Rechercher un réglage (Ctrl + K)" onClick={openPalette}>
  <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><circle cx="8.5" cy="8.5" r="5.5" fill="none" stroke="currentColor" stroke-width="2" /><path d="M12.6 12.6 17 17" stroke="currentColor" stroke-width="2" stroke-linecap="round" /></svg>
</button>;

/** Hauteur visible (clavier virtuel déduit, iOS et Android) : la liste tient entre le champ et le clavier */
function fit(): void {
  const d = dialog(), vv = window.visualViewport; if (!d?.open || !vv) return;
  d.style.height = vv.height + 'px'; d.style.top = vv.offsetTop + 'px';
}

/** Aide après inactivité (#182, chantier D) : une seule fois par appareil, tant que la palette n'a pas été ouverte, un message bref la rappelle */
const HINT_KEY = 'cms:hint:cmdk', IDLE_MS = 90_000;
const hintDone = (): boolean => { try { return !!localStorage.getItem(HINT_KEY); } catch (_) { return true; } };
const markHint = (): void => { try { localStorage.setItem(HINT_KEY, '1'); } catch (_) { /* sans localStorage */ } };
function armIdleHint(): void {
  if (hintDone()) return;
  let t = 0;
  const arm = () => {
    clearTimeout(t); if (hintDone()) return;
    t = window.setTimeout(() => {
      if (hintDone() || document.querySelector('dialog[open]') || document.hidden) { arm(); return; }
      markHint(); toast(matchMedia('(pointer:coarse)').matches ? 'Astuce : la loupe retrouve n\'importe quel réglage' : 'Astuce : Ctrl / ⌘ + K retrouve n\'importe quel réglage');
    }, IDLE_MS);
  };
  for (const ev of ['pointerdown', 'keydown'] as const) addEventListener(ev, arm, {passive: true, capture: true});
  arm();
}

export function openPalette(): void {
  const d = dialog(), q = input(); if (!d || d.open) return;
  markHint();
  q.value = ''; openDialog(ID); q.focus();   // dans le geste : clavier virtuel ouvert d'emblée
  fit();
  try { history.pushState({cmsCmdk: 1}, ''); pushed = true; } catch (_) { pushed = false; }
  (loading ??= import('./command-palette.js')).then(m => { if (d.open) m.attach(d, q); });
}
/** Ferme la palette ; `fromHistory` : retour Android (l'entrée d'historique est déjà retirée) */
export function closePalette(fromHistory = false): void {
  const d = dialog(); if (!d?.open) return;
  closeDialog(ID);
  if (pushed && !fromHistory) { pushed = false; try { if (history.state?.cmsCmdk) history.back(); } catch (_) { /* historique indisponible */ } }
  pushed = false;
}

export function initPalette(): void {
  dlgCancel[ID] = () => closePalette();
  document.getElementById('cmdk-close')!.onclick = () => closePalette();
  window.visualViewport?.addEventListener('resize', fit); window.visualViewport?.addEventListener('scroll', fit);
  dialog().addEventListener('close', () => { dialog().style.height = ''; dialog().style.top = ''; });
  dialog().addEventListener('click', e => { if (e.target === dialog()) closePalette(); });   // toucher hors de la boîte (ordinateur)
  addEventListener('popstate', () => { if (dialog()?.open) closePalette(true); });
  armIdleHint();
  addEventListener('keydown', e => {
    const t = e.target as HTMLElement, field = t.matches?.('input,textarea,select,[contenteditable=true]');
    if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'k') { e.preventDefault(); dialog()?.open ? closePalette() : openPalette(); }
    else if (e.key === '/' && !field && !e.ctrlKey && !e.metaKey && !e.altKey && !document.querySelector('dialog[open]')) { e.preventDefault(); openPalette(); }
  });
}
