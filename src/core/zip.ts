/* City Map Studio — Archive ZIP sans compression (« stored »), sans dépendance (#127) : « Exporter la Série » en un seul fichier.
 * Les PNG et les PDF sont déjà compressés : stocker suffit. Le contenu n'est jamais recopié : l'archive est un Blob dont les morceaux sont
 * les en-têtes et les fichiers eux-mêmes. Le CRC-32 se calcule par tranches, en rendant la main entre deux, pour ne bloquer aucun geste. */

const TABLE = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
/** Mise à jour d'un CRC-32 en cours (valeur initiale 0xFFFFFFFF, à inverser à la fin) */
export function crcUpdate(crc: number, bytes: Uint8Array): number { let c = crc; for (let i = 0; i < bytes.length; i++) c = TABLE[(c ^ bytes[i]) & 0xFF] ^ (c >>> 8); return c >>> 0; }
/** CRC-32 d'un contenu (suite de morceaux) */
export const crc32 = (bytes: Uint8Array) => (crcUpdate(0xFFFFFFFF, bytes) ^ 0xFFFFFFFF) >>> 0;
/** CRC-32 d'un Blob, par tranches de 512 Ko avec une pause entre deux */
async function crcOfBlob(b: Blob, yieldFn: () => Promise<void>): Promise<number> {
  let c = 0xFFFFFFFF; const SLICE = 512 * 1024;
  for (let o = 0; o < b.size; o += SLICE) { c = crcUpdate(c, new Uint8Array(await b.slice(o, o + SLICE).arrayBuffer())); await yieldFn(); }
  return (c ^ 0xFFFFFFFF) >>> 0;
}
const enc = new TextEncoder();
/** Date et heure au format MS-DOS */
function dos(d: Date): [number, number] {
  return [(d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1), ((Math.max(1980, d.getFullYear()) - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate()];
}
const u16 = (v: number) => [v & 255, (v >>> 8) & 255], u32 = (v: number) => [v & 255, (v >>> 8) & 255, (v >>> 16) & 255, (v >>> 24) & 255];

/** Archive ZIP des fichiers donnés (noms en UTF-8) ; limite du format simple : 4 Gio, 65 535 fichiers */
export async function zipStore(files: {name: string; data: Blob}[], now = new Date(), yieldFn: () => Promise<void> = () => new Promise(r => setTimeout(r, 0))): Promise<Blob> {
  const parts: BlobPart[] = [], central: number[][] = [], [time, date] = dos(now);
  let offset = 0;
  for (const f of files) {
    const name = enc.encode(f.name), crc = await crcOfBlob(f.data, yieldFn), size = f.data.size;
    if (size > 0xFFFFFFFF) throw new Error('fichier trop gros pour une archive ZIP simple');
    const local = Uint8Array.from([0x50, 0x4B, 3, 4, ...u16(20), ...u16(0x0800), ...u16(0), ...u16(time), ...u16(date), ...u32(crc), ...u32(size), ...u32(size), ...u16(name.length), ...u16(0), ...name]);
    central.push([0x50, 0x4B, 1, 2, ...u16(20), ...u16(20), ...u16(0x0800), ...u16(0), ...u16(time), ...u16(date), ...u32(crc), ...u32(size), ...u32(size), ...u16(name.length), ...u16(0), ...u16(0), ...u16(0), ...u16(0), ...u32(0), ...u32(offset), ...name]);
    parts.push(local, f.data); offset += local.length + size;
  }
  const dir = Uint8Array.from(central.flat()), end = Uint8Array.from([0x50, 0x4B, 5, 6, ...u16(0), ...u16(0), ...u16(files.length), ...u16(files.length), ...u32(dir.length), ...u32(offset), ...u16(0)]);
  parts.push(dir, end);
  return new Blob(parts, {type: 'application/zip'});
}
