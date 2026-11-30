/* City Map Studio — Chargement à la demande de la section Illustration (#139, décision Q2 du 30/11/2026).
 * La section de l'étape L'allure (composition, prompt, image : src/ui/step-illustration.tsx, et le rédacteur de prompt
 * src/features/illustration-prompt.ts) ne sert qu'aux affiches illustrées : le build en fait un morceau séparé, chargé au premier
 * passage à un type « Illustration » ou « Carte + illustration » (ouverture d'une telle affiche, choix du type, Annuler, lien partagé).
 * Une affiche cartographique ne le télécharge jamais ; hors ligne, il est précaché avec l'application (sw.js). */
let loading: Promise<void> | null = null;

/** Monte la section une seule fois ; en cas d'échec de chargement (réseau coupé sans copie en cache), une nouvelle tentative reste possible */
export function ensureIllustrationSection(): Promise<void> {
  return loading ??= import('./step-illustration.js').then(m => m.mountIllustration()).catch((e: unknown) => {
    loading = null;
    console.warn('Section Illustration indisponible :', e);
  });
}
