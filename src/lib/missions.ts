import { ajouterJours, cleJour } from "./dates";
import { estPrevu, tauxReussite } from "./habits";
import type { Day, Habit, HabitLog, Programme, Workout } from "./schemas";

/**
 * Quêtes du jour (sans XP, simple fil conducteur), missions de la semaine
 * et challenge du mois (avec XP), calculées depuis les vraies données.
 */

export function lundi(d: Date): Date {
  return ajouterJours(d, -((d.getDay() + 6) % 7));
}
export const cleSemaine = (d: Date) => cleJour(lundi(d));
export const cleMois = (d: Date) => cleJour(d).slice(0, 7);

export interface Quete {
  id: string;
  libelle: string;
  faite: boolean;
  lien?: string;
}

export function quetesDuJour(p: {
  now: Date;
  jour: Day | null;
  habits: Habit[];
  logs: HabitLog[];
  programme: Programme | null;
  workouts: Workout[];
}): Quete[] {
  const k = cleJour(p.now);
  const q: Quete[] = [{ id: "matin", libelle: "Commencer ma journée", faite: !!p.jour?.demarreLe, lien: "/" }];
  const prevues = p.habits.filter((h) => h.actif && estPrevu(h, p.now));
  if (prevues.length) {
    const faites = prevues.filter((h) => p.logs.some((l) => l.habitId === h.id && l.date === k)).length;
    q.push({ id: "habitudes", libelle: `Mes habitudes du jour (${faites}/${prevues.length})`, faite: faites === prevues.length, lien: "/habitudes/" });
  }
  const seance = p.programme?.seances.find((s) => s.jour === p.now.getDay());
  if (seance) {
    q.push({
      id: "seance",
      libelle: `Séance : ${seance.nom}`,
      faite: p.workouts.some((w) => w.date === k && w.statut === "terminee" && w.type === "muscu"),
      lien: "/sport/",
    });
  }
  q.push({ id: "soir", libelle: "Bilan du soir", faite: !!p.jour?.soir, lien: "/" });
  return q;
}

export interface Mission {
  id: string;
  libelle: string;
  actuel: number;
  cible: number;
  reussie: boolean;
}

/** Missions de la semaine en cours (lundi → dimanche). */
export function missionsSemaine(p: { now: Date; habits: Habit[]; logs: HabitLog[]; programme: Programme | null; workouts: Workout[] }): Mission[] {
  const debut = lundi(p.now);
  const fin = ajouterJours(debut, 6);
  const kd = cleJour(debut);
  const kf = cleJour(fin);
  const res: Mission[] = [];
  const nbSeances = p.programme?.seances.length ?? 0;
  if (nbSeances) {
    const faites = p.workouts.filter((w) => w.statut === "terminee" && w.type === "muscu" && w.date >= kd && w.date <= kf).length;
    res.push({ id: "seances", libelle: "Réaliser les séances prévues de la semaine", actuel: Math.min(faites, nbSeances), cible: nbSeances, reussie: faites >= nbSeances });
  }
  const actives = p.habits.filter((h) => h.actif);
  if (actives.length) {
    const taux = actives.map((h) => tauxReussite(h, p.logs, debut, fin)).filter((t): t is number => t !== null);
    // Mission jugée sur la semaine complète : on compte les jours prévus jusqu'à dimanche.
    const moy = taux.length ? taux.reduce((a, b) => a + b, 0) / taux.length : 0;
    res.push({ id: "habitudes", libelle: "Tenir 80 % de mes habitudes", actuel: Math.round(moy * 100), cible: 80, reussie: moy >= 0.8 });
  }
  return res;
}

/** Challenge du mois : 12 activités physiques terminées (muscu, course ou autre). */
export const CIBLE_CHALLENGE_MOIS = 12;
export function challengeMois(now: Date, workouts: Workout[]): Mission {
  const m = cleMois(now);
  const n = workouts.filter((w) => w.statut === "terminee" && w.date.startsWith(m)).length;
  return { id: "mois", libelle: `${CIBLE_CHALLENGE_MOIS} activités physiques ce mois-ci`, actuel: Math.min(n, CIBLE_CHALLENGE_MOIS), cible: CIBLE_CHALLENGE_MOIS, reussie: n >= CIBLE_CHALLENGE_MOIS };
}
