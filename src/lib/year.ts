import { joursDansAnnee, joursEntre } from "./dates";

/**
 * Compteur annuel de « Mon Jour ».
 * - avant l'année cible : jours restants avant le 1er janvier ;
 * - pendant : jours restants jusqu'au 31 décembre INCLUS
 *   (1er janvier = 365, 31 décembre = 1) et % de l'année écoulée ;
 * - après : l'année est terminée, on propose d'en préparer une nouvelle.
 */
export type PhaseAnnee = "avant" | "pendant" | "apres";

export interface CompteurAnnee {
  phase: PhaseAnnee;
  annee: number;
  /** avant : jours avant le 1er janvier. pendant : jours restants (aujourd'hui inclus). après : 0. */
  jours: number;
  /** Part de l'année écoulée, de 0 à 1 (0 avant, 1 après). */
  progression: number;
  /** Jour de l'année (1 = 1er janvier), seulement pendant l'année. */
  jourDeLAnnee: number | null;
  totalJours: number;
}

export function compteurAnnee(now: Date, annee = 2027): CompteurAnnee {
  const total = joursDansAnnee(annee);
  const debut = new Date(annee, 0, 1);
  const fin = new Date(annee, 11, 31);

  const avantDebut = joursEntre(now, debut);
  if (avantDebut > 0) {
    return { phase: "avant", annee, jours: avantDebut, progression: 0, jourDeLAnnee: null, totalJours: total };
  }

  const restants = joursEntre(now, fin) + 1;
  if (restants <= 0) {
    return { phase: "apres", annee, jours: 0, progression: 1, jourDeLAnnee: null, totalJours: total };
  }

  const jourDeLAnnee = total - restants + 1;
  return {
    phase: "pendant",
    annee,
    jours: restants,
    progression: (jourDeLAnnee - 1) / total,
    jourDeLAnnee,
    totalJours: total,
  };
}

/** Texte court pour l'en-tête, ex. « 26 jours avant 2027 ». */
export function libelleCompteur(c: CompteurAnnee): string {
  const s = (n: number) => (n > 1 ? "s" : "");
  switch (c.phase) {
    case "avant":
      return `${c.jours} jour${s(c.jours)} avant ${c.annee}`;
    case "pendant":
      return `${c.jours} jour${s(c.jours)} restant${s(c.jours)} en ${c.annee}`;
    case "apres":
      return `${c.annee} est terminée`;
  }
}
