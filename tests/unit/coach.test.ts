import { describe, expect, it } from "vitest";
import { alertes, suggestions } from "@/lib/coach";
import type { Goal } from "@/lib/schemas";

const g = (o: Partial<Goal>): Goal => ({
  id: "g", domainId: "sport", titre: "Obj", description: "", type: "jalons", unite: "",
  valeurDepart: null, valeurCible: null, valeurActuelle: null, dateDebut: "2027-01-01", echeance: "2027-12-31",
  statut: "actif", importance: 1, ordre: 0, createdAt: "", updatedAt: "", ...o,
});
const base = { steps: new Map(), jour: null, dernierExport: null, initialiseLe: "2027-01-01T08:00:00.000Z" };

describe("coach local", () => {
  it("alerte si le point de départ manque", () => {
    const a = alertes({ ...base, now: new Date(2027, 0, 2), goals: [g({ type: "quantitatif", valeurCible: 70 })] });
    expect(a.map((x) => x.id)).toContain("depart-g");
  });
  it("alerte sauvegarde après 3 jours sans export, pas avant", () => {
    expect(alertes({ ...base, now: new Date(2027, 0, 2), goals: [] })).toHaveLength(0);
    expect(alertes({ ...base, now: new Date(2027, 0, 5), goals: [] }).map((x) => x.id)).toContain("sauvegarde");
  });
  it("alerte échéance dépassée", () => {
    const a = alertes({ ...base, dernierExport: "2028-01-01T00:00:00Z", now: new Date(2028, 0, 3), goals: [g({})] });
    expect(a[0].ton).toBe("danger");
  });
  it("suggère le rituel du matin puis celui du soir", () => {
    expect(suggestions({ ...base, now: new Date(2027, 0, 2, 8), goals: [] }).map((x) => x.id)).toEqual(["matin"]);
    expect(suggestions({ ...base, now: new Date(2027, 0, 2, 20), goals: [] }).map((x) => x.id)).toEqual(["soir"]);
  });
  it("suggère de découper un objectif sans étapes, et le rythme d'un objectif en retard", () => {
    const s = suggestions({
      ...base,
      now: new Date(2027, 6, 1, 12),
      goals: [g({ id: "a" }), g({ id: "b", type: "quantitatif", valeurDepart: 0, valeurCible: 1000, valeurActuelle: 0, unite: "€" })],
    });
    expect(s.map((x) => x.id)).toEqual(expect.arrayContaining(["etapes-a", "retard-b"]));
    expect(s.find((x) => x.id === "retard-b")?.texte).toMatch(/€ par semaine/);
  });
});
