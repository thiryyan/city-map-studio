/* City Map Studio — Socle : préférences, mode test.
 * Chaque fichier de src/ est un module ES rangé dans une couche (#118) : il n'importe que des couches inférieures
 * (scripts/check-layers.mjs). Une couche basse s'adresse à une couche supérieure par événement typé (src/core/events.ts)
 * ou par les demandes nommées de src/core/port.ts. Aucun registre global : un module se lit par import. */
import './prefs.js';   // préférences reprises de cms3.* avant toute lecture (#118)

/** Clés d'un objet, typées (Object.keys renvoie string[]) */
const keysOf=<T extends object>(o: T)=>Object.keys(o) as (keyof T)[];
// Fonctions internes exposées (window.__cms) seulement pour les tests et le débogage : adresse avec ?test,
// ou localStorage['cms:debug']='1'. En usage normal, rien n'est exposé.
const TEST_HOOKS = /[?&]test(?:[=&]|$)/.test(location.search) || (()=>{ try{ return localStorage.getItem('cms:debug')==='1'; }catch(e){ return false; } })();

export {keysOf, TEST_HOOKS};
