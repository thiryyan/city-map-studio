/* City Map Studio — Itinéraire importé (GPX) : lecture, cadrage, liste (#118, issu de features.ts). */
import {toast} from '../core/dom.js';
import {REF_W} from '../content/config.js';
import {clamp, imerc, merc} from '../core/geo/geo.js';
import {goTo} from './places.js';
import {routeModule} from './route.js';
import {doc, ui} from '../core/doc/state.js';
import {Route} from '../core/doc/schema.js';
import {simplify} from '../core/route-draw.js';   // Douglas-Peucker : un seul code (#167)
// ---------- Itinéraire (GPX) ----------
/** GPX → {name, pts (1 500 points au plus), show, wpts?} ; info.raw reçoit les points lus avant simplification (contrôle
 *  de vraisemblance, routeModule). Un tracé (trk) accompagné de points nommés (wpt) garde leurs noms : wpts [{lat, lon, name}] */
function parseGpx(txt: string,info: {raw?: [number, number][]}={}): Route {
  const x=new DOMParser().parseFromString(txt,'application/xml'); if(x.querySelector('parsererror')) throw new Error('fichier GPX illisible');
  const ll=(n: Element): [number, number]=>[+n.getAttribute('lat')!,+n.getAttribute('lon')!], ok=([a,b]: [number, number])=>isFinite(a)&&isFinite(b)&&Math.abs(a)<=90&&Math.abs(b)<=180;
  const wnodes=[...x.getElementsByTagName('wpt')];
  let nodes=[...x.getElementsByTagName('trkpt')]; if(!nodes.length) nodes=[...x.getElementsByTagName('rtept')]; if(!nodes.length) nodes=wnodes;
  let pts=nodes.map(ll).filter(ok);
  if(pts.length<2) throw new Error('aucun tracé trouvé (points trkpt, rtept ou wpt)');
  info.raw=pts;
  let tol=0.00002; while(pts.length>1500){ pts=simplify(pts,tol); tol*=2; }
  pts=pts.map(([a,b]): [number, number]=>[+a.toFixed(6),+b.toFixed(6)]);
  const nm=['trk > name','rte > name','metadata > name','name'].map(q=>x.querySelector<HTMLElement>(q)).find(Boolean);   // tracé d'abord (pas le nom d'une étape)
  const r: Route={name:(nm?.textContent||'').trim().slice(0,120), pts, show:true, mode:'gpx', smooth:false};
  if(nodes!==wnodes){ const w=wnodes.map(n=>{ const p=ll(n); return ok(p) && {lat:+p[0].toFixed(6), lon:+p[1].toFixed(6),
      name:([...n.children].find(c=>c.localName==='name')?.textContent||'').replace(/\s+/g,' ').trim().slice(0,80)}; }).filter((x): x is {lat: number; lon: number; name: string}=>!!x).slice(0,20);
    if(w.length) r.wpts=w; }
  return r;
}
async function importGpx(f: File){ routeModule.importGpxText(await f.text(),false); }
function fitRoute(){
  const pts=[...(doc.places.route?.pts||[])]; if(pts.length<2) return;
  let y0=90,y1=-90,x0=180,x1=-180; for(const [a,b] of pts){ y0=Math.min(y0,a); y1=Math.max(y1,a); x0=Math.min(x0,b); x1=Math.max(x1,b); }
  const r=ui.slotCss, dl=Math.max(x1-x0,1e-6), dm=Math.max(merc(y1)-merc(y0),1e-9);
  const zx=Math.log2(0.82*360*REF_W/(512*dl)), zy=Math.log2(0.82*2*Math.PI*REF_W*(r.h/r.w)/(512*dm));
  const z=Math.min(zx,zy); if(z<10) toast('Itinéraire très étendu : la carte est au zoom minimal, une partie peut sortir du cadre.');
  goTo(imerc((merc(y0)+merc(y1))/2),(x0+x1)/2,clamp(z,10,18));
}

export {fitRoute, importGpx, parseGpx, simplify};
