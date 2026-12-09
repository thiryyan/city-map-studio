/* City Map Studio — État de session lu par l'interface en signals (#126) : moteur cartographique et état de la librairie MapLibre.
 * Les écrivains sont setEngineValue (src/core/doc/state.ts) et setMlLib (src/map/map-state.ts) ; `ui.engine` en garde la valeur pour le rendu. */
import {signal} from '@preact/signals-core';
import type {HistoryEntry, Report} from './perf-report.js';
/** 'loading' | 'ok' | 'fail' */
export const mlLibSignal = signal<string>('loading');
/** Avertissement d'environnement (page intégrée, hors ligne) : [titre en gras, explication] ou null */
export const envWarning = signal<string[] | null>(null);
/** Avertissement du contrôle de vraisemblance d'un itinéraire importé (texte ; vide = aucun) */
export const routeWarning = signal('');
/** Nom proposé pour enregistrer l'affiche (champ de Mes affiches) ; illustrations incluses dans les fichiers ; lien partagé affiché */
export const saveNameDraft = signal('');
export const includeImages = signal(true);
export const shareUrl = signal('');
/** Résultat du dernier export (aperçu, informations, téléchargement, partage) ; null = masqué */
export interface ExportResult { img: string; href: string; name: string; info: string; share: (() => void) | null }
export const exportResult = signal<ExportResult | null>(null);
/** Export impossible (illustration à importer d'abord) : bouton désactivé et sa raison */
/** « À propos et dépannage » : diagnostic de la connexion (lignes : ok = null tant que la sonde court), note de conclusion, bouton occupé */
export interface DiagLine { ok: boolean | null; label: string; info: string }
export const diagLines = signal<DiagLine[]>([]);
export const diagNote = signal('');
export const diagBusy = signal(false);
/** Mesures de performance affichées (une ligne par mesure) */
export interface PerfRow { k: string; ok: boolean; label: string; detail: string }
export const perfRows = signal<PerfRow[]>([]);
/** Essais d'« À propos et dépannage » (#135) : étape du scénario (repos, demande de confirmation, en cours), avancement, dernier rapport, historique local */
export interface PerfRun { phase: 'idle' | 'confirm' | 'running'; text: string; done: number; total: number }
export const perfRun = signal<PerfRun>({phase: 'idle', text: '', done: 0, total: 0});
export const perfReport = signal<Report | null>(null);
export const perfHistory = signal<HistoryEntry[]>([]);
/** Une nouvelle version est prête (le bandeau « Mettre à jour » est affiché) : bouton de l'en-tête d'« À propos et dépannage » */
export const updateReady = signal(false);
/** Version de la page, et celle du cache hors ligne si elle diffère (`sw`) ; texte affiché */
export const versionInfo = signal<{version: string; sw: string | null; text: string}>({version: '', sw: null, text: 'Version : –'});
/** Ce que la carte utilise (ligne d'état en haut de Préférences) : moteur, nom du fichier de données importé (moteur Fichier), nom de la carte GPU hors ligne activée */
export const engineView = signal<string>('maplibre');
export const dataFileView = signal('');
export const packView = signal('');
/** Change quand la liste des cartes gardées est relue (enregistrement, import, suppression) : l'état de disponibilité du lieu se recalcule */
export const mapsRev = signal(0);
/** Accord donné pour les services cartographiques (ligne d'état de l'accord) */
export const consentOn = signal(false);
/** Taille du texte de l'interface : pourcentage affiché, bornes atteintes */
export const uiScaleView = signal({pct: 100, atMin: false, atMax: false});
/** Apparence de l'interface (thème choisi dans Préférences) : identifiant du thème actif */
export const uiThemeView = signal('sombre');
/** Proposition d'ambiance du premier lancement (#59) : affichée ou non ; ambiance choisie (la proposition reste affichée pour en essayer d'autres) */
export const welcomeShown = signal(false);
export const welcomePicked = signal('');
/** Couleurs d'après une image (photo ou illustration) : nuancier, origine et version appliquée ; null = rien d'appliqué */
export const imagePalette = signal<{hex: string[]; src: 'photo' | 'illus'; mode: 'light' | 'dark'} | null>(null);
/** Aperçu au mur : mur, cadre et passe-partout choisis (l'état de dessin est dans src/view/preview.ts) */
export const mockView = signal({wall: 0, frame: 0, mat: true});
export const exportBlocked = signal<{off: boolean; title: string}>({off: false, title: ''});
