// Composants communs de l'interface (lot 2 H2, #126) : Section et « Plus de réglages », Segmented, Toggle, Slider, ChoiceGrid.
import {afterEach, beforeEach, describe, expect, test} from 'vitest';
import {h, render} from 'preact';
import {act} from 'preact/test-utils';
import {MoreSettings, Section} from '../../src/ui/components/section.js';
import {Segmented} from '../../src/ui/components/segmented.js';
import {Toggle} from '../../src/ui/components/toggle.js';
import {Slider} from '../../src/ui/components/slider.js';
import {ChoiceGrid} from '../../src/ui/components/choice-grid.js';
import {ColorField} from '../../src/ui/components/color-field.js';
import {readMore} from '../../src/ui/more-memory.js';

let root: HTMLElement;
beforeEach(() => { localStorage.clear(); root = document.createElement('div'); document.body.append(root); });
afterEach(() => { render(null, root); root.remove(); localStorage.clear(); });
const mount = (vnode: ReturnType<typeof h>) => act(() => { render(vnode, root); });

describe('Section et Plus de réglages', () => {
  test('Section : titre relié à son contenu', async () => {
    await mount(h(Section, {id: 's', title: 'Titre', hint: 'Aide'}, h('p', {}, 'contenu')));
    const sec = root.querySelector('section')!;
    expect(sec.getAttribute('aria-labelledby')).toBe('s-title'); expect(root.querySelector('#s-title')!.textContent).toBe('Titre');
    expect(root.querySelector('.hint')!.textContent).toBe('Aide');
  });
  test('Plus de réglages : replié par défaut, état mémorisé par appareil (cms:more:<étape>)', async () => {
    await mount(h(MoreSettings, {step: 'look'}, h('p', {}, 'avancé')));
    const d = root.querySelector('details')!;
    expect(d.open).toBe(false); expect(d.querySelector('summary')!.textContent).toBe('Plus de réglages');
    await act(() => { d.open = true; d.dispatchEvent(new Event('toggle')); });
    expect(readMore('look')).toBe(true); expect(localStorage.getItem('cms:more:look')).toBe('1');
    await act(() => { d.open = false; d.dispatchEvent(new Event('toggle')); });
    expect(localStorage.getItem('cms:more:look')).toBeNull();
  });
  test('Plus de réglages : rouvert à partir de la mémoire ; ouverte d\'office sans mémoriser quand un réglage est actif', async () => {
    localStorage.setItem('cms:more:story', '1');
    await mount(h(MoreSettings, {step: 'story'}, 'x'));
    expect((root.querySelector('details') as HTMLDetailsElement).open).toBe(true);
    render(null, root);
    await mount(h(MoreSettings, {step: 'place', forceOpen: true, count: 2}, 'x'));
    const d = root.querySelector('details')!; await new Promise(r => setTimeout(r, 20));
    expect(d.open).toBe(true); expect(localStorage.getItem('cms:more:place')).toBeNull();
    expect(d.querySelector('.chg')!.textContent).toBe('2 modifiés');
  });
});

describe('contrôles', () => {
  test('Segmented : un seul bouton appuyé, appel au choix', async () => {
    let v = 'a'; const seen: string[] = [];
    await mount(h(Segmented, {label: 'Choix', value: v, options: [{value: 'a', label: 'A'}, {value: 'b', label: 'B'}], onChange: (x: string) => seen.push(x)}));
    const [a, b] = [...root.querySelectorAll('button')];
    expect(a.getAttribute('aria-pressed')).toBe('true'); expect(b.getAttribute('aria-pressed')).toBe('false');
    expect(root.querySelector('[role=group]')!.getAttribute('aria-label')).toBe('Choix');
    b.click(); expect(seen).toEqual(['b']);
  });
  test('Toggle : case nommée par son étiquette', async () => {
    const seen: boolean[] = [];
    await mount(h(Toggle, {label: 'Grain', checked: false, onChange: (x: boolean) => seen.push(x)}));
    const box = root.querySelector('input')!; expect(box.checked).toBe(false); box.click(); expect(seen).toEqual([true]);
  });
  test('Slider : étiquette reliée au champ, valeur lue, rappel à chaque réglage', async () => {
    const seen: number[] = [];
    await mount(h(Slider, {label: 'Zoom', min: 10, max: 18, step: 0.5, value: 12, unit: ' x', onInput: (v: number) => seen.push(v)}));
    const input = root.querySelector('input')!, label = root.querySelector('label')!;
    expect(label.htmlFor).toBe(input.id); expect(root.querySelector('output')!.textContent).toBe('12 x');
    input.value = '14'; input.dispatchEvent(new Event('input', {bubbles: true})); expect(seen).toEqual([14]);
  });
  test('ChoiceGrid : cartes appuyées selon la valeur', async () => {
    const seen: string[] = [];
    await mount(h(ChoiceGrid, {label: 'Thèmes', value: 'x', choices: [{value: 'x', label: 'X', note: 'n'}, {value: 'y', label: 'Y'}], onChange: (v: string) => seen.push(v)}));
    const cards = [...root.querySelectorAll('button')];
    expect(cards.map(c => c.getAttribute('aria-pressed'))).toEqual(['true', 'false']);
    cards[1].click(); expect(seen).toEqual(['y']);
  });
  test('ColorField : étiquette visible ou nom seul, valeur relayée', async () => {
    const seen: string[] = [];
    await mount(h(ColorField, {label: 'Eau', value: '#336699', dataC: 'water', onChange: (v: string) => seen.push(v)}));
    const input = root.querySelector('input')!;
    expect(root.querySelector('label span')!.textContent).toBe('Eau'); expect(input.dataset.c).toBe('water');
    input.value = '#112233'; input.dispatchEvent(new Event('input', {bubbles: true})); expect(seen).toEqual(['#112233']);
    await mount(h(ColorField, {bare: true, label: 'Repère', value: '#ffffff', onChange: () => {}}));
    expect(root.querySelector('input')!.getAttribute('aria-label')).toBe('Repère'); expect(root.querySelector('label')).toBeNull();
  });
});
