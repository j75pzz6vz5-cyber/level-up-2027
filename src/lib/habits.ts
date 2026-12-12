import { ajouterJours, cleJour, depuisCle } from "./dates";
import type { Habit, HabitLog } from "./schemas";

/**
 * Habitudes : une habitude est « prévue » certains jours de la semaine.
 * - fait : réussi ;
 * - repos : jour de repos assumé → ni réussi ni échec, ne casse jamais la série ;
 * - jour non prévu : ignoré ;
 * - aujourd'hui pas encore fait : ne casse pas encore la série.
 */
export const estPrevu = (h: Habit, date: Date) => h.jours.includes(date.getDay());

export function serieActuelle(h: Habit, logs: HabitLog[], now: Date, max = 730): number {
  const parDate = new Map(logs.filter((l) => l.habitId === h.id).map((l) => [l.date, l.statut]));
  let serie = 0;
  for (let i = 0; i < max; i++) {
    const d = ajouterJours(now, -i);
    const k = cleJour(d);
    const st = parDate.get(k);
    if (st === "fait") {
      serie++;
      continue;
    }
    if (st === "repos" || !estPrevu(h, d)) continue;
    if (i === 0) continue; // aujourd'hui : il reste du temps
    break;
  }
  return serie;
}

export function meilleureSerie(h: Habit, logs: HabitLog[], now: Date): number {
  const mes = logs.filter((l) => l.habitId === h.id);
  if (!mes.length) return 0;
  const parDate = new Map(mes.map((l) => [l.date, l.statut]));
  const debut = depuisCle([...parDate.keys()].sort()[0]);
  let best = 0;
  let cur = 0;
  for (let d = debut; d <= now; d = ajouterJours(d, 1)) {
    const st = parDate.get(cleJour(d));
    if (st === "fait") best = Math.max(best, ++cur);
    else if (st === "repos" || !estPrevu(h, d)) continue;
    else if (cleJour(d) !== cleJour(now)) cur = 0;
  }
  return best;
}

/** Taux de réussite sur les jours prévus (hors repos) entre deux dates incluses. */
export function tauxReussite(h: Habit, logs: HabitLog[], debut: Date, fin: Date): number | null {
  const parDate = new Map(logs.filter((l) => l.habitId === h.id).map((l) => [l.date, l.statut]));
  let prevus = 0;
  let faits = 0;
  for (let d = debut; d <= fin; d = ajouterJours(d, 1)) {
    const st = parDate.get(cleJour(d));
    if (st === "fait") {
      faits++;
      prevus++;
    } else if (st !== "repos" && estPrevu(h, d)) prevus++;
  }
  return prevus ? faits / prevus : null;
}

export const NOMS_JOURS_COURTS = ["Dim", "Lun", "Mar", "Mer", "Jeu", "Ven", "Sam"];
export const ORDRE_SEMAINE = [1, 2, 3, 4, 5, 6, 0];

export function libelleJours(jours: number[]): string {
  if (jours.length === 7) return "Tous les jours";
  if (jours.length === 5 && [1, 2, 3, 4, 5].every((j) => jours.includes(j))) return "En semaine";
  return ORDRE_SEMAINE.filter((j) => jours.includes(j)).map((j) => NOMS_JOURS_COURTS[j]).join(", ");
}
