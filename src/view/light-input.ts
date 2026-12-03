/* City Map Studio — Commandes de la lumière (H5, #169, bloc B) : position de la source lumineuse dans l'affiche, de 0 à 1.
 *   - ordinateur : position du pointeur au-dessus de l'affiche ;
 *   - téléphone : DeviceOrientationEvent (iPhone : DeviceOrientationEvent.requestPermission(), dans un geste, bouton « Activer l'effet
 *     de lumière » ; HTTPS exigé par Safari) ;
 *   - sans autorisation (ou sans capteur) : glisser le doigt.
 * prefers-reduced-motion : aucune commande automatique, la lumière reste à sa position de repos (image fixe). */
import {REST, posFromTilt, type LightPos} from '../core/light.js';
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export {REST, posFromTilt, type LightPos};
export const reducedMotion = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; } };
/** Le navigateur demande-t-il une autorisation dans un geste pour lire le capteur (Safari sur iPhone) ? */
export const needsSensorPermission = () => typeof (globalThis as {DeviceOrientationEvent?: {requestPermission?: unknown}}).DeviceOrientationEvent?.requestPermission === 'function';
export const hasSensor = () => typeof DeviceOrientationEvent !== 'undefined' && typeof window !== 'undefined' && 'ondeviceorientation' in window;

export type InputControl = {
  /** Lecture du capteur active ? */
  readonly sensor: boolean;
  /** Dans un geste de l'utilisateur : demande l'autorisation (iPhone) puis écoute le capteur ; renvoie true si le capteur est actif */
  enableSensor(): Promise<boolean>;
  recalibrate(): void;
  dispose(): void;
};
/** Branche les commandes sur `el` (l'affiche) ; `set` reçoit les positions. Sans effet en mouvement réduit. */
export function bindInput(el: HTMLElement, set: (p: LightPos) => void): InputControl {
  const still = reducedMotion();
  let ref: {g: number; b: number} | null = null, last: {g: number; b: number} | null = null, sensor = false;
  const rel = (e: PointerEvent): LightPos => { const r = el.getBoundingClientRect(); return {x: clamp((e.clientX - r.left) / r.width), y: clamp((e.clientY - r.top) / r.height)}; };
  const move = (e: PointerEvent) => { if (e.pointerType === 'mouse' || e.buttons) set(rel(e)); };   // souris : survol ; doigt et stylet : glissé
  const down = (e: PointerEvent) => { if (e.pointerType !== 'mouse') set(rel(e)); };
  const onTilt = (e: DeviceOrientationEvent) => {
    if (e.gamma == null || e.beta == null) return;
    last = {g: e.gamma, b: e.beta}; ref ??= {...last}; sensor = true; set(posFromTilt(e.gamma, e.beta, ref));
  };
  if (!still) { el.addEventListener('pointermove', move, {passive: true}); el.addEventListener('pointerdown', down, {passive: true}); }
  let listening = false;
  const listen = () => { if (listening) return; listening = true; addEventListener('deviceorientation', onTilt, {passive: true}); };
  // hors iPhone : le capteur se lit sans autorisation ; le doigt reste actif tant qu'aucune mesure n'arrive
  if (!still && !needsSensorPermission() && hasSensor()) listen();
  return {
    get sensor() { return sensor; },
    async enableSensor() {
      if (still) return false;
      const D = DeviceOrientationEvent as unknown as {requestPermission?: () => Promise<string>};
      if (D.requestPermission) { try { if (await D.requestPermission() !== 'granted') return false; } catch { return false; } }
      listen(); return true;
    },
    recalibrate() { ref = last ? {...last} : null; },
    dispose() { el.removeEventListener('pointermove', move); el.removeEventListener('pointerdown', down); removeEventListener('deviceorientation', onTilt); },
  };
}
