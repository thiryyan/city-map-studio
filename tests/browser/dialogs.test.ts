// Fenêtres modales, écran d'attente et accord préalable (src/core/doc/state.ts) : ce qui exige un vrai DOM.
import {afterEach, beforeEach, describe, expect, test, vi} from 'vitest';
import {consent, grantConsent, needConsent, refuseConsent, updateConsentInfo} from '../../src/services/consent.js';
import {closeDialog, dlgCancel, initDialogs, openDialog, setBusy} from '../../src/ui/dialogs.js';

beforeEach(() => {
  document.body.innerHTML = `<div id="app"><button id="opener">ouvrir</button></div><div id="busy"><p id="busyTxt"></p></div>
    <p id="consentInfo"></p><dialog id="consent" class="modal"><button>ok</button></dialog><dialog id="other" class="modal"></dialog>`;
  localStorage.removeItem('cms:consent');
});
afterEach(() => { document.body.innerHTML = ''; });

describe('fenêtres modales', () => {
  test('openDialog ouvre et marque « show » ; closeDialog ferme et rend le focus à l\'élément d\'origine', () => {
    const opener = document.getElementById('opener')!; opener.focus();
    openDialog('other');
    const d = document.getElementById('other') as HTMLDialogElement;
    expect(d.open).toBe(true); expect(d.classList.contains('show')).toBe(true);
    openDialog('other');   // déjà ouverte : sans effet
    closeDialog('other');
    expect(d.open).toBe(false); expect(d.classList.contains('show')).toBe(false);
    expect(document.activeElement).toBe(opener);
  });
  test('Échap : l\'action propre à la fenêtre, sinon la fermeture', () => {
    initDialogs();
    const refused = vi.fn(); dlgCancel.consent = refused;
    openDialog('consent'); document.getElementById('consent')!.dispatchEvent(new Event('cancel', {cancelable: true}));
    expect(refused).toHaveBeenCalled();
    openDialog('other'); document.getElementById('other')!.dispatchEvent(new Event('cancel', {cancelable: true}));
    expect((document.getElementById('other') as HTMLDialogElement).open).toBe(false);
  });
});

describe('écran d\'attente', () => {
  test('rend la page inerte, annonce le texte, puis rend le focus', () => {
    const opener = document.getElementById('opener')!; opener.focus();
    setBusy(true, 'Export…');
    expect(document.getElementById('busyTxt')!.textContent).toBe('Export…');
    expect(document.getElementById('busy')!.classList.contains('show')).toBe(true);
    expect((document.getElementById('app') as HTMLElement).inert).toBe(true);
    expect(document.getElementById('busy')!.getAttribute('aria-busy')).toBe('true');
    setBusy(false);
    expect((document.getElementById('app') as HTMLElement).inert).toBe(false);
    expect(document.activeElement).toBe(opener);
  });
});

describe('accord préalable aux services tiers', () => {
  test('sans accord : la demande s\'ouvre, l\'action attend ; refus : abandonnée', () => {
    expect(consent).toBe(false);
    const next = vi.fn();
    expect(needConsent(next)).toBe(false);
    expect((document.getElementById('consent') as HTMLDialogElement).open).toBe(true);
    refuseConsent();
    expect((document.getElementById('consent') as HTMLDialogElement).open).toBe(false);
    expect(next).not.toHaveBeenCalled();
  });
  test('accord : enregistré, action en attente rendue à l\'appelant, information mise à jour', () => {
    const next = vi.fn(); needConsent(next);
    expect(grantConsent()).toBe(next);
    expect(localStorage.getItem('cms:consent')).toBe('1');
    updateConsentInfo();
    expect(document.getElementById('consentInfo')!.textContent).toContain('Services cartographiques autorisés');
    expect(document.querySelector('#consentInfo button')!.textContent).toBe('Retirer l\'accord');
  });
});
