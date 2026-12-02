/* City Map Studio — Gabarits déclaratifs (#140) : types des définitions. Un gabarit est un fichier de données pures
 * (src/content/layouts/<id>.ts) : zones par orientation, exprimées en texte, et traits. L'interpréteur est src/render/layout.ts ;
 * le compilateur d'expressions, src/render/layout-expr.ts. Données sans fonction ni référence : un gabarit pourra être proposé
 * par une IA ou importé (JSON). */

/** Expression : un nombre, ou un texte (`'W - 2*m - 0.36*U'`, `'0.36U'` pour `0.36*U`).
 *  Variables : `U` (petit côté de l'affiche), `W`, `H`, `m` (marge en pixels), `land` (1 en paysage, 0 en portrait), `ex` (hauteur
 *  que la dédicace sur deux lignes demande, selon `ex` du bloc), `shape`, `pos`, `split` (compositions) et tout ce qui est déjà écrit :
 *  une variable (`d`), une zone (`map.y`, `rects.0.h`). Opérateurs : + − * / ( ), `min()`, `max()`, comparaisons, `&&`, `||`, `!`, `c ? a : b`.
 *  Les expressions s'évaluent dans l'ordre écrit : les arrondis sont ceux d'un calcul à la main. */
export type Expr = string | number;
/** Zone : une propriété par expression (`x`, `y`, `w`, `h`…) ; `shape` et `mode` sont des mots (précédés de `=` : une expression) ; `fade` un booléen */
export type ZoneDef = Readonly<Record<string, Expr | boolean>>;
/** Valeur d'une entrée de `zones` : une variable (texte ou nombre), une zone, une liste de zones ou de valeurs (`rects`, `labels`), ou `{same}` (la même zone sous un autre nom) */
export type ZoneVal = Expr | ZoneDef | {readonly same: string} | readonly (ZoneDef | Expr)[];

/** Dessin propre à un gabarit, au-delà de ce que ses traits décrivent : en-tête et pied (Souvenir, portrait), deux lieux, timbre et cachet */
export type Paint = 'souvenir' | 'duo' | 'postcard' | 'frieze';

/** Une orientation : zones évaluées dans l'ordre écrit, puis `after` (corrections) */
export interface OrientDef {
  paint?: Paint;
  /** Hauteur que la dédicace sur deux lignes demande, rendue par `ex` : `foot` (pied de Souvenir) ou `cart` (cartouche) */
  ex?: 'foot' | 'cart';
  /** Corrections après les zones : `{'map.h': 'map.h - ex'}` */
  after?: Readonly<Record<string, string>>;
  /** `map`, `sky`, `box`, `text`, `rects`, `title`, `labels`, `aux.<nom>` (zones de décor) et les variables, dans l'ordre */
  zones: Readonly<Record<string, ZoneVal>>;
}

export type Family = 'map' | 'two-places' | 'sky';
/** Traits du gabarit : ce que le reste du code lit, à la place du nom */
export interface Traits {
  /** `map` : une carte (proposé par les Variantes) ; `two-places` : deux cartes ; `sky` : disque du ciel */
  family: Family;
  /** Contour de la forme de la carte, réglable (case « Contour ») */
  ring?: boolean;
  /** Filets autour de la carte : `double` (deux filets), `hairline` (un filet fin), `faint` (un filet pâle, couleur du texte) */
  frame?: 'double' | 'hairline' | 'faint';
  /** Lignes du cartouche : celles du cartouche courant (défaut) ou celles d'une photo (dédicace en tête, lieu en petit) */
  rows?: 'photo';
  /** Lignes du cartouche seules affichées */
  only?: readonly string[];
  /** Ordre des lignes quand l'utilisateur n'en a pas choisi un */
  order?: readonly string[];
  /** Fondu du papier sur la carte */
  fade?: boolean;
  /** Le titre est découpé dans la carte (Lettres) : pas de titre ailleurs */
  letters?: boolean;
  /** Le gabarit n'affiche pas le sous-titre */
  noSubtitle?: boolean;
  /** Chaque ligne a sa place : l'ordre des lignes est sans effet */
  fixedOrder?: boolean;
  /** Frise chronologique des lieux (Chronologie, #152) : les lieux sont numérotés sur la carte et la frise remplace la légende ; demande au moins deux lieux */
  frieze?: boolean;
  /** Forme de la carte qui porte des textes en arc */
  arc?: 'circle' | 'arch';
}

/** Emplacement permis pour le code QR (#141) : `x` et `y` (coin haut gauche du bloc) par orientation ; `q` et `qh` sont la largeur et la hauteur du bloc en pixels */
export interface QrSlot { id: string; portrait: ZoneDef; landscape: ZoneDef }

export interface LayoutDef {
  id: string;
  name: string;
  traits: Traits;
  portrait: OrientDef;
  landscape: OrientDef;
  qr?: readonly QrSlot[];
}
/** Composition Carte + illustration : mêmes zones, un seul bloc (`land` distingue l'orientation) */
export interface CompositionDef { id: string; zones: Readonly<Record<string, ZoneVal>> }
