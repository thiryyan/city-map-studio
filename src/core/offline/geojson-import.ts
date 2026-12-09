/* City Map Studio — GeoJSON → éléments OSM (module pur) : lu par parseOsm (src/map/engines.ts), pour le moteur Fichier.
 * Les propriétés d'un objet servent d'étiquettes OSM (ou `properties.tags` s'il existe). Les fichiers de l'application (src/core/offline/omt-geojson.ts)
 * ajoutent des points (lieux, plans d'eau nommés) et des rues nommées en double des rues dessinées : ces dernières ne servent qu'aux noms. */
export type OsmEl = Record<string, any>;
interface Pt { lat: number; lon: number }
const ring = (c: number[][]): Pt[] => c.map(([lon, lat]) => ({lat: lat!, lon: lon!}));

/** Éléments (nœuds, chemins, relations) d'une FeatureCollection, d'un Feature ou d'une géométrie */
export function geojsonToElements(gj: any): OsmEl[] {
  const els: OsmEl[] = []; let id = 1;
  const feats = gj.type === 'FeatureCollection' ? gj.features : gj.type === 'Feature' ? [gj] : [];
  for (const f of feats) {
    const g = f?.geometry; if (!g) continue;
    const p = f.properties || {}; let tags = (p.tags && typeof p.tags === 'object') ? p.tags : p;
    // Nom de rue en double d'une rue déjà dessinée : conservé pour les noms, mais pas redessiné (parseOsm ignore highway + area=yes)
    if (tags.omt_layer === 'transportation_name') tags = {...tags, area: 'yes'};
    if (g.type === 'Point') els.push({type: 'node', id: id++, lat: g.coordinates[1], lon: g.coordinates[0], tags});
    else if (g.type === 'LineString') els.push({type: 'way', id: id++, tags, geometry: ring(g.coordinates)});
    else if (g.type === 'MultiLineString') g.coordinates.forEach((c: number[][]) => els.push({type: 'way', id: id++, tags, geometry: ring(c)}));
    else if (g.type === 'Polygon' || g.type === 'MultiPolygon') {
      const polys = g.type === 'Polygon' ? [g.coordinates] : g.coordinates;
      if (polys.length === 1 && polys[0].length === 1) els.push({type: 'way', id: id++, tags, geometry: ring(polys[0][0])});
      else els.push({type: 'relation', id: id++, tags, members: polys.flatMap((pl: number[][][]) => pl.map((r, i) => ({type: 'way', role: i ? 'inner' : 'outer', geometry: ring(r)})))});
    }
  }
  return els;
}
