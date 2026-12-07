/* City Map Studio — Typographies types (#197) : préréglages qui règlent d'un coup la police du titre et du texte, puis l'ombre, le contour et la couleur
 * de tous les textes (`typography.all`). Données pures : chaque texte peut ensuite s'en écarter (`typography.lines`). Ombre : décalage et flou en
 * centièmes de la taille des lettres ; contour : épaisseur en centièmes de la taille. */
export interface TypoFx { shadow?: {color: string; dx: number; dy: number; blur: number} | null; stroke?: {color: string; w: number} | null; color?: string; weight?: 400 | 700; alpha?: number }
export interface TypoType { id: string; name: string; hint: string; title: string; font: string; all: TypoFx }
export const TYPO_TYPES: TypoType[] = [
  // Anciens « duos » de polices : des styles sans effet
  {id: 'origine', name: 'Origine', hint: 'Romain classique, titre et texte assortis', title: 'serif', font: 'serif', all: {}},
  {id: 'mariage', name: 'Mariage', hint: 'Capitales gravées et écriture à la plume', title: 'marcellus', font: 'vibes', all: {}},
  {id: 'voyage', name: 'Voyage', hint: 'Capitales condensées et linéale légère', title: 'bebas', font: 'jost', all: {}},
  {id: 'classique', name: 'Classique', hint: 'Romain d\'imprimerie et Garamond', title: 'serif', font: 'garamond', all: {}},
  {id: 'moderne', name: 'Moderne', hint: 'Une seule linéale épurée', title: 'jost', font: 'jost', all: {}},
  {id: 'chaleureux', name: 'Chaleureux', hint: 'Titre arrondi, texte simple', title: 'fraunces', font: 'sans', all: {}},
  {id: 'cartographe', name: 'Cartographe', hint: 'Carte ancienne : capitales romaines et romain gravé', title: 'cinzel', font: 'fell', all: {}},
  {id: 'elegant', name: 'Élégant', hint: 'Capitales gravées et romain fin, sans effet', title: 'marcellus', font: 'garamond', all: {}},
  {id: 'livre', name: 'Livre', hint: 'Romain de livre, sobre et lisible', title: 'baskerville', font: 'lora', all: {}},
  {id: 'geometrique', name: 'Géométrique', hint: 'Linéales géométriques, nettes', title: 'poppins', font: 'worksans', all: {}},
  {id: 'retro', name: 'Rétro', hint: 'Affiche des années 70 : grasse, ombre franche', title: 'abril', font: 'courier', all: {shadow: {color: '#8B6B4A', dx: 5, dy: 5, blur: 0}}},
  {id: 'neon', name: 'Néon', hint: 'Lettres lumineuses : halo coloré, sans décalage', title: 'bebas', font: 'jost', all: {shadow: {color: '#36E3FF', dx: 0, dy: 0, blur: 14}}},
  {id: 'manuscrit', name: 'Manuscrit', hint: 'Titre à la plume, mots écrits à la main', title: 'dancing', font: 'caveat', all: {}},
  {id: 'affiche', name: 'Affiche', hint: 'Capitales condensées, très présentes', title: 'anton', font: 'oswald', all: {}},
  {id: 'gravure', name: 'Gravure', hint: 'Carte ancienne : romain gravé, léger relief', title: 'cinzeldeco', font: 'fell', all: {shadow: {color: '#7A6A52', dx: 1.5, dy: 1.5, blur: 0}}},
  {id: 'machine', name: 'Machine à écrire', hint: 'Frappe de machine, façon dossier', title: 'elite', font: 'courier', all: {}},
  {id: 'bd', name: 'Bande dessinée', hint: 'Lettres épaisses cernées et ombrées', title: 'bangers', font: 'nunito', all: {stroke: {color: '#FFFFFF', w: 4}, shadow: {color: '#000000', dx: 5, dy: 5, blur: 0}}},
];
export const typoType = (id: string) => TYPO_TYPES.find(t => t.id === id);
