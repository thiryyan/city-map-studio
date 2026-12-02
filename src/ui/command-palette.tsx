/* City Map Studio — Palette de commandes (Horizon 5, lot 1, #166 ; décisions D2, D8). Morceau import() précaché, chargé à la
 * première ouverture (src/ui/palette-host.tsx).
 * Motif ARIA « combobox » + « listbox » : le focus reste dans le champ, l'option active est désignée par aria-activedescendant ;
 * ↑ ↓ Début Fin pour choisir, Entrée pour agir, Échap pour fermer ; le nombre de résultats et l'effet d'une action sont annoncés.
 * Action directe par le même applyField que le panneau (une étape d'historique, un message bref) : la palette reste ouverte après une
 * bascule ou un choix (toucher de nouveau annule), se ferme après une commande ou pour mener au réglage (curseur, champ).
 * Un réglage sans objet dans le contexte est grisé avec sa raison, jamais caché. Champ vide : les 5 dernières commandes de l'appareil. */
import {signal} from '@preact/signals';
import {render} from 'preact';
import {useEffect} from 'preact/hooks';
import {inapplicable, pathOf, settingById, settings, type Setting} from '../content/settings.js';
import {doc} from '../core/doc/state.js';
import {parts, revision} from '../core/doc/store.js';
import {toast} from '../core/dom.js';
import {emit} from '../core/events.js';
import {getPath} from '../core/path.js';
import {search} from '../core/search.js';
import {setFileType} from '../features/presets.js';
import {applyField} from './field.js';
import {closePalette} from './palette-host.js';
import {showTab} from './panel.js';
import {elementOf, goToSetting} from './settings-nav.js';

const RECENT = 'cms:cmdRecent', RECENT_MAX = 5;
const query = signal(''), active = signal(0), tick = signal(0);   // tick : états relus après une action
let live: HTMLElement, field: HTMLInputElement, shown: Setting[] = [];

const readRecent = (): string[] => { try { return JSON.parse(localStorage.getItem(RECENT) || '[]').filter((id: unknown) => typeof id === 'string' && settingById(id)).slice(0, RECENT_MAX); } catch (_) { return []; } };
function remember(id: string) {
  try { localStorage.setItem(RECENT, JSON.stringify([id, ...readRecent().filter(r => r !== id)].slice(0, RECENT_MAX))); } catch (_) { /* sans localStorage */ }
}
/** Annonce (zone aria-live) ; vidée puis remplie pour que la même phrase soit relue */
function say(t: string) { live.textContent = ''; requestAnimationFrame(() => { live.textContent = t; }); }

const ctx = () => ({kind: doc.kind, layout: doc.style.layout});
/** État affiché : case cochée, option retenue, valeur actuelle */
function stateOf(s: Setting): {on?: boolean; value?: string} {
  const el = elementOf(s) as HTMLInputElement | null;
  if (s.kind === 'toggle') return {on: s.field ? !!getPath(doc, s.field) : !!el?.checked};
  if (s.kind === 'choice') return {on: !!el && (el.classList.contains('on') || el.getAttribute('aria-pressed') === 'true' || el.getAttribute('aria-checked') === 'true')};
  if (s.kind === 'range' || s.kind === 'text') {
    const v = s.field ? getPath(doc, s.field) : el?.value;
    return v === undefined || v === null || v === '' ? {} : {value: String(v).length > 24 ? String(v).slice(0, 23) + '…' : String(v)};
  }
  return {};
}

/** Agit ; rend vrai si la palette doit se fermer */
function run(s: Setting): boolean {
  try { return act(s); } finally { requestAnimationFrame(() => { tick.value++; }); }
}
function act(s: Setting): boolean {
  const why = inapplicable(s, ctx()); if (why) { say(`${s.label} : ${why}.`); return false; }
  remember(s.id);
  const el = elementOf(s);
  if (s.kind === 'toggle') {
    const on = !stateOf(s).on;
    if (s.field) { applyField(s.field, on); emit('state:synced'); }
    else if (el) el.click();
    else { closePalette(); goToSetting(s); return true; }
    const msg = `${s.label} : ${on ? 'activé' : 'désactivé'}`; toast(msg); say(msg); return false;
  }
  if (s.kind === 'choice') {
    if (!el) { goToSetting(s); return true; }
    el.click(); const msg = `${s.label} : choisi`; toast(msg); say(msg); return false;
  }
  if (s.kind === 'action') {
    closePalette();
    if (s.cmd === 'export:pdf' || s.cmd === 'export:png') { setFileType(s.cmd.slice(7)); showTab('object'); document.getElementById('btn-export')?.click(); }
    else (el ?? (s.sel ? document.querySelector<HTMLElement>(s.sel) : null))?.click();
    return true;
  }
  closePalette(); goToSetting(s); return true;   // curseur, champ, accès : le réglage se fait dans le panneau
}

function Option({s, i, recent}: {s: Setting; i: number; recent: boolean}) {
  revision.value; parts.style.value; tick.value;   // lus ici : @preact/signals ne rend de nouveau un composant aux props inchangées que pour les signaux qu'il lit
  const why = inapplicable(s, ctx()), st = stateOf(s), on = i === active.value;
  return <li role="option" id={`cmdk-o${i}`} aria-selected={on} aria-disabled={why ? true : undefined} class={'cmdk-o' + (on ? ' on' : '') + (recent ? ' recent' : '')}
    onPointerMove={() => { if (active.value !== i) active.value = i; }} onClick={() => { active.value = i; if (run(s)) return; field.focus(); }}>
    <span class="cmdk-l">{s.label}<small>{why || pathOf(s)}</small></span>
    {st.on !== undefined && <span class={'cmdk-s' + (st.on ? ' on' : '')} aria-hidden="true">{st.on ? '✓' : ''}</span>}
    {st.value !== undefined && <span class="cmdk-v">{st.value}</span>}
    {/* état lu par les lecteurs d'écran (l'icône est cachée) */}
    {st.on !== undefined && <span class="sr-only">{st.on ? (s.kind === 'choice' ? ', choisi' : ', activé') : (s.kind === 'choice' ? '' : ', désactivé')}</span>}
  </li>;
}

function Results() {
  const q = query.value, recent = !q.trim(), list = recent ? readRecent().map(id => settingById(id)!) : search(settings(), q, 50);
  const n = list.length, a = Math.min(active.value, Math.max(0, n - 1));
  shown = list;
  useEffect(() => {
    field.setAttribute('aria-expanded', String(n > 0));
    if (n) field.setAttribute('aria-activedescendant', `cmdk-o${a}`); else field.removeAttribute('aria-activedescendant');
    document.getElementById(`cmdk-o${a}`)?.scrollIntoView({block: 'nearest'});
  });
  useEffect(() => { if (!recent) say(n ? `${n} réglage${n > 1 ? 's' : ''} trouvé${n > 1 ? 's' : ''}` : 'Aucun réglage trouvé'); }, [q]);
  return <>
    {recent && n > 0 && <p class="cmdk-h" id="cmdk-recent-h">Récents</p>}
    <ul id="cmdk-list" role="listbox" aria-label={recent ? 'Commandes récentes' : 'Réglages trouvés'} class={recent ? 'chips-list' : ''}>
      {list.map((s, i) => <Option key={s.id} s={s} i={i} recent={recent} />)}
    </ul>
    {!recent && !n && <p class="cmdk-empty">Aucun réglage pour « {q.trim()} ».</p>}
    {recent && !n && <p class="cmdk-empty">Tapez un mot : « dorure », « thème », « exporter »…</p>}
  </>;
}

let attached = false;
/** Branche le composant sur la fenêtre et le champ de la coquille ; ce qui a été tapé pendant le chargement est repris */
export function attach(d: HTMLDialogElement, q: HTMLInputElement): void {
  field = q; live = document.getElementById('cmdk-live')!;
  query.value = q.value; active.value = 0;
  if (attached) return; attached = true;
  render(<Results />, document.getElementById('cmdk-root')!);
  q.setAttribute('aria-controls', 'cmdk-list');
  q.addEventListener('input', () => { query.value = q.value; active.value = 0; });
  q.addEventListener('keydown', e => {
    const n = document.querySelectorAll('#cmdk-list [role=option]').length;
    const k = e.key, go = (i: number) => { e.preventDefault(); active.value = Math.max(0, Math.min(n - 1, i)); };
    if (k === 'ArrowDown') go(active.value + 1 >= n ? 0 : active.value + 1);
    else if (k === 'ArrowUp') go(active.value - 1 < 0 ? n - 1 : active.value - 1);
    else if ((k === 'Home' || k === 'End') && n && !e.shiftKey) go(k === 'Home' ? 0 : n - 1);
    else if (k === 'Enter' && shown[active.value]) { e.preventDefault(); run(shown[active.value]); }
  });
  d.addEventListener('close', () => { query.value = ''; active.value = 0; q.removeAttribute('aria-activedescendant'); q.setAttribute('aria-expanded', 'false'); });
}
