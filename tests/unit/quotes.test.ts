import { describe, expect, it } from "vitest";
import { CITATIONS_INTEGREES, citationDuJour, remplirCitation } from "@/lib/quotes";
import { CATEGORIES_CITATION } from "@/lib/schemas";

const ctx = { jours: 26, annee: 2027, progression: 0.4 };

describe("phrases du jour", () => {
  it("couvre les 8 thèmes demandés", () => {
    for (const c of CATEGORIES_CITATION) expect(CITATIONS_INTEGREES.some((q) => q.categorie === c)).toBe(true);
  });
  it("même phrase toute la journée", () => {
    const a = citationDuJour(new Date(2027, 4, 10, 7), CITATIONS_INTEGREES, ctx);
    const b = citationDuJour(new Date(2027, 4, 10, 23), CITATIONS_INTEGREES, ctx);
    expect(a?.id).toBe(b?.id);
  });
  it("aucune répétition avant d'avoir tout vu", () => {
    const vus = new Set<string>();
    for (let i = 0; i < CITATIONS_INTEGREES.length; i++) {
      vus.add(citationDuJour(new Date(2027, 0, 1 + i), CITATIONS_INTEGREES, ctx)!.id);
    }
    expect(vus.size).toBe(CITATIONS_INTEGREES.length);
  });
  it("ignore les phrases de progression quand il n'y a pas de progression", () => {
    const ids = new Set<string>();
    for (let i = 0; i < 200; i++) ids.add(citationDuJour(new Date(2027, 0, 1 + i), CITATIONS_INTEGREES, { ...ctx, progression: null })!.id);
    for (const id of ids) {
      const c = CITATIONS_INTEGREES.find((q) => q.id === id)!;
      expect(c.texte.includes("{progression}")).toBe(false);
    }
  });
  it("remplit les variables avec la progression réelle", () => {
    expect(remplirCitation("Plus que {jours} jours, {progression} en {annee}", ctx)).toBe("Plus que 26 jours, 40 % en 2027");
  });
  it("liste vide : aucune phrase", () => {
    expect(citationDuJour(new Date(), [], ctx)).toBeNull();
  });
});
