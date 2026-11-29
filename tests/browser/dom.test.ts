// Socle navigateur (src/core/dom.ts) : éléments, boutons, état, messages, chargement de script ; mesure des gestes.
import {afterEach, beforeEach, describe, expect, test, vi} from 'vitest';
import {$, h, loadScript, pressed, setSeg, setStatus, toast} from '../../src/core/dom.js';

beforeEach(() => {
  document.body.innerHTML = `<div id="seg"><button data-v="a" role="radio">A</button><button data-v="b">B</button></div>
    <span id="st-text"></span><span id="st-pill"></span><span id="st-dot"></span><div id="toast"></div>`;
  vi.useFakeTimers();
});
afterEach(() => { vi.useRealTimers(); document.body.innerHTML = ''; });

describe('h', () => {
  test('crée un élément : propriétés, dataset, style, attribut tiret, enfants texte non interprétés', () => {
    const e = h('button', {type: 'button', className: 'card', dataset: {v: 'x'}, style: {color: 'red'}, 'aria-label': 'Libellé'}, '<b>gras</b>', null, h('i', {}, 'i'));
    expect(e.type).toBe('button'); expect(e.className).toBe('card'); expect(e.dataset.v).toBe('x');
    expect(e.style.color).toBe('red'); expect(e.getAttribute('aria-label')).toBe('Libellé');
    expect(e.textContent).toBe('<b>gras</b>i'); expect(e.querySelector('b')).toBeNull();
  });
});

describe('sélecteurs', () => {
  test('setSeg : un seul bouton « on », rôle radio → aria-checked, sinon aria-pressed', () => {
    setSeg('seg', 'b');
    const [a, b] = [...document.querySelectorAll<HTMLElement>('#seg button')];
    expect(a.classList.contains('on')).toBe(false); expect(a.getAttribute('aria-checked')).toBe('false');
    expect(b.classList.contains('on')).toBe(true); expect(b.getAttribute('aria-pressed')).toBe('true');
  });
  test('pressed bascule la classe et l\'état ARIA', () => {
    const b = $('seg'); pressed(b, true); expect(b.classList.contains('on')).toBe(true); expect(b.getAttribute('aria-pressed')).toBe('true');
    pressed(b, false); expect(b.getAttribute('aria-pressed')).toBe('false');
  });
});

describe('état et messages', () => {
  test('setStatus : « Prêt » réduit à la pastille ; un message sans gravité s\'efface après 4 s ; une erreur reste', () => {
    setStatus('Prêt'); expect($('st-pill').classList.contains('quiet')).toBe(true);
    setStatus('Carte chargée'); expect($('st-pill').classList.contains('quiet')).toBe(false);
    vi.advanceTimersByTime(4000); expect($('st-pill').classList.contains('quiet')).toBe(true);
    setStatus('Échec', 'err', 'détail'); vi.advanceTimersByTime(10000);
    expect($('st-pill').classList.contains('quiet')).toBe(false); expect($('st-dot').className).toBe('dot err'); expect($('st-pill').title).toBe('Échec — détail');
  });
  test('toast : message, erreur, bouton d\'action qui l\'exécute ; disparition différée', () => {
    toast('Fait'); expect($('toast').className).toBe('show'); vi.advanceTimersByTime(3200); expect($('toast').className).toBe('');
    toast('Oups', true); expect($('toast').className).toBe('show err'); vi.advanceTimersByTime(6000); expect($('toast').className).toBe('');
    const fn = vi.fn(); toast('Annulable', false, {label: 'Annuler', fn});
    expect($('toast').className).toBe('show act'); ($('toast').querySelector('button') as HTMLButtonElement).click();
    expect(fn).toHaveBeenCalled(); expect($('toast').className).toBe('');
  });
});

describe('loadScript', () => {
  test('un script introuvable est refusé (« bloqué ») ; sans réponse, délai dépassé', async () => {
    vi.useRealTimers();
    await expect(loadScript('/lib/n-existe-pas.js', 5000)).rejects.toThrow('bloqué');
    vi.useFakeTimers();
    const p = loadScript('http://10.255.255.1/x.js', 100); const guard = expect(p).rejects.toThrow(/délai dépassé|bloqué/); vi.advanceTimersByTime(101); await guard;
  });
  test('un script local se charge et s\'exécute', async () => {
    vi.useRealTimers();
    await loadScript('/lib/sky/sky-data.js', 15000);
    expect((globalThis as {SKY_DATA?: unknown}).SKY_DATA).toBeTruthy();
  });
});
