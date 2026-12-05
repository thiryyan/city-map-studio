/* Vocabulaire de l'utilisateur pour la recherche des réglages (#182) : les mots qu'on tape (« plus gros », « fond », « doré ») plutôt que ceux de l'interface.
 * Les synonymes s'ajoutent aux mots-clés du registre (src/content/settings.ts), par identifiant exact ou par préfixe (« look.theme. »).
 * Sans accents ni majuscules nécessaires. Une requête qui ne donne rien se complète ici, à partir du banc de requêtes (tests/node/search-bench.test.ts). */
export const SYNONYMS: [string, string[]][] = [
  ['story.size.all', ['plus gros', 'plus grand', 'plus petit', 'trop petit', 'trop grand', 'gros', 'grand', 'petit', 'grossir', 'rapetisser', 'taille du texte', 'taille des textes', 'lisible']],
  ['story.size.', ['plus gros', 'plus petit', 'gros', 'petit', 'grossir']],
  ['story.text.title', ['nom de la ville', 'nom du lieu', 'ecrire la ville', 'changer le titre']],
  ['story.text.names', ['noms du couple', 'les maries', 'prenoms']],
  ['story.show.', ['cacher', 'enlever', 'supprimer', 'retirer', 'afficher']],
  ['look.effects.foil', ['or', 'dorer', 'dorures', 'doree', 'metallique', 'brillant', 'dore']],
  ['look.effects.glow', ['fluo', 'brillant', 'eclat', 'neon']],
  ['look.theme.', ['fond', 'couleurs', 'coloris', 'palette', 'change les couleurs']],
  ['look.colors', ['fond', 'couleur du fond', 'changer les couleurs', 'coloris']],
  ['look.texture.', ['papier', 'support', 'fond', 'matiere']],
  ['look.layout.', ['format', 'disposition', 'presentation', 'modele', 'composition']],
  ['look.ambiance.', ['modele', 'style complet', 'inspiration', 'theme']],
  ['look.font.title', ['polices', 'typo', 'typographie', 'fonte', 'changer de police', 'ecriture']],
  ['look.font.text', ['polices', 'typo', 'typographie', 'fonte', 'changer de police', 'ecriture']],
  ['look.duo.', ['police', 'polices', 'typo', 'lettres', 'ecriture', 'caracteres']],
  ['look.illustration', ['photo', 'importer une image', 'generer une image']],
  ['object.export', ['sortie', 'fichier', 'a imprimer', 'impression', 'pdf', 'png']],
  ['object.share', ['lien', 'envoyer', 'whatsapp', 'mail']],
  ['place.search', ['trouver un lieu', 'changer de ville', 'chercher', 'ou']],
  ['place.marker.place', ['marqueur', 'point sur la carte', 'epingle', 'pin']],
  ['place.marker.style', ['marqueur', 'forme du repere']],
  ['place.route.gpx', ['trace', 'fichier gpx', 'sortie velo']],
  ['bar.undo', ['retour', 'oups', 'erreur', 'revenir']],
  ['bar.redo', ['avancer']],
];
/** Synonymes propres à une entrée (identifiant exact) : valent un début de libellé quand on les tape en entier */
export const exactSynonymsOf = (id: string): string[] => SYNONYMS.filter(([k]) => !k.endsWith('.') && id === k).flatMap(([, v]) => v);
/** Tous les synonymes d'une entrée : celui de son identifiant, puis ceux des préfixes qui le couvrent (familles : thèmes, gabarits…) */
export function synonymsOf(id: string): string[] {
  return SYNONYMS.filter(([k]) => (k.endsWith('.') ? id.startsWith(k) : id === k || id.startsWith(k + '.'))).flatMap(([, v]) => v);
}
