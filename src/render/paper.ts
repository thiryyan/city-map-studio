/* City Map Studio — Papier : textures générées (aucune image), plis, application à un rendu (extrait de view/preview.ts, #119). */
import {lum} from '../core/color.js';
import {type Ctx2D, type Surface, context2d, createCanvas} from '../core/canvas.js';
import {doc} from '../core/scene.js';
// ---------- Papier : textures générées (aucune image) ----------
// Base de largeur fixe (1240 px) agrandie à la taille voulue : le grain est le même à l'aperçu et à l'export.
// Papier clair : fusion « multiply » (assombrit légèrement) ; papier sombre : « screen » sur la texture inversée.
export const TEX_BASE=1240, texCache=new Map<string, Surface>();
export function rng(seed: number){ return ()=>{ seed|=0; seed=seed+0x6D2B79F5|0; let t=Math.imul(seed^seed>>>15,1|seed); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; }; }
export function textureBase(kind: string, land: boolean, dark: boolean, folds=false){
  const key=[kind,land,dark,folds].join(); if(texCache.has(key)) return texCache.get(key)!;
  const w=land?Math.round(TEX_BASE*1.4145):TEX_BASE, h=land?TEX_BASE:Math.round(TEX_BASE*1.4145);
  const cv=createCanvas(w,h), c=context2d(cv);
  const R=rng(({grain:11,watercolor:23,kraft:37,canvas:53,aged:71} as Record<string, number>)[kind]||1);
  c.fillStyle=kind==='kraft'?'#E3CFAE':kind==='aged'?'#F5EAD2':'#fff'; c.fillRect(0,0,w,h);
  if(kind==='aged'){   // papier jauni : bords roussis, rousseurs (taches brunes éparses), quelques salissures diffuses
    let gr=c.createRadialGradient(w/2,h/2,Math.min(w,h)*0.3,w/2,h/2,Math.hypot(w,h)*0.55);
    gr.addColorStop(0,'rgba(120,80,30,0)'); gr.addColorStop(0.75,'rgba(120,80,30,0.10)'); gr.addColorStop(1,'rgba(110,70,25,0.32)'); c.fillStyle=gr; c.fillRect(0,0,w,h);
    for(let i=0;i<14;i++){ const x=R()*w, y=R()*h, rr=40+R()*160; gr=c.createRadialGradient(x,y,0,x,y,rr);
      gr.addColorStop(0,`rgba(140,100,50,${0.04+R()*0.05})`); gr.addColorStop(1,'rgba(140,100,50,0)'); c.fillStyle=gr; c.fillRect(x-rr,y-rr,2*rr,2*rr); }
    for(let i=0;i<260;i++){ const cl=R()<0.3, x0=R()*w, y0=R()*h, n=cl?3+(R()*6|0):1;
      for(let j=0;j<n;j++){ const x=x0+(cl?(R()-0.5)*60:0), y=y0+(cl?(R()-0.5)*60:0), rr=0.6+R()*R()*5.5;
        c.fillStyle=`rgba(${120+R()*30|0},${78+R()*20|0},${35+R()*15|0},${0.08+R()*0.22})`; c.beginPath(); c.ellipse(x,y,rr,rr*(0.7+R()*0.5),R()*3,0,7); c.fill(); } }
  }
  if(kind==='watercolor'){   // taches douces : bruit de valeur à basse résolution, agrandi avec lissage
    for(const [n,a] of [[9,0.10],[23,0.06],[60,0.035]]){
      const sm=createCanvas(n,Math.round(n*h/w)), sc=context2d(sm), d=sc.createImageData(sm.width,sm.height);
      for(let i=0;i<d.data.length;i+=4){ const v=255-R()*255*a*0.55; d.data[i]=d.data[i+1]=d.data[i+2]=v; d.data[i+3]=255; }
      sc.putImageData(d,0,0); c.globalCompositeOperation='multiply'; c.imageSmoothingEnabled=true; c.imageSmoothingQuality='high'; c.drawImage(sm,0,0,w,h); }
    c.globalCompositeOperation='multiply'; const gr=c.createRadialGradient(w/2,h/2,Math.min(w,h)*0.35,w/2,h/2,Math.max(w,h)*0.75);
    gr.addColorStop(0,'#fff'); gr.addColorStop(1,'#ECE8E2'); c.fillStyle=gr; c.fillRect(0,0,w,h); c.globalCompositeOperation='source-over';
  }
  if(kind==='kraft'){   // fibres
    c.lineCap='round';
    for(let i=0;i<9000;i++){ const x=R()*w, y=R()*h, a=R()*Math.PI, l=3+R()*12; c.strokeStyle=`rgba(${110+R()*40|0},${80+R()*30|0},${40+R()*20|0},${0.10+R()*0.18})`; c.lineWidth=0.5+R()*0.8;
      c.beginPath(); c.moveTo(x,y); c.lineTo(x+Math.cos(a)*l,y+Math.sin(a)*l); c.stroke(); }
  }
  if(kind==='canvas'){   // trame de toile de lin
    for(let y=0;y<h;y+=3){ c.fillStyle=`rgba(0,0,0,${0.025+R()*0.03})`; c.fillRect(0,y,w,1); }
    for(let x=0;x<w;x+=3){ c.fillStyle=`rgba(0,0,0,${0.02+R()*0.03})`; c.fillRect(x,0,1,h); }
  }
  // grain fin, commun à toutes les textures (pas au papier lisse, qui peut ne porter que des plis)
  if(kind!=='none'){ const d=c.getImageData(0,0,w,h), D=d.data, amp=({grain:34,watercolor:14,kraft:22,canvas:12,aged:18} as Record<string, number>)[kind]||20;
    for(let i=0;i<D.length;i+=4){ const n=R()*R()*amp; D[i]-=n; D[i+1]-=n; D[i+2]-=n; }
    c.putImageData(d,0,0); }
  if(folds) drawFolds(c,w,h);
  if(dark){ c.globalCompositeOperation='difference'; c.fillStyle='#fff'; c.fillRect(0,0,w,h); c.globalCompositeOperation='saturation'; c.fillStyle='#808080'; c.fillRect(0,0,w,h); c.globalCompositeOperation='source-over'; }
  texCache.set(key,cv); return cv;
}
/** Plis d'une carte dépliée : trois volets dans la largeur, deux dans la hauteur (selon l'orientation),
 *  chaque pli = une ombre douce d'un côté et un fin trait de cassure ; usure plus marquée aux croisements */
export function drawFolds(c: Ctx2D,w: number,h: number){
  const R=rng(97), port=h>w, xs=port?[w/2]:[w/3,2*w/3], ys=port?[h/3,2*h/3]:[h/2], band=Math.min(w,h)*0.035;
  const fold=(x: number,y: number,vert: boolean)=>{ const gr=vert?c.createLinearGradient(x-band,0,x+band,0):c.createLinearGradient(0,y-band,0,y+band);
    gr.addColorStop(0,'rgba(0,0,0,0)'); gr.addColorStop(0.47,'rgba(60,45,30,0.10)'); gr.addColorStop(0.5,'rgba(60,45,30,0.16)'); gr.addColorStop(0.53,'rgba(60,45,30,0.03)'); gr.addColorStop(1,'rgba(0,0,0,0)');
    c.fillStyle=gr; vert?c.fillRect(x-band,0,2*band,h):c.fillRect(0,y-band,w,2*band);
    c.strokeStyle='rgba(50,35,20,0.22)'; c.lineWidth=1; c.beginPath();
    if(vert){ c.moveTo(x,0); for(let t=0;t<=h;t+=40) c.lineTo(x+(R()-0.5)*1.4,t); } else { c.moveTo(0,y); for(let t=0;t<=w;t+=40) c.lineTo(t,y+(R()-0.5)*1.4); }
    c.stroke(); };
  for(const x of xs) fold(x,0,true); for(const y of ys) fold(0,y,false);
  for(const x of xs) for(const y of ys){ const gr=c.createRadialGradient(x,y,0,x,y,band*2.2); gr.addColorStop(0,'rgba(80,60,35,0.16)'); gr.addColorStop(1,'rgba(80,60,35,0)'); c.fillStyle=gr; c.fillRect(x-band*2.2,y-band*2.2,band*4.4,band*4.4); }
}
export const hasPaper=()=>(doc.style.texture && doc.style.texture!=='none') || !!doc.style.folds;
export function texMode(){ return lum(doc.style.colors.paper)<0.3 ? 'screen' : 'multiply'; }
/** Applique le papier à un rendu complet (export, aperçu au mur) */
export function applyTexture(ctx: Ctx2D,W: number,H: number){
  if(!hasPaper()) return;
  ctx.save(); ctx.globalCompositeOperation=texMode(); ctx.drawImage(textureBase(doc.style.texture||'none',W>H,texMode()==='screen',!!doc.style.folds),0,0,W,H); ctx.restore();
}
