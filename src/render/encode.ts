/* City Map Studio — Fichiers d'export : PNG avec sa résolution (pHYs) et PDF d'une page, sans dépendance (extrait de features/export.ts, #119).
 * Sans DOM : s'exécute aussi dans le Worker d'export (src/render/worker.ts). */
// ---------- Export PNG (résolution inscrite dans le fichier) ----------
const CRC_T=(()=>{const t=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[n]=c>>>0}return t})();
function crc32(b: Uint8Array){let c=0xFFFFFFFF;for(let i=0;i<b.length;i++)c=CRC_T[(c^b[i])&255]^(c>>>8);return (c^0xFFFFFFFF)>>>0}
/** Insère un chunk pHYs (résolution ; 300 DPI = 11811 px/m) après IHDR */
export async function withDpi(blob: Blob,dpi: number){
  const src=new Uint8Array(await blob.arrayBuffer()), ppm=Math.round(dpi/0.0254);
  const chunk=new Uint8Array(21), dv=new DataView(chunk.buffer);
  dv.setUint32(0,9); chunk.set([0x70,0x48,0x59,0x73],4); dv.setUint32(8,ppm); dv.setUint32(12,ppm); chunk[16]=1;
  dv.setUint32(17,crc32(chunk.subarray(4,17)));
  const out=new Uint8Array(src.length+21); out.set(src.subarray(0,33),0); out.set(chunk,33); out.set(src.subarray(33),54);
  return new Blob([out as BlobPart],{type:'image/png'});
}
// ---------- Export PDF (sans dépendance) ----------
/** Chaîne PDF en UTF-16BE hexadécimal (accents des titres) */
const pdfText=(t: string)=>'<FEFF'+[...String(t)].map(ch=>{ const c=ch.codePointAt(0)!;
  const u=c>0xFFFF?[0xD800+((c-0x10000)>>10),0xDC00+((c-0x10000)&0x3FF)]:[c]; return u.map(x=>x.toString(16).padStart(4,'0')).join(''); }).join('').toUpperCase()+'>';
/** PDF d'une page à la taille exacte d'impression (mm → points) : l'affiche y est une image JPEG (DCTDecode), sans
 *  rééchantillonnage. Écrit à la main (une dizaine d'objets) : aucune bibliothèque à embarquer. */
export function pdfFromJpeg(jpeg: Uint8Array, wPx: number, hPx: number, mm: number[], title: string){
  const pt=(v: number)=>(v/25.4*72).toFixed(2), W=pt(mm[0]), H=pt(mm[1]), enc=new TextEncoder();
  const d=new Date(), z=(n: number)=>String(n).padStart(2,'0');
  const date=`D:${d.getUTCFullYear()}${z(d.getUTCMonth()+1)}${z(d.getUTCDate())}${z(d.getUTCHours())}${z(d.getUTCMinutes())}${z(d.getUTCSeconds())}Z`;
  const content=`q ${W} 0 0 ${H} 0 0 cm /Im0 Do Q`;
  const objs=[
    `<< /Type /Catalog /Pages 2 0 R >>`,
    `<< /Type /Pages /Kids [3 0 R] /Count 1 >>`,
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /TrimBox [0 0 ${W} ${H}] /Resources << /XObject << /Im0 5 0 R >> >> /Contents 4 0 R >>`,
    `<< /Length ${content.length} >>\nstream\n${content}\nendstream`,
    [`<< /Type /XObject /Subtype /Image /Width ${wPx} /Height ${hPx} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`,jpeg,`\nendstream`],
    `<< /Title ${pdfText(title)} /Creator (City Map Studio) /Producer (City Map Studio) /CreationDate (${date}) >>`
  ];
  const parts: Uint8Array[]=[], offs: number[]=[]; let n=0;
  const put=(x: string | Uint8Array)=>{ const b=typeof x==='string'?enc.encode(x):x; parts.push(b); n+=b.length; };
  put('%PDF-1.4\n'); put(new Uint8Array([0x25,0xE2,0xE3,0xCF,0xD3,0x0A]));   // en-tête, puis commentaire binaire (fichier non textuel)
  objs.forEach((o,i)=>{ offs.push(n); put(`${i+1} 0 obj\n`); (Array.isArray(o)?o:[o]).forEach(put); put('\nendobj\n'); });
  const xref=n;
  put(`xref\n0 ${objs.length+1}\n0000000000 65535 f \n`+offs.map(o=>String(o).padStart(10,'0')+' 00000 n \n').join(''));
  put(`trailer\n<< /Size ${objs.length+1} /Root 1 0 R /Info 6 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  return new Blob(parts as BlobPart[],{type:'application/pdf'});
}

