// Environnement Node minimal pour les modules de src/ qui lisent le navigateur au chargement (location, localStorage,
// navigator, matchMedia). Aucun DOM : les tests de Node ne touchent que la logique ; le rendu se teste en navigateur.
const store = new Map<string, string>();
const g = globalThis as Record<string, unknown>;
g.window = globalThis;
g.location = {search: '', protocol: 'file:', href: 'file:///index.html', hash: ''};
// Comme le vrai Storage : les clés enregistrées sont énumérables (Object.keys), les méthodes ne le sont pas
const methods = {
  getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, String(v)),
  removeItem: (k: string) => void store.delete(k), clear: () => store.clear(), key: (i: number) => [...store.keys()][i] ?? null,
};
g.localStorage = new Proxy({} as Record<string, unknown>, {
  get: (_t, k: string) => k === 'length' ? store.size : k in methods ? methods[k as keyof typeof methods] : store.get(k),
  set: (_t, k: string, v) => { store.set(k, String(v)); return true; },
  ownKeys: () => [...store.keys()], has: (_t, k: string) => store.has(k),
  getOwnPropertyDescriptor: (_t, k: string) => store.has(k) ? {value: store.get(k), enumerable: true, configurable: true, writable: true} : undefined,
});
g.matchMedia = () => ({matches: false, addEventListener() {}, removeEventListener() {}});
Object.defineProperty(globalThis, 'navigator', {value: {userAgent: 'node', platform: '', maxTouchPoints: 0}, configurable: true});
// Mesure de texte au chargement de src/render/poster-text.ts : un canevas factice dont le contexte mesure 0,5 em par lettre
// (les tests de Node ne vérifient aucune largeur de police ; celles-ci sont couvertes par les références, en navigateur).
g.OffscreenCanvas = class { constructor(public width: number, public height: number) {}
  getContext() { return {font: '', measureText: (t: string) => ({width: t.length * 5}), save() {}, restore() {}}; } };
// Écouteurs de la fenêtre posés au chargement de certains modules (cms:maplibre-ready…) : sans effet sous Node
g.addEventListener = () => {}; g.removeEventListener = () => {};
