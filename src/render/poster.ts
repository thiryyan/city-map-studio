/* City Map Studio — Rendu de l'affiche (drawPoster) : ornements, gabarit Lettres, composition — commun à l'aperçu et à l'export.
 * Module ES (#102), importé par src/app/main.ts ; réuni en un seul script par le build (scripts/build.mjs).
 * Découpage (#119) : textes → poster-text.ts, repères → poster-marker.ts, ciel → poster-sky.ts, peinture → poster-paint.ts, types → poster-types.ts. */
import {context2d, createCanvas} from '../core/canvas.js';
import {glyphs} from './poster-text.js';
import {cardFrameOn, drawCardFade, drawCardFrame} from './card-frame.js';
import {clipMap, placeCoordText, strokeShape, textLine, type Geom, type Rect} from '../core/geo/geo.js';
import {doc, ui} from '../core/scene.js';
import {geom} from './layout.js';
import {layoutOf} from '../content/layouts/index.js';
import {Ctx, GlyphFn, MapFn, MapView} from './poster-types.js';
import {hexA, paint, setFoilCtx} from './poster-paint.js';
import {maskKind} from './mask.js';
import {CART_ROWS, POLA_ROWS, drawCartouche, drawRun, drawText, drawTravelText, fontKey, fontOf, fontStr, noteFit, souvenirFoot, tScale, textW} from './poster-text.js';
import {drawSky} from './poster-sky.js';
import {drawPostcard} from './poster-postcard.js';
import {drawFrieze} from './poster-frieze.js';
import {draw as drawIllus, drawMapTexts, drawMix} from './illustration-draw.js';
import {mapMoved, textStyle} from './illustration-text.js';
import {drawMarkers} from './poster-marker.js';
import {attributionText, drawHalo, drawOrnaments} from './poster-ornaments.js';
import {drawHalftone} from './halftone.js';
import {drawNotes, drawZones} from './personal-layers.js';
import {drawLoupe, loupeOn, loupePlace} from './loupe.js';
import {drawMapLabels} from './map-labels.js';
import {drawOverflow, overflowOn} from './overflow.js';
import {mapColors} from './night-city.js';
import {type TextFx} from '../core/ui-state.js';
import {qrPainter} from './qr-hook.js';
import {wavePainter} from './wave-hook.js';
// ---------- Trait « letters » (gabarit Lettres) : le nom de la ville découpé dans la carte ----------
// La carte n'apparaît pleinement qu'à travers les lettres du titre ; ailleurs, un voile de papier la laisse deviner.
const TYPO_VEIL=0.9;
/** Lignes et taille des lettres : une ligne, ou un mot par ligne si les lettres y gagnent en taille */
export function typoFit(ctx: Ctx, title: string, r: Rect){
  const F=fontOf('title'), sp=0.03, words=title.split(/\s+/).filter(Boolean);
  const opts=[[title]]; if(words.length>1) opts.push(words);
  let best: {lines: string[]; size: number} | null=null;
  for(const lines of opts){
    ctx.font=fontStr(100,{role:'title',key:'title'});
    const wMax=Math.max(...lines.map(l=>textW(ctx,l,sp,100)));
    const size=Math.min(r.w*0.92/wMax*100, r.h*0.86/(lines.length*0.86)/(F.scale||1));
    if(!best || size>best.size) best={lines,size};
  }
  return {...best!,sp};
}
function drawLetters(ctx: Ctx, g: Geom){
  const r=g.map, U=g.U, c=doc.style.colors, t=(textLine('title')||'').toUpperCase();
  const w=Math.max(1,Math.ceil(r.w)), h=Math.max(1,Math.ceil(r.h));
  const cv=createCanvas(w,h), m=context2d(cv);
  m.fillStyle=hexA(c.paper)(TYPO_VEIL); m.fillRect(0,0,w,h);
  if(t){
    const f=typoFit(m,t,r), F=fontOf('title'), lh=f.size*(F.scale||1)*0.86, n=f.lines.length;
    const font=fontStr(f.size,{role:'title',key:'title'});
    m.font=font; m.textBaseline='alphabetic'; m.textAlign='left';
    const cap=lh*0.82, y0=h/2-(n*lh)/2+cap;   // lignes centrées sur la hauteur des capitales
    const lines=f.lines.map((l,i)=>{ const lw=textW(m,l,f.sp,f.size); return {l,x:(w-lw)/2,y:y0+i*lh}; });
    m.globalCompositeOperation='destination-out';
    const each=(fn: GlyphFn)=>{ for(const L of lines) glyphs.each(m,L.l,L.x,f.sp*f.size,(g: string,x: number)=>fn(g,x,L.y)); };
    each((ch: string,x: number,y: number)=>m.fillText(ch,x,y));
    ctx.drawImage(cv,r.x,r.y,w,h);
    ctx.save(); ctx.font=font; ctx.textBaseline='alphabetic'; ctx.textAlign='left'; ctx.strokeStyle=paint(c.frame); ctx.lineWidth=0.0014*U; ctx.lineJoin='round';
    for(const L of lines) glyphs.each(m,L.l,L.x,f.sp*f.size,(g: string,x: number)=>ctx.strokeText(g,r.x+x,r.y+L.y));
    ctx.restore();
  } else ctx.drawImage(cv,r.x,r.y,w,h);
  cv.width=cv.height=0;
}
// ---------- Rendu de l'affiche (aperçu ET export) ----------
/** pass: 'under' (papier, ciel) | 'over' (tout ce qui est au-dessus de la carte) | 'all'.
 *  mapFn(ctx, rect, view, index) dessine la carte d'une vue (export : une ou deux vues). */
export function drawPoster(ctx: Ctx, W: number, H: number, pass: string, mapFn?: MapFn){
  setFoilCtx(doc.style.effects?.foil || maskKind==='foil' ? {W,H,cache:new Map()} : null);   // dorure : dégradés propres à ce rendu
  try{ const g=drawPosterAt(ctx,W,H,pass,mapFn); if(pass!=='under') wavePainter.paint?.(ctx,g,W,H);   // onde sonore (#167) : passe « over », avant le code QR
    if(pass==='over') qrPainter.paint?.(ctx,g,W,H); return g; } finally{ setFoilCtx(null); ui.textFx=null; ui.textHide=null; }
}
function drawPosterAt(ctx: Ctx, W: number, H: number, pass: string, mapFn?: MapFn){
  const c=doc.style.colors, g=geom(doc,W,H), m=g.m, U=g.U, r=g.map;
  if(g.mix){ drawMix(ctx,W,H,pass,g,mapFn); return g; }   // carte + illustration (src/ui/illustration.ts)
  if(g.illus){ drawIllus(ctx,W,H,pass,g); return g; }   // modes illustrés : image importée et textes (src/ui/illustration.ts)
  if(pass!=='over'){ ctx.fillStyle=c.paper; ctx.fillRect(0,0,W,H); if(g.sky) drawSky(ctx,g.sky,U); }
  if(pass==='all' && mapFn) g.places.forEach((p,i)=>{ ctx.save(); clipMap(ctx,p.rect); ctx.fillStyle=mapColors().land; ctx.fillRect(p.rect.x,p.rect.y,p.rect.w,p.rect.h); mapFn(ctx,p.rect,p.view,i); ctx.restore(); });
  if(pass==='under') return g;
  if(overflowOn()) g.places.forEach((p,i)=>{ if(!p.view.pitch) drawOverflow(ctx,p.rect,ui.overflow?.[i]); });   // débord de l'eau (#187, lot 12) : sous les filets et les textes ; pas en perspective

  const L=layoutOf(g.lay), T=L.traits, hand=(g.land ? L.landscape : L.portrait).paint;   // traits et dessin du gabarit (src/content/layouts/)
  // Fondu
  if(T.fade){
    const pc=hexA(c.paper);
    if(!g.land){
      let gr=ctx.createLinearGradient(0,r.h*0.62,0,r.h); gr.addColorStop(0,pc(0)); gr.addColorStop(1,pc(1));
      ctx.fillStyle=gr; ctx.fillRect(0,r.h*0.62,W,r.h*0.38+1);
      const sw=m*1.6;
      gr=ctx.createLinearGradient(0,0,sw,0); gr.addColorStop(0,pc(1)); gr.addColorStop(1,pc(0)); ctx.fillStyle=gr; ctx.fillRect(0,0,sw,r.h);
      gr=ctx.createLinearGradient(W,0,W-sw,0); gr.addColorStop(0,pc(1)); gr.addColorStop(1,pc(0)); ctx.fillStyle=gr; ctx.fillRect(W-sw,0,sw,r.h);
      gr=ctx.createLinearGradient(0,0,0,sw); gr.addColorStop(0,pc(1)); gr.addColorStop(1,pc(0)); ctx.fillStyle=gr; ctx.fillRect(0,0,W,sw);
    } else {
      let gr=ctx.createLinearGradient(r.w*0.62,0,r.w,0); gr.addColorStop(0,pc(0)); gr.addColorStop(1,pc(1));
      ctx.fillStyle=gr; ctx.fillRect(r.w*0.62,0,r.w*0.38+1,H);
      const sw=m*1.6;
      for(const [x0,y0,x1,y1,rx,ry,rw,rh] of [[0,0,sw,0,0,0,sw,H],[0,0,0,sw,0,0,r.w,sw],[0,H,0,H-sw,0,H-sw,r.w,sw]]){
        gr=ctx.createLinearGradient(x0,y0,x1,y1); gr.addColorStop(0,pc(1)); gr.addColorStop(1,pc(0)); ctx.fillStyle=gr; ctx.fillRect(rx,ry,rw,rh); }
    }
  }
  g.places.forEach(p=>drawCardFade(ctx,p.rect));   // fondu des bords de la carte vers le papier (#197)
  // Autour du repère et ornements, sous les repères
  if(doc.style.effects?.halo) for(const p of g.places){ ctx.save(); clipMap(ctx,p.rect); drawHalo(ctx,p.rect,p.view); ctx.restore(); }
  if(doc.style.effects?.halftone) for(const p of g.places){ ctx.save(); clipMap(ctx,p.rect); drawHalftone(ctx,p.rect,p.view); ctx.restore(); }   // trame en demi-teinte (#187, lot 6)
  for(const p of g.places){ ctx.save(); clipMap(ctx,p.rect); drawZones(ctx,p.rect,p.view,U); ctx.restore(); }   // zones teintées (#187, lot 21)
  g.places.forEach((p,i)=>{ ctx.save(); clipMap(ctx,p.rect); drawMapLabels(ctx,p.rect,p.view,ui.mapLabels?.[i]); ctx.restore(); });   // noms sur la carte (#187, lot 11)
  if(T.letters) drawLetters(ctx,g);
  g.places.forEach((p,i: number)=>{ ctx.save(); clipMap(ctx,p.rect); drawOrnaments(ctx,p.rect,p.view,U,i===0); ctx.restore(); });
  for(const p of g.places){ ctx.save(); clipMap(ctx,p.rect); drawNotes(ctx,p.rect,p.view,U); ctx.restore(); }   // annotations (#187, lot 21)
  // Repères (et itinéraires) de chaque vue
  for(const p of g.places){ ctx.save(); if(!doc.style.overflow?.marker) clipMap(ctx,p.rect); drawMarkers(ctx,p.rect,p.view,U,W,!!p.main); ctx.restore(); }   // repère qui déborde (#187, lot 12) : sans découpe
  if(loupeOn()){ const p=loupePlace(g); ctx.save(); clipMap(ctx,p.rect); drawLoupe(ctx,p.rect,p.view,U,ui.loupe); ctx.restore(); }   // loupe (#187, lot 18)

  if(cardFrameOn()) g.places.forEach(p=>drawCardFrame(ctx,p.rect,U,W,H));   // cadre de la carte (#197) : remplace les filets du gabarit
  // Filets & textes : style des textes (#74) ; blocs sortis du gabarit (#75) retirés de celui-ci, dessinés à la fin
  const mv=mapMoved();
  ui.textFx={...textStyle()} as TextFx;
  ui.textHide=new Set([...(mv.title?['title','subtitle']:[]),...(mv.foot?['dedication','names','date','coords']:[])]);
  if(hand==='souvenir'){
    const yH=m+0.061*U, inner=W-2*m;
    const title=textLine('title'), date=textLine('date'), coords=textLine('coords'), hs=0.031*U;
    // En-tête : « Titre - Date », chaque partie à sa taille et dans sa police, sur une même ligne de base
    const same=tScale('title')===tScale('date') && fontKey('title')===fontKey('','date') && !ui.textFx?.vint;   // Vintage : titre dans sa police
    const left = title&&date&&same ? [{t:title+' - '+date,size:hs*tScale('title'),keys:['title','date']}]
               : title&&date ? [{t:title,size:hs*tScale('title'),key:'title',role:'title'},{t:' - ',size:hs*Math.min(tScale('title'),tScale('date'))},{t:date,size:hs*tScale('date'),key:'date'}]
               : [{t:title||date,size:hs*tScale(title?'title':'date'),key:title?'title':'date',role:title?'title':''}];
    drawRun(ctx,left,m,yH,{align:'left',color:c.text,maxW:inner*(coords?0.58:1)});
    drawText(ctx,coords,W-m,yH,{size:0.026*U*tScale('coords'),key:'coords',align:'right',color:c.text,maxW:inner*(title||date?0.4:1)});
    // Pied : dédicace (sur une ou deux lignes, cf. souvenirFoot) | noms, alignés sur la ligne de base du bas
    const yF=H-m-0.0195*U, P=souvenirFoot(W,U,m), {ded,names}=P, n=P.L.lines.length;
    const dedAt=(sz: number,maxW?: number)=>P.L.lines.forEach((l: string,i: number)=>drawText(ctx,l,m,yF-(n-1-i)*P.lh*U,{size:sz,key:'dedication',align:'left',color:c.text,maxW}));
    if(names && ded){
      // Dédicace | Noms : s'ils dépassent la largeur, les deux sont réduits du même facteur (les tailles choisies gardent leur rapport)
      const f=P.f; noteFit('dedication',f); noteFit('names',f);
      dedAt(P.ds*U*f);
      const bx=m+P.L.w*U*f+0.032*U;
      ctx.strokeStyle=paint(c.frame); ctx.lineWidth=0.0018*U; ctx.beginPath(); ctx.moveTo(bx,yF-0.04*U-(n-1)*P.lh*U); ctx.lineTo(bx,yF+0.004*U); ctx.stroke();
      drawText(ctx,names,bx+0.03*U,yF-0.008*U,{size:P.ns*U*f,italic:true,align:'left',color:c.text,key:'names'});
    } else if(ded){
      dedAt(P.ds*U,P.inner*U);
    } else if(names){
      drawText(ctx,names,m,yF-0.008*U,{size:P.ns*U,key:'names',italic:true,align:'left',color:c.text,maxW:P.inner*U});
    }
  } else if(hand==='duo'){
    drawText(ctx,textLine('title'),W/2,g.title!.y,{size:0.06*U*tScale('title'),spacing:0.15,upper:true,role:'title',key:'title',align:'center',color:c.text,maxW:W-2*m});
    const views: MapView[]=[], A=doc.places.active||0; views[A]=doc.places; views[1-A]=doc.places.place2||doc.places;
    g.rects!.forEach((rc,i: number)=>{ if(!cardFrameOn()){ ctx.strokeStyle=paint(c.frame); ctx.lineWidth=0.0018*U; ctx.strokeRect(rc.x,rc.y,rc.w,rc.h); }
      const lab=textLine('label'+(i+1)), co=placeCoordText(views[i].marker);
      drawText(ctx,lab,rc.x,g.labels![i],{size:0.03*U*tScale('dedication'),italic:true,key:'label'+(i+1),align:'left',color:c.text,maxW:rc.w*(co?0.6:1)});
      if(doc.style.typography.show.coords!==false) drawText(ctx,co,rc.x+rc.w,g.labels![i],{size:0.015*U*tScale('coords'),spacing:0.08,align:'right',color:c.text,maxW:rc.w*(lab?0.38:1)}); });
    drawCartouche(ctx,U,{...g.text!,rows:CART_ROWS,only:T.only});
  } else if(g.box){
    drawTravelText(ctx,U,g.box);
  } else {
    if(cardFrameOn()){ /* cadre choisi (#197) : dessiné plus haut */ }
    else if(T.frame==='double'){
      ctx.strokeStyle=paint(c.frame);
      ctx.lineWidth=0.0025*U; const o1=0.014*U; ctx.strokeRect(r.x-o1,r.y-o1,r.w+2*o1,r.h+2*o1);
      ctx.lineWidth=0.0009*U; const o2=0.006*U; ctx.strokeRect(r.x-o2,r.y-o2,r.w+2*o2,r.h+2*o2);
    } else if(T.ring && doc.style.ring){
      ctx.strokeStyle=paint(c.frame); ctx.lineWidth=0.0022*U; strokeShape(ctx,r,0.014*U);
      ctx.lineWidth=0.0008*U; strokeShape(ctx,r,0.006*U);
    } else if(T.frame==='faint'){
      ctx.strokeStyle=hexA(c.text)(0.18); ctx.lineWidth=0.0012*U; ctx.strokeRect(r.x,r.y,r.w,r.h);
    } else if(T.frame==='hairline'){
      ctx.strokeStyle=paint(c.frame); ctx.lineWidth=0.0012*U; ctx.strokeRect(r.x,r.y,r.w,r.h);
    }
    if(hand==='postcard') drawPostcard(ctx,g);
    if(hand==='frieze') drawFrieze(ctx,g,W,H);
    drawCartouche(ctx,U,{...g.text!,rows:T.rows==='photo'?POLA_ROWS:CART_ROWS,only:T.only||null});
  }
  ui.textFx=null; ui.textHide=null;
  drawMapTexts(ctx,W,H,U,mv,g);
  // Attributions (ODbL, CC-BY 4.0) : la mention minimale est toujours inscrite ; la case « Mention complète » l'étend
  ctx.globalAlpha=0.55;
  drawText(ctx,attributionText(!!g.sky),W-m,H-m*0.38,{size:0.0085*U,align:'right',color:c.text,ink:'attribution'});
  ctx.globalAlpha=1;
  return g;
}
/** Code QR (#141) : posé par les rendus complets (passe « all ») APRÈS le papier, jamais sous lui ; l'aperçu le pose dans la passe « over » */
export const paintQrAfterPaper=(ctx: Ctx,g: Geom,W: number,H: number)=>qrPainter.paint?.(ctx,g,W,H);
// Façade : les importeurs (preview, saves, vignettes, main) gardent leur chemin d'import (#119)
export {altAz, moonSun, planetsAt, skyTime} from './poster-sky.js';
export {CART_ROWS, cartDed, dedLeading, dedLines, drawText, fitSink, fontOf, fontStr, noteFit, POLA_ROWS, setFitSink, souvenirFoot, textW, tScale} from './poster-text.js';
export {drawMarker, drawMarkers, markerOpts} from './poster-marker.js';
export {foilCtx, hexA, paint} from './poster-paint.js';
export {attributionText, drawHalo, drawOrnaments, metersPerPx} from './poster-ornaments.js';
