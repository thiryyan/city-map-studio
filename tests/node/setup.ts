// Environnement Node minimal pour les modules de src/ qui lisent le navigateur au chargement (location, localStorage,
// navigator, matchMedia). Aucun DOM : les tests de Node ne touchent que la logique ; le rendu se teste en navigateur.
const store = new Map<string, string>();
const g = globalThis as Record<string, unknown>;
g.window = globalThis;
g.location = {search: '', protocol: 'file:', href: 'file:///index.html', hash: ''};
g.localStorage = {
  getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, String(v)),
  removeItem: (k: string) => void store.delete(k), clear: () => store.clear(),
  key: (i: number) => [...store.keys()][i] ?? null, get length() { return store.size; },
};
g.matchMedia = () => ({matches: false, addEventListener() {}, removeEventListener() {}});
Object.defineProperty(globalThis, 'navigator', {value: {userAgent: 'node', platform: '', maxTouchPoints: 0}, configurable: true});
