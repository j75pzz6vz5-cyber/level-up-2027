import type { DomaineXp, TypeXp, XpEvent } from "./schemas";

/**
 * Moteur d'XP (fonctions pures, testées). Sobre et anti-abus :
 * - XP seulement pour une action réellement enregistrée ;
 * - une même action (type + sourceId) ne rapporte qu'une fois ;
 * - plafond quotidien par type ;
 * - une annulation retire l'XP ;
 * - changer le barème ne modifie pas l'XP déjà gagnée (le montant est figé dans l'événement).
 */

export interface RegleXp {
  xp: number;
  /** Nombre maximal de gains de ce type par jour (null = sans limite). */
  plafondJour: number | null;
  libelle: string;
}
export type Bareme = Record<TypeXp, RegleXp>;

export const BAREME_DEFAUT: Bareme = {
  seance: { xp: 50, plafondJour: 2, libelle: "Séance de sport" },
  course: { xp: 40, plafondJour: 2, libelle: "Course" },
  habitude: { xp: 10, plafondJour: 10, libelle: "Habitude accomplie" },
  business: { xp: 30, plafondJour: 3, libelle: "Travail sur l'entreprise" },
  epargne: { xp: 25, plafondJour: 1, libelle: "Épargne mensuelle réalisée" },
  etape: { xp: 20, plafondJour: 5, libelle: "Étape d'objectif atteinte" },
  challenge_hebdo: { xp: 100, plafondJour: null, libelle: "Mission hebdomadaire réussie" },
  challenge_mensuel: { xp: 150, plafondJour: null, libelle: "Challenge mensuel réussi" },
  objectif_important: { xp: 150, plafondJour: null, libelle: "Objectif important atteint" },
};

export function fusionnerBareme(perso: Partial<Record<TypeXp, Partial<RegleXp>>> | null | undefined): Bareme {
  const b = structuredClone(BAREME_DEFAUT);
  if (!perso) return b;
  for (const [k, v] of Object.entries(perso) as [TypeXp, Partial<RegleXp>][]) {
    if (!(k in b) || !v) continue;
    if (typeof v.xp === "number" && Number.isFinite(v.xp) && v.xp >= 0) b[k].xp = Math.round(v.xp);
    if (v.plafondJour === null || (typeof v.plafondJour === "number" && v.plafondJour >= 0)) b[k].plafondJour = v.plafondJour ?? null;
  }
  return b;
}

export const idXp = (type: TypeXp, sourceId: string) => `${type}:${sourceId}`;

export type DecisionGain =
  | { action: "ignorer"; raison: "deja_acquis" }
  | { action: "enregistrer"; montant: number; plafonne: boolean };

/**
 * Décide ce qu'un nouveau gain rapporte, au vu des événements déjà enregistrés.
 * `existants` : tous les événements du même type pour le même jour + l'éventuel événement de même id.
 */
export function deciderGain(params: {
  type: TypeXp;
  sourceId: string;
  jour: string;
  bareme: Bareme;
  existants: XpEvent[];
}): DecisionGain {
  const { type, sourceId, jour, bareme, existants } = params;
  const id = idXp(type, sourceId);
  const meme = existants.find((e) => e.id === id);
  if (meme && meme.statut === "acquis") return { action: "ignorer", raison: "deja_acquis" };
  const regle = bareme[type];
  const duJour = existants.filter((e) => e.type === type && e.jour === jour && e.statut === "acquis" && e.montant > 0 && e.id !== id);
  const plafonne = regle.plafondJour !== null && duJour.length >= regle.plafondJour;
  return { action: "enregistrer", montant: plafonne ? 0 : regle.xp, plafonne };
}

// ── Niveaux ──────────────────────────────────────────────────────────────────

/** XP nécessaire pour passer du niveau n au niveau n+1. */
export const xpPourPasser = (n: number) => Math.round(100 * Math.pow(n, 1.5));

export interface Niveau {
  niveau: number;
  xpTotal: number;
  xpDansNiveau: number;
  xpPourNiveauSuivant: number;
  progression: number;
}

export function niveauDepuisXp(xpTotal: number): Niveau {
  const total = Math.max(0, Math.floor(xpTotal));
  let n = 1;
  let reste = total;
  while (reste >= xpPourPasser(n)) {
    reste -= xpPourPasser(n);
    n++;
  }
  const besoin = xpPourPasser(n);
  return { niveau: n, xpTotal: total, xpDansNiveau: reste, xpPourNiveauSuivant: besoin, progression: reste / besoin };
}

export function totaux(events: XpEvent[]): { total: number; parDomaine: Record<DomaineXp, number> } {
  const parDomaine = { sport: 0, business: 0, finances: 0, style: 0, vie: 0, habitudes: 0 } as Record<DomaineXp, number>;
  let total = 0;
  for (const e of events) {
    if (e.statut !== "acquis") continue;
    total += e.montant;
    parDomaine[e.domaine] += e.montant;
  }
  return { total, parDomaine };
}

export const LIBELLE_DOMAINE: Record<DomaineXp, string> = {
  sport: "Sport",
  business: "Business",
  finances: "Finances",
  style: "Style",
  vie: "Vie perso",
  habitudes: "Habitudes",
};

/** Domaine d'XP correspondant à un domaine d'objectifs. */
export function domaineXpDeObjectif(domainId: string): DomaineXp {
  if (domainId === "sport" || domainId === "business" || domainId === "style" || domainId === "vie") return domainId;
  return "vie";
}
