import { meilleureSerie } from "./habits";
import type { Day, Goal, Habit, HabitLog, Workout, XpEvent } from "./schemas";
import { niveauDepuisXp, totaux } from "./xp";

/** Badges déclaratifs, recalculés depuis les données (rien à stocker, rien à tricher). */
export interface Badge {
  id: string;
  nom: string;
  condition: string;
  obtenu: boolean;
}

export function calculerBadges(d: { now: Date; workouts: Workout[]; habits: Habit[]; logs: HabitLog[]; goals: Goal[]; days: Day[]; xp: XpEvent[] }): Badge[] {
  const faites = d.workouts.filter((w) => w.statut === "terminee");
  const muscu = faites.filter((w) => w.type === "muscu").length;
  const plusLongue = Math.max(0, ...faites.filter((w) => w.type === "course").map((w) => w.distanceKm ?? 0));
  const serieMax = Math.max(0, ...d.habits.map((h) => meilleureSerie(h, d.logs, d.now)));
  const bilans = d.days.filter((j) => j.soir).length;
  const niveau = niveauDepuisXp(totaux(d.xp).total).niveau;
  const B = (id: string, nom: string, condition: string, obtenu: boolean): Badge => ({ id, nom, condition, obtenu });
  return [
    B("premiere_seance", "Premier pas", "Terminer ta première séance de musculation", muscu >= 1),
    B("dix_seances", "Régulier", "Terminer 10 séances de musculation", muscu >= 10),
    B("cinquante_seances", "Infatigable", "Terminer 50 séances de musculation", muscu >= 50),
    B("5km", "5 km", "Courir 5 km", plusLongue >= 5),
    B("10km", "10 km", "Courir 10 km", plusLongue >= 10),
    B("15km", "Trail 15 km", "Courir 15 km", plusLongue >= 15),
    B("serie7", "Une semaine solide", "7 jours de série sur une habitude", serieMax >= 7),
    B("serie30", "Un mois solide", "30 jours de série sur une habitude", serieMax >= 30),
    B("bilan1", "Introspection", "Faire ton premier bilan du soir", bilans >= 1),
    B("bilan30", "Lucidité", "Faire 30 bilans du soir", bilans >= 30),
    B("objectif", "Objectif atteint", "Atteindre un objectif", d.goals.some((g) => g.statut === "atteint")),
    B("niveau5", "Niveau 5", "Atteindre le niveau 5", niveau >= 5),
    B("niveau10", "Niveau 10", "Atteindre le niveau 10", niveau >= 10),
  ];
}
