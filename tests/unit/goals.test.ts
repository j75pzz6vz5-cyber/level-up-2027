import { describe, expect, it } from "vitest";
import { etatObjectif, progressionMoyenne, progressionObjectif, rythmeHebdo, grouperEtapes } from "@/lib/goals";
import type { Goal, Step } from "@/lib/schemas";

const base: Goal = {
  id: "g1", domainId: "sport", titre: "Test", description: "", type: "jalons", unite: "",
  valeurDepart: null, valeurCible: null, valeurActuelle: null,
  dateDebut: "2027-01-01", echeance: "2027-12-31", statut: "actif", importance: 1, ordre: 0,
  createdAt: "2027-01-01T00:00:00Z", updatedAt: "2027-01-01T00:00:00Z",
};
const etape = (fait: boolean, i: number): Step => ({
  id: `s${i}`, goalId: "g1", titre: `É${i}`, fait, faitLe: null, ordre: i,
  createdAt: "2027-01-01T00:00:00Z", updatedAt: "2027-01-01T00:00:00Z",
});

describe("progression d'un objectif", () => {
  it("jalons : étapes cochées / total", () => {
    expect(progressionObjectif(base, [etape(true, 1), etape(false, 2), etape(true, 3), etape(false, 4)])).toBe(0.5);
  });
  it("jalons sans étape : non calculable", () => {
    expect(progressionObjectif(base, [])).toBeNull();
  });
  it("quantitatif croissant (CA 0 → 1000 €, 250 € encaissés)", () => {
    const g = { ...base, type: "quantitatif" as const, valeurDepart: 0, valeurCible: 1000, valeurActuelle: 250 };
    expect(progressionObjectif(g, [])).toBe(0.25);
  });
  it("quantitatif décroissant (poids 78 → 70 kg, actuel 74)", () => {
    const g = { ...base, type: "quantitatif" as const, valeurDepart: 78, valeurCible: 70, valeurActuelle: 74 };
    expect(progressionObjectif(g, [])).toBe(0.5);
  });
  it("borné entre 0 et 1", () => {
    const g = { ...base, type: "quantitatif" as const, valeurDepart: 78, valeurCible: 70, valeurActuelle: 80 };
    expect(progressionObjectif(g, [])).toBe(0);
    expect(progressionObjectif({ ...g, valeurActuelle: 65 }, [])).toBe(1);
  });
  it("départ manquant (poids non renseigné) : à compléter", () => {
    const g = { ...base, type: "quantitatif" as const, valeurCible: 70 };
    expect(progressionObjectif(g, [])).toBeNull();
    expect(etatObjectif(g, [], new Date(2027, 2, 1))).toBe("a_completer");
  });
  it("cible = départ", () => {
    const g = { ...base, type: "quantitatif" as const, valeurDepart: 70, valeurCible: 70, valeurActuelle: 70 };
    expect(progressionObjectif(g, [])).toBe(1);
  });
  it("statut atteint = 100 %", () => {
    expect(progressionObjectif({ ...base, statut: "atteint" }, [])).toBe(1);
  });
});

describe("état et rythme", () => {
  const g = { ...base, type: "quantitatif" as const, valeurDepart: 0, valeurCible: 1000, valeurActuelle: 100 };
  it("en retard à mi-année avec 10 %", () => {
    expect(etatObjectif(g, [], new Date(2027, 6, 1))).toBe("en_retard");
  });
  it("en avance avec 80 % à mi-année", () => {
    expect(etatObjectif({ ...g, valeurActuelle: 800 }, [], new Date(2027, 6, 1))).toBe("en_avance");
  });
  it("échéance dépassée", () => {
    expect(etatObjectif(g, [], new Date(2028, 0, 2))).toBe("echeance_depassee");
  });
  it("échéance aujourd'hui : pas encore dépassée", () => {
    expect(etatObjectif(g, [], new Date(2027, 11, 31, 20))).not.toBe("echeance_depassee");
  });
  it("rythme hebdo nécessaire", () => {
    const r = rythmeHebdo(g, new Date(2027, 11, 3));
    expect(r).toBeCloseTo(900 / 4, 5);
  });
  it("progression moyenne ignore les objectifs non calculables et en pause", () => {
    const a = { ...g, id: "a", valeurActuelle: 500 };
    const b = { ...base, id: "b" };
    const c = { ...g, id: "c", statut: "en_pause" as const, valeurActuelle: 0 };
    expect(progressionMoyenne([a, b, c], grouperEtapes([]))).toBe(0.5);
  });
});
