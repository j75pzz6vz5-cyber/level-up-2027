import { describe, expect, it } from "vitest";
import { BAREME_DEFAUT, deciderGain, fusionnerBareme, niveauDepuisXp, totaux, xpPourPasser } from "@/lib/xp";
import type { XpEvent } from "@/lib/schemas";

const ev = (o: Partial<XpEvent>): XpEvent => ({
  id: "habitude:a", type: "habitude", sourceId: "a", domaine: "habitudes", montant: 10, libelle: "", jour: "2027-01-01",
  plafonne: false, statut: "acquis", createdAt: "", updatedAt: "", ...o,
});

describe("niveaux", () => {
  it("seuils : 100 XP pour passer niveau 2, 283 de plus pour le 3", () => {
    expect(xpPourPasser(1)).toBe(100);
    expect(xpPourPasser(2)).toBe(283);
    expect(niveauDepuisXp(0).niveau).toBe(1);
    expect(niveauDepuisXp(99).niveau).toBe(1);
    expect(niveauDepuisXp(100).niveau).toBe(2);
    expect(niveauDepuisXp(383).niveau).toBe(3);
    expect(niveauDepuisXp(150)).toMatchObject({ xpDansNiveau: 50, xpPourNiveauSuivant: 283 });
  });
  it("totaux : les gains annulés ne comptent pas, le domaine suit le général", () => {
    const t = totaux([ev({}), ev({ id: "x", domaine: "sport", montant: 50 }), ev({ id: "y", montant: 10, statut: "annule" })]);
    expect(t.total).toBe(60);
    expect(t.parDomaine.sport).toBe(50);
    expect(t.parDomaine.habitudes).toBe(10);
  });
});

describe("anti-abus", () => {
  const base = { type: "habitude" as const, jour: "2027-01-01", bareme: BAREME_DEFAUT };
  it("double validation = une seule fois", () => {
    expect(deciderGain({ ...base, sourceId: "a", existants: [ev({})] })).toEqual({ action: "ignorer", raison: "deja_acquis" });
  });
  it("re-valider après annulation redonne l'XP", () => {
    expect(deciderGain({ ...base, sourceId: "a", existants: [ev({ statut: "annule" })] })).toMatchObject({ action: "enregistrer", montant: 10 });
  });
  it("plafond quotidien : au-delà, 0 XP", () => {
    const dix = Array.from({ length: 10 }, (_, i) => ev({ id: `habitude:${i}`, sourceId: String(i) }));
    expect(deciderGain({ ...base, sourceId: "z", existants: dix })).toEqual({ action: "enregistrer", montant: 0, plafonne: true });
    expect(deciderGain({ ...base, sourceId: "z", jour: "2027-01-02", existants: [] })).toMatchObject({ montant: 10 });
  });
  it("barème configurable, valeurs invalides ignorées", () => {
    const b = fusionnerBareme({ seance: { xp: 80 }, course: { xp: -5 }, habitude: { plafondJour: null } });
    expect(b.seance.xp).toBe(80);
    expect(b.course.xp).toBe(40);
    expect(b.habitude.plafondJour).toBeNull();
    expect(BAREME_DEFAUT.seance.xp).toBe(50);
  });
});
