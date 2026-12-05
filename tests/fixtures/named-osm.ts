// Ville de test nommée (#187, lot 11) : la ville de tests/fixtures/osm.json, avec des noms de rues, une rivière nommée, un plan d'eau
// nommé et des quartiers (nœuds place=*) ; partagée par les parcours et les essais des noms sur la carte.
const STREETS = ['Rue Denis-Papin', 'Avenue Jean-Laigret', 'Rue du Commerce', 'Rue Porte-Côté', 'Quai de la Saussaye', 'Rue des Juifs', 'Rue Saint-Lubin',
  'Rue du Bourg-Neuf', 'Rue Croix-Boissée', 'Rue des Écoles', 'Rue Pierre-de-Blois', 'Rue Beauvoir'];
/** Ajoute les noms à la ville de test (texte JSON) */
export function nameOsm(raw: string): string {
  const o = JSON.parse(raw) as {elements: {type: string; id: number; lat?: number; lon?: number; tags?: Record<string, string>; geometry?: {lat: number; lon: number}[]}[]};
  let n = 0;
  for (const e of o.elements) { const t = e.tags || {};
    if (t.highway && t.highway !== 'footway') t.name = t.highway === 'motorway' ? 'Autoroute du Val' : STREETS[n++ % STREETS.length]!;
    if (t.waterway === 'river') t.name = 'La Loire';
    if (e.type === 'relation' && t.natural === 'water') t.name = 'La Loire'; }
  const pts = o.elements.flatMap(e => e.geometry || []), la = pts.reduce((a, p) => a + p.lat, 0) / pts.length, lo = pts.reduce((a, p) => a + p.lon, 0) / pts.length;
  o.elements.push({type: 'node', id: 9e9 + 101, lat: la + 0.004, lon: lo - 0.004, tags: {place: 'suburb', name: 'Vienne'}},
    {type: 'node', id: 9e9 + 102, lat: la - 0.003, lon: lo + 0.005, tags: {place: 'neighbourhood', name: 'Le Foix'}},
    {type: 'node', id: 9e9 + 103, lat: la + 0.006, lon: lo + 0.004, tags: {place: 'quarter', name: 'Saint-Jean'}});
  return JSON.stringify(o);
}
