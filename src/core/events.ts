/* City Map Studio — Bus d'événements typé (remplace l'ancien registre global).
 * Une couche basse prévient une couche supérieure sans l'importer : elle émet un événement de la table EventMap (nom → type du
 * détail) que la couche supérieure écoute. Émission synchrone ; les demandes de src/core/port.ts passent par ce bus
 * (événements « ui:<nom> », détail = liste des arguments). */
import type {PerfMeasure} from './perf.js';
import type {UiCommands} from './port.js';

/** Événements et type de leur détail (void : sans détail) */
export interface EventMap {
  'state:saved': void;        // modification enregistrée après 300 ms de calme (src/storage/documents.ts)
  'state:save': void;         // demande d'enregistrement différé (core, sans importer storage)
  'state:commit': void;       // étape figée : enregistrement immédiat
  'state:synced': void;       // champs resynchronisés avec l'état
  'history:changed': void;    // piles Annuler / Rétablir modifiées
  'history:applied': {viewChanged: boolean};   // un instantané vient de remplacer l'état
  'tab:shown': string;
  'tab:export': void;
  'layout:changed': void;
  'layer:synced': void;
  'hits:placed': void;
  'over:drawn': void;         // couche du dessus redessinée à l'aperçu (poignées du tracé, #167)
  'wave:placed': void;        // emprise de l'onde relevée à l'aperçu (src/ui/wave-hit.ts, #167)
  'qr:placed': void;          // emprise du code relevée à l'aperçu (src/ui/qr-hit.ts, #146)
  'framing:changed': boolean; // entrée ou sortie de la Modification (src/ui/sheet.ts) ; la sélection d'un texte s'efface (#166)
  'colors:changed': void;
  'illus:input': string;
  'illus:loaded': boolean;
  'perf:mesure': PerfMeasure;
}
type PortEvents = {[K in keyof UiCommands as `ui:${K}`]: UiCommands[K]};
type AllEvents = EventMap & PortEvents;
type Name = keyof AllEvents;
type Detail<K extends Name> = AllEvents[K];

const bus = new EventTarget();
/** Abonnement à un événement ; renvoie la fonction de désabonnement */
export function on<K extends Name>(type: K, fn: (detail: Detail<K>) => void): () => void {
  const h = (e: Event) => fn((e as CustomEvent).detail);
  bus.addEventListener(type, h);
  return () => bus.removeEventListener(type, h);
}
/** Émission synchrone */
export function emit<K extends Name>(type: K, ...detail: Detail<K> extends void ? [] : [Detail<K>]): void {
  bus.dispatchEvent(new CustomEvent(type, {detail: detail[0]}));
}
