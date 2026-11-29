/* City Map Studio — Garde des curseurs du panneau : pas de réglage accidentel en faisant défiler (#92).
 * Au toucher, un champ « range » du panneau n'obéit que si le doigt se pose sur sa poignée ; ailleurs (piste), le geste sert
 * au défilement et toute valeur qu'il aurait provoquée est annulée. Souris et clavier : inchangés. Un réglage abouti propose
 * « Annuler » (historique existant). S'applique à tout champ « range » du panneau, des composants comme du balisage. */
import {toast} from '../core/dom.js';

const SLIDER_GRAB = 26;   // px autour du centre de la poignée
export function installSliderGuard(undo: () => void): void {
  const inPanel = (el: EventTarget | null): el is HTMLInputElement => !!(el instanceof Element && el.matches('input[type=range]') && el.closest('#panel'));
  let guard: {el: HTMLInputElement; v: string} | null = null;
  document.addEventListener('touchstart', e => {
    const el = e.target; guard = null; if (!inPanel(el)) return;
    const r = el.getBoundingClientRect(), mn = +el.min || 0, mx = +el.max || 100, f = mx > mn ? (+el.value - mn) / (mx - mn) : 0, th = 20;
    const x = r.left + th / 2 + f * (r.width - th), t = e.touches[0];
    if (Math.abs(t.clientX - x) > SLIDER_GRAB) guard = {el, v: el.value};
  }, {capture: true, passive: true});
  const end = () => { if (guard) { guard.el.value = guard.v; guard = null; } };
  document.addEventListener('touchend', e => { if (guard) { e.preventDefault(); end(); } }, {capture: true, passive: false});   // pas de saut au toucher de la piste
  document.addEventListener('touchcancel', end, {capture: true});
  document.addEventListener('input', e => { if (guard && e.target === guard.el) { e.stopImmediatePropagation(); guard.el.value = guard.v; } }, true);
  document.addEventListener('change', e => { if (guard && e.target === guard.el) e.stopImmediatePropagation(); }, true);
  // « Annuler » après un réglage
  const v0 = new WeakMap<HTMLInputElement, string>();
  const note = (e: Event) => { const t = e.target; if (inPanel(t) && !guard) v0.set(t, t.value); };
  document.addEventListener('pointerdown', note, true); document.addEventListener('keydown', note, true);
  document.addEventListener('change', e => {
    const el = e.target; if (!inPanel(el) || !v0.has(el) || v0.get(el) === el.value) return;
    v0.delete(el);
    const lab = (el.id && document.querySelector<HTMLElement>(`label[for="${el.id}"]`)?.textContent) || el.getAttribute('aria-label') || 'Réglage';
    toast(`${lab} modifié`, false, {label: 'Annuler', fn: undo});
  });
}
