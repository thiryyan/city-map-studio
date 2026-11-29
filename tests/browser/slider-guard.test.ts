// Garde des curseurs du panneau (#92) : au toucher, un curseur n'obéit que si le doigt se pose sur sa poignée.
import {afterEach, beforeAll, beforeEach, describe, expect, test, vi} from 'vitest';
import {installSliderGuard} from '../../src/ui/slider-guard.js';

const undo = vi.fn();
beforeAll(() => installSliderGuard(undo));
let input: HTMLInputElement;
beforeEach(() => {
  document.body.innerHTML = '<div id="panel"><input type="range" id="s" min="0" max="100" value="50" style="width:200px;display:block;margin:0;padding:0"></div><div id="toast"></div>';
  input = document.getElementById('s') as HTMLInputElement;
});
afterEach(() => { document.body.innerHTML = ''; undo.mockClear(); });

const touch = (type: string, x: number) => {
  const r = input.getBoundingClientRect(), t = new Touch({identifier: 1, target: input, clientX: x, clientY: r.top + 5});
  const e = new TouchEvent(type, {bubbles: true, cancelable: true, touches: type === 'touchend' ? [] : [t], changedTouches: [t]});
  input.dispatchEvent(e); return e;
};
const setValue = (v: string) => { input.value = v; input.dispatchEvent(new Event('input', {bubbles: true})); input.dispatchEvent(new Event('change', {bubbles: true})); };

describe('garde des curseurs (#92)', () => {
  test('doigt posé loin de la poignée : la valeur provoquée par le geste est annulée, pas de saut au toucher', () => {
    const r = input.getBoundingClientRect(), seen: string[] = [];
    input.addEventListener('input', () => seen.push(input.value));
    touch('touchstart', r.left + 8);   // la poignée est au milieu (50 %) : la piste est touchée, pas la poignée
    setValue('10');
    expect(input.value).toBe('50'); expect(seen).toEqual([]);   // l'événement est arrêté et la valeur rendue
    const end = touch('touchend', r.left + 8);
    expect(end.defaultPrevented).toBe(true);
    expect(input.value).toBe('50');
  });
  test('doigt posé sur la poignée : le réglage passe et propose « Annuler »', () => {
    const r = input.getBoundingClientRect();
    touch('touchstart', r.left + r.width / 2);   // poignée au centre
    document.dispatchEvent(new Event('pointerdown', {bubbles: true}));
    input.dispatchEvent(new Event('pointerdown', {bubbles: true}));
    setValue('70');
    expect(input.value).toBe('70');
    expect(document.getElementById('toast')!.textContent).toContain('modifié');
  });
  test('hors du panneau : aucun effet', () => {
    const out = document.createElement('input'); out.type = 'range'; document.body.append(out);
    const t = new Touch({identifier: 2, target: out, clientX: 0, clientY: 0});
    out.dispatchEvent(new TouchEvent('touchstart', {bubbles: true, cancelable: true, touches: [t], changedTouches: [t]}));
    out.value = '30'; out.dispatchEvent(new Event('input', {bubbles: true}));
    expect(out.value).toBe('30');
  });
});
