import { depuisCle, joursEntre } from "./dates";
import type { Goal, Step } from "./schemas";

/**
 * Calculs des objectifs (fonctions pures, testées).
 * - quantitatif : (actuelle - départ) / (cible - départ), borné entre 0 et 1
 *   (fonctionne aussi pour un objectif qui descend, comme le poids) ;
 * - jalons : étapes cochées / étapes totales.
 * Renvoie `null` quand il manque une information (ex. poids de départ non saisi).
 */
export function progressionObjectif(goal: Goal, steps: Step[]): number | null {
  if (goal.statut === "atteint") return 1;

  if (goal.type === "quantitatif") {
    const { valeurDepart: dep, valeurCible: cib, valeurActuelle: act } = goal;
    if (dep === null || cib === null) return null;
    const actuelle = act ?? dep;
    if (cib === dep) return actuelle === cib ? 1 : 0;
    return borner((actuelle - dep) / (cib - dep));
  }

  if (steps.length === 0) return null;
  return steps.filter((s) => s.fait).length / steps.length;
}

/** Part du temps écoulé entre le début et l'échéance (0 à 1). */
export function progressionAttendue(goal: Goal, now: Date): number {
  const debut = depuisCle(goal.dateDebut);
  const fin = depuisCle(goal.echeance);
  const duree = joursEntre(debut, fin);
  if (duree <= 0) return joursEntre(fin, now) >= 0 ? 1 : 0;
  return borner(joursEntre(debut, now) / duree);
}

export type EtatObjectif =
  | "atteint"
  | "a_completer"
  | "echeance_depassee"
  | "en_avance"
  | "en_retard"
  | "dans_les_temps"
  | "en_pause"
  | "abandonne";

export function etatObjectif(goal: Goal, steps: Step[], now: Date): EtatObjectif {
  if (goal.statut === "atteint") return "atteint";
  if (goal.statut === "en_pause") return "en_pause";
  if (goal.statut === "abandonne") return "abandonne";
  const p = progressionObjectif(goal, steps);
  if (p !== null && p >= 1) return "atteint";
  if (joursEntre(depuisCle(goal.echeance), now) > 0) return "echeance_depassee";
  if (p === null) return "a_completer";
  const attendu = progressionAttendue(goal, now);
  if (p >= attendu + 0.1) return "en_avance";
  if (p <= attendu - 0.1) return "en_retard";
  return "dans_les_temps";
}

export const LIBELLE_ETAT: Record<EtatObjectif, string> = {
  atteint: "Atteint",
  a_completer: "À compléter",
  echeance_depassee: "Échéance dépassée",
  en_avance: "En avance",
  en_retard: "En retard",
  dans_les_temps: "Dans les temps",
  en_pause: "En pause",
  abandonne: "Abandonné",
};

/** Rythme nécessaire par semaine pour un objectif quantitatif (null si non calculable). */
export function rythmeHebdo(goal: Goal, now: Date): number | null {
  if (goal.type !== "quantitatif" || goal.valeurCible === null || goal.valeurDepart === null) return null;
  const reste = goal.valeurCible - (goal.valeurActuelle ?? goal.valeurDepart);
  const jours = joursEntre(now, depuisCle(goal.echeance));
  if (jours <= 0 || reste === 0) return null;
  return reste / (jours / 7);
}

/**
 * Progression moyenne d'un ensemble d'objectifs actifs ou atteints.
 * Les objectifs sans progression calculable, en pause ou abandonnés sont ignorés.
 */
export function progressionMoyenne(goals: Goal[], stepsParObjectif: Map<string, Step[]>): number | null {
  const valeurs = goals
    .filter((g) => g.statut === "actif" || g.statut === "atteint")
    .map((g) => progressionObjectif(g, stepsParObjectif.get(g.id) ?? []))
    .filter((p): p is number => p !== null);
  if (valeurs.length === 0) return null;
  return valeurs.reduce((a, b) => a + b, 0) / valeurs.length;
}

export function grouperEtapes(steps: Step[]): Map<string, Step[]> {
  const m = new Map<string, Step[]>();
  for (const s of steps) {
    const l = m.get(s.goalId) ?? [];
    l.push(s);
    m.set(s.goalId, l);
  }
  for (const l of m.values()) l.sort((a, b) => a.ordre - b.ordre);
  return m;
}

function borner(x: number): number {
  return Math.min(1, Math.max(0, x));
}
