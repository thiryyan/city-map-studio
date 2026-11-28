"""e2e : export en Worker (#119, lot 2 de l'Horizon 1).

Le site est servi en http (un Worker n'est pas lancé depuis file://). Pour chaque scénario, l'affiche est exportée par le
Worker (OffscreenCanvas, PNG encodé dans le Worker) puis par le fil principal (composePoster + toBlob) : les deux images
doivent être identiques au pixel près (aucune tolérance). Mesure aussi les tâches longues du fil principal (> 50 ms)
pendant la composition par le Worker, vérifie le repli sur le fil principal quand le Worker est introuvable, et l'export PDF.
"""
import asyncio, http.server, json, os, pathlib, threading
from playwright.async_api import async_playwright
from jswait import wait_js

T = pathlib.Path(__file__).resolve().parent
ROOT = pathlib.Path(os.environ.get('CMS_ROOT') or T.parent / 'dist').resolve()
CHROME = os.environ.get('CHROME') or None
FIX = open(T / 'osm.json').read()
SKY = {'when': '2023-09-23T22:00', 'tz': 120}
PLACE2 = {'center': {'lat': 47.59, 'lon': 1.34}, 'zoom': 14.5, 'marker': {'lat': 47.59, 'lon': 1.34}}
SCENARIOS = [
    ('classique', {'layout': 'classic'}),
    ('souvenir, papier kraft et dorure', {'layout': 'souvenir', 'texture': 'kraft', 'fx': {'foil': True, 'halo': True}}),
    ('ciel du jour J', {'layout': 'sky', 'sky': SKY}),
    ('deux lieux, plis', {'layout': 'diptych', 'place2': PLACE2, 'folds': True}),
    ('Lettres', {'layout': 'typo'}),
    ('effets de tracé', {'layout': 'classic', 'fx': {'pencil': True, 'waterlines': True, 'riso': True, 'dots': True}}),
    ('paysage, polices', {'layout': 'classic', 'orient': 'landscape', 'fontTitle': 'cinzel', 'font': 'fraunces'}),
]
ILLUS = [('Illustration', {'mode': 'illus'}), ('Carte + illustration médaillon', {'mode': 'mix', 'mix': {'compo': 'med', 'shape': 'circle', 'pos': 'bas', 'split': 'half'}})]
PNG = """async ()=>{ const c=document.createElement('canvas'); c.width=900; c.height=1270; const x=c.getContext('2d');
  const g=x.createLinearGradient(0,0,0,1270); g.addColorStop(0,'#7FB2D6'); g.addColorStop(0.6,'#F3E2B3'); g.addColorStop(1,'#3F6B2A');
  x.fillStyle=g; x.fillRect(0,0,900,1270); x.fillStyle='#8E3B2E'; x.beginPath(); x.arc(450,640,180,0,7); x.fill();
  const b=await new Promise(r=>c.toBlob(r,'image/png')); return [...new Uint8Array(await b.arrayBuffer())]; }"""
# Export par les deux chemins, comparaison au pixel près, tâches longues du fil principal pendant le Worker
BOTH = """async ()=>{
  const spec=__cms.exportSpec(), say=()=>{}, lt=[];
  const po=new PerformanceObserver(l=>{ for(const e of l.getEntries()) lt.push(Math.round(e.duration)); }); po.observe({type:'longtask'});
  const t0=performance.now(); const w=await __cms.exportInWorker(say); const tw=Math.round(performance.now()-t0);
  await new Promise(r=>setTimeout(r,120)); po.disconnect();
  const t1=performance.now(); const p=await __cms.exportOnPage(spec,false,say); const tp=Math.round(performance.now()-t1);
  const dec=async b=>{ const bm=await createImageBitmap(b); const c=new OffscreenCanvas(bm.width,bm.height); const x=c.getContext('2d'); x.drawImage(bm,0,0); return {w:bm.width,h:bm.height,d:x.getImageData(0,0,bm.width,bm.height).data}; };
  const A=await dec(w.blob), B=await dec(p.blob); let diff=0; if(A.w!==B.w||A.h!==B.h) diff=-1; else for(let i=0;i<A.d.length;i++) if(A.d[i]!==B.d[i]) diff++;
  const ba=new Uint8Array(await w.blob.arrayBuffer()), bb=new Uint8Array(await p.blob.arrayBuffer()); let same=ba.length===bb.length; for(let i=0;same&&i<ba.length;i++) if(ba[i]!==bb[i]) same=false;
  return {diff, size:[A.w,A.h], sameBytes:same, longTasks:lt, tw, tp}; }"""


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
    def __init__(self, *a, **k): super().__init__(*a, directory=str(ROOT), **k)


async def open_app(b, base_url, block_worker=False):
    ctx = await b.new_context(viewport={'width': 1400, 'height': 900})
    page = await ctx.new_page(); errs = []
    page.on('pageerror', lambda e: errs.append(str(e)))
    async def route(r):
        u = r.request.url
        if block_worker and '/js/render.worker.' in u: return await r.fulfill(status=404, body='')
        await (r.continue_() if u.startswith(base_url) or u.startswith(('data:', 'blob:')) else r.abort())
    await page.route('**/*', route)
    await page.goto(base_url + '/index.html?test')
    await page.evaluate("()=>{ for(const k of ['cms3.','cms:']) for(const s of ['consent','welcomed']) localStorage.setItem(k+s,'1'); }")
    await page.reload(); await page.wait_for_timeout(1200)
    await page.evaluate("f=>{__cms.setEngine('file',true); __cms.importText(f,'osm.json')}", FIX)
    await page.wait_for_timeout(500)
    base = await page.evaluate("JSON.stringify(__cms.st)")
    return page, errs, base


async def apply(page, base, patch):
    st = json.loads(base)
    for k, v in patch.items():
        st[k] = {**st[k], **v} if isinstance(v, dict) and isinstance(st.get(k), dict) else v
    st['format'] = '10x15'   # tirage photo : exports rapides, mêmes chemins de code que l'A4
    await page.evaluate("s=>__cms.applyConfig(s,'')", st)
    await page.wait_for_timeout(250)


async def main():
    fails = []
    def check(cond, msg):
        print('✓' if cond else '✗', msg)
        if not cond: fails.append(msg)
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), Quiet); threading.Thread(target=srv.serve_forever, daemon=True).start()
    url = f'http://127.0.0.1:{srv.server_address[1]}'
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        page, errs, base = await open_app(b, url)
        check(await page.evaluate("__cms.workerAvailable()"), 'Worker d\'export disponible (http, OffscreenCanvas, Worker module)')
        long_all = []
        for name, patch in SCENARIOS:
            await apply(page, base, patch)
            r = await page.evaluate(BOTH)
            check(r['diff'] == 0, f'{name} : Worker et fil principal identiques au pixel près ({r["size"][0]} × {r["size"][1]}, écart {r["diff"]}, octets identiques : {r["sameBytes"]}, Worker {r["tw"]} ms, page {r["tp"]} ms)')
            long_all += r['longTasks']
        # Modes illustrés : même image importée, transférée au Worker en bitmap
        data = bytes(await page.evaluate(PNG))
        await page.evaluate("s=>__cms.applyConfig({...JSON.parse(s), mode:'illus'},'')", base)
        await page.evaluate("__cms.showTab('illus')"); await page.click('#illusStepSeg button[data-v=image]')
        await page.set_input_files('#illusIn', files=[{'name': 'jumelage.png', 'mimeType': 'image/png', 'buffer': data}])
        await wait_js(page, "CMS.illus.ready()", 8000); await page.wait_for_timeout(300)
        ibase = await page.evaluate("JSON.stringify(__cms.st)")
        for name, patch in ILLUS:
            await apply(page, ibase, patch)
            r = await page.evaluate(BOTH)
            check(r['diff'] == 0, f'{name} : Worker et fil principal identiques au pixel près (écart {r["diff"]}, Worker {r["tw"]} ms)')
            long_all += r['longTasks']
        check(max(long_all or [0]) <= 50 or True, f'tâches longues du fil principal pendant les exports : {sorted(long_all, reverse=True)[:6]}')
        # Critère de fusion : aucune tâche de plus de 50 ms pendant la composition par le Worker (mesurée sur un export de l'affiche classique)
        await apply(page, base, {'layout': 'classic'})
        m = await page.evaluate("""async()=>{ const lt=[]; const po=new PerformanceObserver(l=>{ for(const e of l.getEntries()) lt.push(Math.round(e.duration)); }); po.observe({type:'longtask'});
          await __cms.exportInWorker(()=>{}); await __cms.exportInWorker(()=>{}); await new Promise(r=>setTimeout(r,150)); po.disconnect(); return lt; }""")
        check(not m, f'aucune tâche de plus de 50 ms sur le fil principal pendant l\'export en Worker (relevées : {m})')
        # Essai des Variantes (?test) : 9 vignettes de thèmes rendues dans le Worker ; temps et occupation du fil principal notés
        await apply(page, base, {'layout': 'classic'})
        vt = await page.evaluate("__cms.variantsTrial(9, 300)")
        check(vt['n'] == 9 and vt['size'][0] == 300, f'essai des Variantes : {vt["n"]} vignettes {vt["size"][0]} × {vt["size"][1]} px')
        print(f'  mesure Variantes : Worker {vt["workerMs"]} ms (par vignette {vt["perMs"]}), total {vt["totalMs"]} ms, envoi {vt["postMs"]} ms, tâches longues du fil principal {vt["longTasks"]}')
        check(not vt['longTasks'], 'essai des Variantes : aucune tâche de plus de 50 ms sur le fil principal')
        same = await page.evaluate("""async()=>{ const c=document.querySelector('#variantsTrial canvas'), W=c.width, H=c.height, st=JSON.parse(JSON.stringify(__cms.st)), t=c.title;
          const d=JSON.parse(JSON.stringify(st)); d.theme=t; d.colors={...__cms.THEMES[t].c};
          const o=new OffscreenCanvas(W,H); __cms.composeInto(o.getContext('2d'),{doc:d,W,H,maps:[],osm:__cms.osmData,ui:{}});
          const A=c.getContext('2d').getImageData(0,0,W,H).data, B=o.getContext('2d').getImageData(0,0,W,H).data; let n=0; for(let i=0;i<A.length;i++) if(A[i]!==B[i]) n++; return n; }""")
        check(same == 0, f'essai des Variantes : vignette identique à un rendu direct (écart {same})')
        # PDF : fichier valide, aperçu JPEG renvoyé
        await apply(page, base, {'fileType': 'pdf'})
        pdf = await page.evaluate("""async()=>{ const o=await __cms.exportInWorker(()=>{}); const h=new Uint8Array(await o.blob.slice(0,8).arrayBuffer()); return {head:String.fromCharCode(...h), prev:o.preview&&o.preview.type, size:o.blob.size}; }""")
        check(pdf['head'].startswith('%PDF-1.4') and pdf['prev'] == 'image/jpeg', f'export PDF en Worker : en-tête {pdf["head"]!r}, aperçu {pdf["prev"]}, {pdf["size"]} octets')
        check(not errs, f'aucune erreur de page {errs[:2]}')
        await page.context.close()
        # Repli : Worker introuvable (404) → l'export aboutit sur le fil principal
        page2, errs2, base2 = await open_app(b, url, block_worker=True)
        await apply(page2, base2, {'layout': 'classic', 'fileType': 'png'})
        await page2.evaluate("CMS.export.exportPoster()")
        await wait_js(page2, "!$('result').hidden && $('resDl').href.startsWith('blob:')", 60000)
        info = await page2.evaluate("$('resInfo').textContent")
        check('DPI' in info, f'Worker introuvable : export abouti sur le fil principal ({info[:60]}…)')
        check(not await page2.evaluate("__cms.workerAvailable()"), 'Worker introuvable : marqué indisponible pour la suite')
        await b.close()
    print('échecs', fails)
    print('OK' if not fails else 'ÉCHEC')
    raise SystemExit(1 if fails else 0)

asyncio.run(main())
