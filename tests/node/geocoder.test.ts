// Géocodeur (#150, dette de test P2) : débit (1 requête par seconde), 429 / 403, 5xx, délai de 10 s, cache, annulation. `fetch` et horloge simulés.
import {afterEach, beforeEach, describe, expect, test, vi} from 'vitest';

type Geo = typeof import('../../src/services/geocoder.js')['geocoder'];
const ITEM = (name: string, lat = '47.5861', lon = '1.3359') => ({lat, lon, name, display_name: `${name}, France`, osm_type: 'relation', osm_id: 1, address: {city: name, state: 'Centre', country: 'France'}});
const json = (body: unknown, status = 200, headers: Record<string, string> = {}) => new Response(JSON.stringify(body), {status, headers});
const fetchMock = vi.fn();
let geo: Geo;

async function fresh() { vi.resetModules(); geo = (await import('../../src/services/geocoder.js')).geocoder; }
/** Attend le résultat d'une recherche en avançant l'horloge simulée */
const settle = async <T>(p: Promise<T>, ms = 0) => { const r = p.then(v => ({ok: v}), e => ({err: e as CmsError})); await vi.advanceTimersByTimeAsync(ms); return r; };

beforeEach(async () => {
  vi.useFakeTimers(); vi.setSystemTime(new Date('2026-12-01T10:00:00Z'));
  fetchMock.mockReset(); vi.stubGlobal('fetch', fetchMock);
  await fresh();
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

describe('requête', () => {
  test('une requête à Nominatim : format, langue, limite, adresse détaillée ; résultat validé', async () => {
    fetchMock.mockResolvedValueOnce(json([ITEM('Blois')]));
    const r = await settle(geo.search('  Blois   centre '), 0) as {ok: Awaited<ReturnType<Geo['search']>>};
    const url = new URL(fetchMock.mock.calls[0][0]);
    expect(url.origin + url.pathname).toBe('https://nominatim.openstreetmap.org/search');
    expect(Object.fromEntries(url.searchParams)).toEqual({format: 'jsonv2', limit: '5', 'accept-language': 'fr', addressdetails: '1', q: 'Blois centre'});
    expect(r.ok[0]).toMatchObject({lat: 47.5861, lon: 1.3359, name: 'Blois', city: 'Blois', region: 'Centre', country: 'France'});
  });
  test('requête vide : EMPTY, aucune requête réseau', async () => {
    expect(((await settle(geo.search('   '))) as {err: CmsError}).err.code).toBe('EMPTY'); expect(fetchMock).not.toHaveBeenCalled();
  });
  test('réponse invalide : BAD_RESPONSE ; entrées hors bornes écartées', async () => {
    fetchMock.mockResolvedValueOnce(json({pas: 'un tableau'}));
    expect(((await settle(geo.search('a'))) as {err: CmsError}).err.code).toBe('BAD_RESPONSE');
    expect(geo.sanitize([ITEM('ok'), ITEM('pôle', '89', '0'), ITEM('est', '10', '181'), {lat: 'x', lon: '1'}])).toHaveLength(1);
    expect(geo.sanitize([{...ITEM('long'), display_name: 'x'.repeat(500)}])[0].display).toHaveLength(300);   // textes tronqués
    expect(() => geo.sanitize({} as unknown as unknown[])).toThrow(/inattendue/);
  });
  test('JSON illisible : BAD_RESPONSE', async () => {
    fetchMock.mockResolvedValueOnce(new Response('<html>', {status: 200}));
    expect(((await settle(geo.search('a'))) as {err: CmsError}).err.code).toBe('BAD_RESPONSE');
  });
  test('4xx autre que 403 / 429 : HTTP, sans relance', async () => {
    fetchMock.mockResolvedValue(json({}, 404));
    const e = ((await settle(geo.search('a'))) as {err: CmsError}).err; expect(e.code).toBe('HTTP'); expect(e.status).toBe(404); expect(fetchMock).toHaveBeenCalledTimes(1);
  });
  test('erreur réseau : NETWORK', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    expect(((await settle(geo.search('a'))) as {err: CmsError}).err.code).toBe('NETWORK');
  });
});

describe('débit : au plus une requête par seconde', () => {
  test('deux recherches différentes : la seconde attend 1,1 s après la première', async () => {
    fetchMock.mockImplementation(async () => json([ITEM('x')]));
    const a = geo.search('un'); await settle(a);
    const t0 = Date.now(), b = geo.search('deux');
    await vi.advanceTimersByTimeAsync(1000); expect(fetchMock).toHaveBeenCalledTimes(1);           // trop tôt
    await vi.advanceTimersByTimeAsync(200); await b;
    expect(fetchMock).toHaveBeenCalledTimes(2); expect(Date.now() - t0).toBeGreaterThanOrEqual(1100);
  });
  test('une recherche plus récente annule la précédente (ABORTED) ; une seule requête part', async () => {
    fetchMock.mockImplementation(async () => json([ITEM('x')]));
    await settle(geo.search('zéro'));
    const a = settle(geo.search('un')), b = settle(geo.search('deux'));
    await vi.advanceTimersByTimeAsync(2000);
    expect(((await a) as {err: CmsError}).err.code).toBe('ABORTED'); expect('ok' in (await b)).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
  test('la même requête en cours est partagée : une seule requête', async () => {
    fetchMock.mockResolvedValue(json([ITEM('x')]));
    const a = geo.search('Blois'), b = geo.search('Blois'); expect(a).toBe(b); await settle(a); expect(fetchMock).toHaveBeenCalledTimes(1);
  });
  test('anti-rebond de la validation : une validation à moins de 300 ms de la précédente est ignorée', () => {
    const f = vi.fn(), d = geo.debounceSubmit(f); d(1); d(2); vi.advanceTimersByTime(299); d(3); expect(f).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(2); d(4); expect(f.mock.calls).toEqual([[1], [4]]);
  });
});

describe('quota : 429 et 403', () => {
  test.each([429, 403])('HTTP %i : RATE_LIMITED, attente de 60 s sans aucune requête, puis reprise', async status => {
    fetchMock.mockResolvedValueOnce(json({}, status));
    const e = ((await settle(geo.search('a'))) as {err: CmsError}).err;
    expect(e.code).toBe('RATE_LIMITED'); expect(e.status).toBe(status); expect(e.retryInMs).toBe(60000); expect(geo.cooldownMs).toBe(60000);
    await vi.advanceTimersByTimeAsync(30000);
    expect(((await settle(geo.search('b'))) as {err: CmsError}).err.code).toBe('RATE_LIMITED');       // pendant l'attente : refus immédiat
    expect(fetchMock).toHaveBeenCalledTimes(1); expect(geo.cooldownMs).toBe(30000);
    await vi.advanceTimersByTimeAsync(30001); expect(geo.cooldownMs).toBe(0);
    fetchMock.mockResolvedValueOnce(json([ITEM('x')]));
    expect('ok' in (await settle(geo.search('c')))).toBe(true); expect(fetchMock).toHaveBeenCalledTimes(2);
  });
  test('Retry-After en secondes ou en date HTTP est honoré (au moins 1 s) ; illisible : 60 s', async () => {
    fetchMock.mockResolvedValueOnce(json({}, 429, {'Retry-After': '120'}));
    expect(((await settle(geo.search('a'))) as {err: CmsError}).err.retryInMs).toBe(120000);
    await fresh();
    fetchMock.mockResolvedValueOnce(json({}, 429, {'Retry-After': new Date(Date.now() + 90000).toUTCString()}));
    expect(((await settle(geo.search('a'))) as {err: CmsError}).err.retryInMs).toBeGreaterThan(88000);
    await fresh();
    fetchMock.mockResolvedValueOnce(json({}, 429, {'Retry-After': '0'}));
    expect(((await settle(geo.search('a'))) as {err: CmsError}).err.retryInMs).toBe(1000);
    await fresh();
    fetchMock.mockResolvedValueOnce(json({}, 429, {'Retry-After': 'bientôt'}));
    expect(((await settle(geo.search('a'))) as {err: CmsError}).err.retryInMs).toBe(60000);
  });
  test('un résultat en cache reste servi pendant l\'attente', async () => {
    fetchMock.mockResolvedValueOnce(json([ITEM('Blois')])); await settle(geo.search('Blois'));
    fetchMock.mockResolvedValueOnce(json({}, 429)); await settle(geo.search('autre'), 1200);
    expect('ok' in (await settle(geo.search('Blois')))).toBe(true); expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});

describe('5xx : une relance', () => {
  test('500 puis 200 : une relance après 1,5 s, résultat rendu', async () => {
    fetchMock.mockResolvedValueOnce(json({}, 500)).mockResolvedValueOnce(json([ITEM('Blois')]));
    const p = geo.search('Blois'); await vi.advanceTimersByTimeAsync(1000); expect(fetchMock).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(600); expect(await p).toHaveLength(1); expect(fetchMock).toHaveBeenCalledTimes(2);
  });
  test('500 puis 503 : une seule relance, puis HTTP', async () => {
    fetchMock.mockResolvedValueOnce(json({}, 500)).mockResolvedValueOnce(json({}, 503));
    const e = ((await settle(geo.search('Blois'), 2000)) as {err: CmsError}).err;
    expect(e.code).toBe('HTTP'); expect(e.status).toBe(503); expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});

describe('délai de 10 s', () => {
  test('une requête qui ne répond pas : TIMEOUT à 10 s, requête annulée', async () => {
    let signal!: AbortSignal;
    fetchMock.mockImplementation((_u, o) => new Promise((_res, rej) => { signal = o.signal; o.signal.addEventListener('abort', () => rej(new DOMException('abort', 'AbortError'))); }));
    const r = settle(geo.search('lent')); await vi.advanceTimersByTimeAsync(9900); expect(signal.aborted).toBe(false);
    await vi.advanceTimersByTimeAsync(200); expect(((await r) as {err: CmsError}).err.code).toBe('TIMEOUT'); expect(signal.aborted).toBe(true);
  });
  test('annulation par l\'utilisateur : ABORTED, pas TIMEOUT', async () => {
    fetchMock.mockImplementation((_u, o) => new Promise((_res, rej) => o.signal.addEventListener('abort', () => rej(new DOMException('abort', 'AbortError')))));
    const r = settle(geo.search('lent')); await vi.advanceTimersByTimeAsync(10); geo.cancel();
    expect(((await r) as {err: CmsError}).err.code).toBe('ABORTED');
  });
});

describe('cache', () => {
  test('même requête (casse et espaces ignorés) : servie sans réseau', async () => {
    fetchMock.mockResolvedValueOnce(json([ITEM('Blois')])); await settle(geo.search('Blois'));
    expect(await geo.search('  blois ')).toHaveLength(1); expect(fetchMock).toHaveBeenCalledTimes(1);
  });
  test('langue ou limite différentes : autre entrée', async () => {
    fetchMock.mockResolvedValue(json([ITEM('Blois')])); await settle(geo.search('Blois'));
    await settle(geo.search('Blois', {lang: 'en'}), 1200); expect(fetchMock).toHaveBeenCalledTimes(2);
  });
  test('50 entrées au plus : la plus ancienne sort, la plus récemment lue reste', async () => {
    fetchMock.mockImplementation(async () => json([ITEM('x')]));
    for (let i = 0; i < 50; i++) await settle(geo.search('q' + i), 1200);          // q0 … q49 : cache plein
    await geo.search('q0');                                                          // q0 relue : redevient la plus récente
    expect(fetchMock).toHaveBeenCalledTimes(50);
    await settle(geo.search('q50'), 1200);                                           // 51e : sort q1 (la plus ancienne), pas q0
    await geo.search('q0'); expect(fetchMock).toHaveBeenCalledTimes(51);
    await settle(geo.search('q1'), 1200); expect(fetchMock).toHaveBeenCalledTimes(52);
  });
  test('une erreur n\'est pas mise en cache', async () => {
    fetchMock.mockResolvedValueOnce(json({}, 404)).mockResolvedValueOnce(json([ITEM('Blois')]));
    await settle(geo.search('Blois'), 1200); expect('ok' in (await settle(geo.search('Blois'), 1200))).toBe(true); expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
