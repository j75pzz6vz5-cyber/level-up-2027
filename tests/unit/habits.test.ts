import { describe, expect, it } from "vitest";
import { meilleureSerie, serieActuelle, tauxReussite } from "@/lib/habits";
import type { Habit, HabitLog } from "@/lib/schemas";

const h: Habit = { id: "h", nom: "Lire", domaine: "habitudes", jours: [1, 2, 3, 4, 5], actif: true, ordre: 0, createdAt: "2027-01-01T00:00:00Z", updatedAt: "" };
const log = (date: string, statut: "fait" | "repos" = "fait"): HabitLog => ({ id: `h:${date}`, habitId: "h", date, statut, updatedAt: "" });
// janvier 2027 : le 4 est un lundi
describe("séries d'habitudes", () => {
  it("le week-end non prévu ne casse pas la série", () => {
    const logs = ["2027-01-07", "2027-01-08", "2027-01-11"].map((d) => log(d));
    expect(serieActuelle(h, logs, new Date(2027, 0, 11, 20))).toBe(3);
  });
  it("aujourd'hui pas encore fait ne casse pas la série", () => {
    const logs = ["2027-01-07", "2027-01-08"].map((d) => log(d));
    expect(serieActuelle(h, logs, new Date(2027, 0, 11, 9))).toBe(2);
  });
  it("un jour de repos n'est jamais un échec", () => {
    const logs = [log("2027-01-05"), log("2027-01-06", "repos"), log("2027-01-07")];
    expect(serieActuelle(h, logs, new Date(2027, 0, 7, 20))).toBe(2);
  });
  it("un jour prévu manqué casse la série", () => {
    const logs = [log("2027-01-05"), log("2027-01-07")];
    expect(serieActuelle(h, logs, new Date(2027, 0, 7, 20))).toBe(1);
    expect(meilleureSerie(h, [log("2027-01-04"), log("2027-01-05"), log("2027-01-07")], new Date(2027, 0, 8))).toBe(2);
  });
  it("taux de réussite hors repos", () => {
    const logs = [log("2027-01-04"), log("2027-01-05", "repos"), log("2027-01-06")];
    expect(tauxReussite(h, logs, new Date(2027, 0, 4), new Date(2027, 0, 10))).toBe(2 / 4);
  });
});
