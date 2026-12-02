/* City Map Studio — Saisie des coordonnées (extraite de ui/panel-coords.ts, #150 : fonction pure, testée sous Node). */
/** Lit des coordonnées saisies : décimal (point ou virgule), DMS / DM avec N S E W O, ou URL de carte. Renvoie {lat,lon} ou lève une erreur. */
export function parseCoords(input: string): {lat: number; lon: number}{
  let t=String(input||'').trim(); if(!t) throw new Error('Saisissez des coordonnées.');
  const url=t.match(/@(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)/) || t.match(/[?&#](?:mlat|lat|q|query|ll)=(-?\d+(?:\.\d+)?)(?:,|&mlon=|&lon=|%2C)(-?\d+(?:\.\d+)?)/i) || t.match(/#map=[\d.]+\/(-?\d+(?:\.\d+)?)\/(-?\d+(?:\.\d+)?)/);
  let lat: number | undefined, lon: number | undefined;
  if(url){ lat=+url[1]; lon=+url[2]; }
  else{
    const toks=[...t.matchAll(/(-?\d+(?:[.,]\d+)?)|([NSEWO])(?![a-z])/gi)].map((m): {n?: string; h?: string}=>m[1]!=null?{n:m[1]}:{h:m[2].toUpperCase()});
    const nums=toks.filter(x=>x.n!=null);
    if(!nums.length) throw new Error('Format non reconnu : saisissez « latitude, longitude ».');
    const val=(g: string[])=>{ if(!g.length||g.length>3) throw new Error('Format non reconnu.');
      const v=g.map((x: string)=>parseFloat(x.replace(',','.'))); const neg=g[0].startsWith('-');
      if(v.slice(1).some((x: number)=>x<0||x>=60)) throw new Error('Minutes et secondes doivent être comprises entre 0 et 60.');
      const a=Math.abs(v[0])+(v[1]||0)/60+(v[2]||0)/3600; return neg?-a:a; };
    if(toks.some(x=>x.h)){
      type G = {nums: string[]; h: string | null};
      const groups: G[]=[]; const prefix=!!toks[0].h; let cur: G={nums:[],h:null};
      for(const x of toks){
        if(x.h){ if(prefix){ if(cur.h||cur.nums.length) groups.push(cur); cur={nums:[],h:x.h}; } else { cur.h=x.h; groups.push(cur); cur={nums:[],h:null}; } }
        else cur.nums.push(x.n!);
      }
      if(cur.h||cur.nums.length) groups.push(cur);
      if(groups.length!==2||groups.some(g=>!g.h)) throw new Error('Indiquez une latitude (N/S) et une longitude (E/O).');
      for(const g of groups){ let v=val(g.nums); if('SWO'.includes(g.h!)) v=-Math.abs(v); if('NS'.includes(g.h!)) lat=v; else lon=v; }
      if(lat==null||lon==null) throw new Error('Indiquez une latitude (N/S) et une longitude (E/O).');
    } else {
      if(nums.length%2||nums.length>6||!nums.length) throw new Error('Format non reconnu : saisissez « latitude, longitude ».');
      const k=nums.length/2; lat=val(nums.slice(0,k).map(x=>x.n!)); lon=val(nums.slice(k).map(x=>x.n!));
    }
  }
  if(lat==null||lon==null||!isFinite(lat)||!isFinite(lon)||Math.abs(lat)>85||Math.abs(lon)>180) throw new Error('Coordonnées hors limites (latitude ±85°, longitude ±180°).');
  return {lat,lon};
}
