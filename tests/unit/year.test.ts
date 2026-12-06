import { describe, expect, it } from "vitest";
import { compteurAnnee, libelleCompteur } from "@/lib/year";

const d = (a: number, m: number, j: number, h = 12) => new Date(a, m - 1, j, h);

describe("compteur annuel", () => {
  it("avant 2027 : jours avant le 1er janvier", () => {
    const c = compteurAnnee(d(2026, 12, 6));
    expect(c.phase).toBe("avant");
    expect(c.jours).toBe(26);
    expect(c.progression).toBe(0);
    expect(libelleCompteur(c)).toBe("26 jours avant 2027");
  });

  it("le 31 décembre 2026 : 1 jour avant", () => {
    expect(compteurAnnee(d(2026, 12, 31, 23)).jours).toBe(1);
    expect(libelleCompteur(compteurAnnee(d(2026, 12, 31)))).toBe("1 jour avant 2027");
  });

  it("le 1er janvier 2027 à minuit : 365 jours restants (31/12 inclus)", () => {
    const c = compteurAnnee(new Date(2027, 0, 1, 0, 0, 0));
    expect(c.phase).toBe("pendant");
    expect(c.jours).toBe(365);
    expect(c.jourDeLAnnee).toBe(1);
    expect(c.progression).toBe(0);
  });

  it("le 31 décembre 2027 : 1 jour restant", () => {
    const c = compteurAnnee(d(2027, 12, 31, 23));
    expect(c.jours).toBe(1);
    expect(c.jourDeLAnnee).toBe(365);
    expect(c.progression).toBeCloseTo(364 / 365);
  });

  it("passage à l'heure d'été (28 mars 2027) sans décalage", () => {
    expect(compteurAnnee(d(2027, 3, 28, 1)).jours).toBe(compteurAnnee(d(2027, 3, 28, 23)).jours);
    expect(compteurAnnee(d(2027, 3, 29)).jours).toBe(compteurAnnee(d(2027, 3, 28)).jours - 1);
  });

  it("après 2027 : année terminée", () => {
    const c = compteurAnnee(d(2028, 1, 1, 0));
    expect(c.phase).toBe("apres");
    expect(c.progression).toBe(1);
    expect(libelleCompteur(c)).toBe("2027 est terminée");
  });

  it("une nouvelle année cible fonctionne (année bissextile 2028)", () => {
    const c = compteurAnnee(d(2028, 1, 1), 2028);
    expect(c.jours).toBe(366);
    expect(c.totalJours).toBe(366);
  });
});
