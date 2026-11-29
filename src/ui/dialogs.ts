import {onUi} from '../core/port.js';
/* City Map Studio — Fenêtres modales et écran d'attente (issu de src/core/doc/state.ts, #125).
 * <dialog> + showModal() : focus retenu dans la fenêtre, arrière-plan inerte, touche Échap (événement « cancel »).
 * La classe « show » reste posée sur la fenêtre ouverte (état lisible par les tests et le CSS de secours). */
const dlgOpener = new Map<string, Element | null>(), dlgCancel: Record<string, () => void> = {};
const dlg = (id: string) => document.getElementById(id) as HTMLDialogElement;
function openDialog(id: string){
  const d = dlg(id); if (d.open) return;
  dlgOpener.set(id, document.activeElement); d.classList.add('show');
  if (typeof d.showModal === 'function') d.showModal(); else d.setAttribute('open', '');
}
function closeDialog(id: string){
  const d = dlg(id); d.classList.remove('show');
  if (d.open) { if (typeof d.close === 'function') d.close(); else d.removeAttribute('open'); }
  const o = dlgOpener.get(id); dlgOpener.delete(id);
  if (o && o !== document.body && o.isConnected && typeof (o as HTMLElement).focus === 'function') (o as HTMLElement).focus({preventScroll: true});   // retour à l'élément d'origine
}
/** Échap : action propre à chaque fenêtre (refuser, passer, fermer) au lieu de la fermeture brute du navigateur */
function initDialogs(){
  for (const d of document.querySelectorAll('dialog.modal')) {
    d.addEventListener('cancel', e => { e.preventDefault(); (dlgCancel[d.id] || (() => closeDialog(d.id)))(); });
    d.addEventListener('close', () => d.classList.remove('show'));
  }
}
/** Écran d'attente : annoncé aux lecteurs d'écran, le reste de la page devient inerte */
let busyFocus: Element | null = null;
const byId = (id: string) => document.getElementById(id) as HTMLElement;
function setBusy(on: boolean, txt?: string){
  if (txt) byId('busy-text').textContent = txt;
  if (on && !busyFocus) busyFocus = document.activeElement;   // la page devient inerte : le focus est rendu à la fin
  byId('busy').classList.toggle('show', !!on);
  byId('app').inert = !!on; byId('busy').setAttribute('aria-busy', String(!!on));
  if (!on && busyFocus) { const f = busyFocus; busyFocus = null; if (f.isConnected && typeof (f as HTMLElement).focus === 'function') (f as HTMLElement).focus({preventScroll: true}); }
}

onUi('openDialog', openDialog); onUi('closeDialog', closeDialog); onUi('setBusy', setBusy);
export {closeDialog, dlgCancel, initDialogs, openDialog, setBusy};
