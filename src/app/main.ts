/* City Map Studio — Démarrage : point d'entrée de l'application (module ES réuni en un seul script par le build, scripts/build.mjs).
 * Chaque module importe ce dont il dépend (couches : scripts/check-layers.mjs) ; l'ordre ci-dessous est celui d'exécution. */
import {emit} from '../core/events.js';
import {TEST_HOOKS} from '../core/cms.js';
import '../core/cms.js';
import '../content/config.js';
import '../map/maplibre-loader.js';
import '../services/geocoder.js';
import '../services/wikipedia.js';
import '../core/doc/state.js';
import '../core/geo/geo.js';
import '../render/poster.js';
import '../map/engines.js';
import '../view/preview.js';
import '../features/places.js';
import '../features/gpx.js';
import '../features/share.js';
import '../ui/welcome.js';
import '../features/presets.js';
import '../ui/shell.js';
import '../ui/sheet.js';
import '../ui/safe-zone.js';
import '../ui/clean-view.js';
import '../ui/action-bar.js';
import {editIntent} from '../ui/edit-intent.js';
import '../ui/changes.js';
import '../features/palette.js';
import '../features/saves.js';
import '../features/saves-files.js';
import '../features/route.js';
import '../ui/panel.js';
import {mountStory} from '../ui/step-story.js';
import {mountKindNote} from '../ui/kind-picker.js';
import {mountPlace} from '../ui/step-place.js';
import {mountLook} from '../ui/step-look.js';
import {mountObject} from '../ui/step-object.js';
import {lastGrid, variantsState} from '../ui/step-variants.js';
import {mountInspire} from '../ui/inspire.js';
import {mountSeriesBar} from '../ui/series-panel.js';
import {initSeries} from '../features/series-session.js';
import {expressState, mountExpress} from '../ui/express.js';
import {adoptVariant} from '../features/adopt-variant.js';
import {mountPickers} from '../ui/look-pickers.js';
import {mountTextLayout} from '../ui/step-text-layout.js';
import {bumpThumbs} from '../core/thumbs.js';
import {mountAbout} from '../ui/about.js';
import {mountPrefs} from '../ui/preferences.js';
import {initOfflineHint} from '../ui/offline-hint.js';
import {mountDialogContents} from '../ui/dialog-contents.js';
import {mountImageColors} from '../ui/image-colors.js';
import {bindFields} from '../ui/field.js';
import {entryAt, initInspector, inspect, TARGETS} from '../ui/inspector.js';
import {journalEntries} from '../core/journal.js';
import '../ui/illustration.js';
import '../features/export.js';
import {AMBIANCES, FONTS, THEMES} from '../content/config.js';
import {declineConsent} from '../ui/consent.js';
import {exportInWorker, workerAvailable} from '../view/export-worker.js';
import {composeInto} from '../render/compose.js';
import {useLive} from '../core/scene.js';
import {dms, exportSpec, posterDims} from '../core/geo/geo.js';
import {CART_ROWS, altAz, attributionText, cartDed, dedLines, drawMarker, drawPoster, drawText, foilCtx, markerOpts, metersPerPx, moonSun, planetsAt, skyTime, souvenirFoot, textW, typoFit} from '../render/poster.js';
import {VEC_CACHE_MAX, buildStyle, drawVectors, hatchTile, loadMaplibre, parseOsm, patTile, renderMaplibreOffscreen, setGlMaxTest, stitch, vecCache} from '../map/engines.js';
import {changed, composePoster, drawOp, drawOver, drawUnder, layoutPreview, renderMap, scheduleOver, setActivePlace, stage, surface, textureBase} from '../view/preview.js';
import {applyUiScale, buildUI, parseCoords, redo, resetAll, setEngine, showTab, undo, updateHistUI} from '../ui/panel.js';
import {ENV, exportOnPage, exportPoster, importText, perfPanel, runDiagnostics, showEnvWarning} from '../features/export.js';
import {$, h, pressed, setStatus, toast} from '../core/dom.js';
import {contrast, lum} from '../core/color.js';
import {hist, histSnap} from '../core/doc/history.js';
import {frDate, isoFromFr} from '../core/text.js';
import {loadFonts} from '../render/fonts.js';
import {addPlace, placeAt} from '../features/places.js';
import {applyAmbiance, applyStory, setDedWrap, setFileType, setFormat, setLayout, setOrient} from '../features/presets.js';
import {applyConfig, decodeShare, encodeShare, giftData, loadFromHash} from '../features/share.js';
import {applySheet, setFraming, setSheet} from '../ui/sheet.js';
import {deleteSave, initSaves, loadSaves, openSaves, restoreSave, saveCurrent} from '../features/saves.js';
import {downloadBackup, downloadConfig, importConfigFile} from '../features/saves-files.js';
import {fitRoute, parseGpx} from '../features/gpx.js';
import {changesPanel, initSheet} from '../ui/changes.js';
import {initWelcome, maybeWelcome, mountWelcome, welcomeDone} from '../ui/welcome.js';
import {paletteOf, photoTheme} from '../features/palette.js';
import {showBanner} from '../ui/shell.js';
import {geom} from '../render/layout.js';
import {replaceState} from '../core/doc/store.js';
import {adoptHistory, loadStorage, savedCurrent, savedList} from '../storage/documents.js';
import {perf} from '../core/perf.js';

import {safeZone} from '../ui/safe-zone.js';
import {actionBar} from '../ui/action-bar.js';
import {init as initIllustration, setMode} from '../ui/illustration.js';
import {pwa} from '../services/pwa.js';
import {ready} from '../render/illustration-image.js';
import {consent, updateConsentInfo} from '../services/consent.js';
import {dlgCancel, initDialogs} from '../ui/dialogs.js';
import {mlLib, mlMap, osmData} from '../map/map-state.js';
import {packActive} from '../map/offline-source.js';
import {doc, forgetSavedEngine, rawDoc, ui} from '../core/doc/state.js';
import {IS} from '../core/illustration-state.js';
import {makeReactive} from '../core/reactive.js';
import {normDoc} from '../core/doc/schema.js';
import {parseDoc} from '../core/doc/poster-doc.js';
// ---------- Démarrage ----------
useLive(doc, ui);   // le rendu (src/render) suit l'état vivant : il ne lit rien d'autre (#119)
async function boot(){
  // Présentoir (#169) : lien #view=gift&a=… ; ce chemin remplace le démarrage de l'atelier (ni IndexedDB, ni interface, ni enregistrement)
  const gift=giftData(location.hash);
  if(gift){ try{ await (await import('../features/gift.js')).runGift(gift); }catch(e){ console.error(e); } return; }
  // Affiche en cours, Mes affiches et historique relus d'IndexedDB (après la migration unique des données cms3.*, #118)
  const stored=await loadStorage();
  await initSeries();   // Séries enregistrées (#127)
  if(stored.doc) replaceState(stored.doc);
  initWelcome(!!stored.doc);
  makeReactive(ui); makeReactive(IS);   // champs lisibles comme des signals (src/core/reactive.ts)
  mountStory(); mountKindNote(); mountPlace(); mountLook(); mountInspire(); mountExpress(); mountSeriesBar(); mountObject(); mountAbout(); mountPrefs(); mountWelcome(); mountImageColors(); mountDialogContents(); mountPickers(); mountTextLayout(); void import('../ui/text-styles.js').then(m => m.mountTextStyles()); void import('../ui/text-sets.js').then(m => m.mountTextSets()); buildUI(); bindFields(); initInspector(); initIllustration(); initSaves(); initSheet(); safeZone.init(); actionBar.init(); changesPanel.init(); applyUiScale();
  updateConsentInfo();
  dlgCancel.consent=declineConsent; initDialogs();
  showEnvWarning();
  forgetSavedEngine();   // le moteur n'est plus une préférence : le moteur GPU démarre à chaque ouverture (#126)
  emit('state:synced');
  hist.cur=histSnap(); adoptHistory(stored.history);   // historique repris s'il correspond à l'affiche relue (#16)
  hist.quietUntil=Date.now()+2500; updateHistUI();   // l'état chargé est le point de départ des nouvelles étapes
  let rafL=0; new ResizeObserver(()=>{ if(!rafL) rafL=requestAnimationFrame(()=>{ rafL=0; layoutPreview(); }); }).observe(stage);
  addEventListener('resize',()=>applySheet());
  surface.watchDpr(()=>layoutPreview());   // densité changée sans redimensionnement : aperçu redessiné à la nouvelle densité
  layoutPreview();
  loadFonts().then(()=>{ scheduleOver(); bumpThumbs(); });
  loadFromHash();
  setTimeout(maybeWelcome,300);   // après l'éventuelle demande d'accord (affichée au démarrage)
  document.fonts && document.fonts.ready.then(()=>{ scheduleOver(); bumpThumbs(); });
  initOfflineHint();
  if(packActive()) void import('../ui/offline-panel.js').then(m=>m.initOfflineMaps());   // carte GPU hors ligne activée : son archive est vérifiée (chargée à la demande)
  const ok=await loadMaplibre();
  if(ok){ if(ui.engine==='maplibre') renderMap(true); }
  else if(ui.engine==='maplibre'){
    toast('Librairie cartographique injoignable : passez au moteur « Fichier » ou lancez le diagnostic.',true);
    setStatus('MapLibre injoignable (copie locale introuvable)','err');
    showBanner(true,'Carte indisponible','Diagnostiquer',runDiagnostics);
  }
  // Ouverture mesurée jusqu'à la carte GPU affichée (engines.ts) ; sans elle, jusqu'au premier aperçu
  if(!(ok && ui.engine==='maplibre' && consent)) requestAnimationFrame(()=>perf.ready(ui.engine==='file'?'moteur Fichier':'aperçu sans carte'));
  perf.watchFrames($('slot')); perfPanel.init();
  pwa.install();
  if(TEST_HOOKS) window.__cms={editIntent,registry:()=>import('../content/settings.js'),setKind:setMode,express:expressState,variantsGrid:variantsState,lastGrid,adoptVariant,get journal(){return journalEntries.value},entryAt,inspect,TARGETS,illusReady:ready,perfText:perfPanel.text,saved:savedCurrent,savedList,get mlMap(){return mlMap},buildStyle,hatchTile,get welcomeDone(){return welcomeDone},get ui(){return ui},setLayout,setOrient,setFormat,setFileType,setDedWrap,exportSpec,exportInWorker,exportOnPage,workerAvailable,composeInto,dedLines,renderMaplibreOffscreen,set glMaxTest(v: number){setGlMaxTest(v)},applyAmbiance,applyStory,setActivePlace,parseGpx,fitRoute,encodeShare,decodeShare,altAz,skyTime,contrast,THEMES,FONTS,AMBIANCES,composePoster,posterDims,saveCurrent,loadSaves,restoreSave,importConfigFile,applyConfig,textureBase,placeAt,addPlace,undo,redo,get hist(){return hist},frDate,isoFromFr,showTab,setSheet,setFraming,doc:rawDoc,drawPoster,dms,geom,parseOsm,stitch,setEngine,exportPoster,importText,runDiagnostics,ENV,get osmData(){return osmData},get mlLib(){return mlLib},parseCoords,get consent(){return consent},resetAll,pwa};
  // Façade de test (#102, lot 4b) : les noms que les tests utilisent directement, exposés sur window en mode ?test
  // seulement. Le site construit n'a plus aucun nom global (script enveloppé dans une fonction) : cette liste est la
  // seule dépendance des tests envers la portée de l'application, et suivra la conversion en modules ES.
  if(TEST_HOOKS) Object.defineProperties(window, Object.fromEntries(Object.entries(Object.getOwnPropertyDescriptors({
    $, h, pressed, toast, setStatus, normDoc, parseDoc, THEMES, CART_ROWS,
    get doc(){ return rawDoc; }, get consent(){ return consent; }, get foilCtx(){ return foilCtx; },
    lum, contrast, attributionText, parseCoords, encodeShare,
    changed, scheduleOver, layoutPreview, loadFonts, drawOver, drawUnder, drawOp, drawText,
    drawMarker, markerOpts, metersPerPx, patTile, moonSun, planetsAt, souvenirFoot, cartDed,
    drawVectors, vecCache, VEC_CACHE_MAX, openSaves, deleteSave, downloadConfig, downloadBackup, textW, typoFit, paletteOf, photoTheme
  })).filter(([k])=>!Object.prototype.hasOwnProperty.call(window,k))));
}
boot();
