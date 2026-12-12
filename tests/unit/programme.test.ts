import { describe, expect, it } from "vitest";
import { EXERCICES, GROUPES, estFaisable, exerciceParId } from "@/lib/exercices";
import { adapterAuMateriel, conseilProgression, dureeEstimee, exercicesImpossibles, genererProgramme } from "@/lib/programme";
import { allure, planTrail } from "@/lib/course";
import type { ParamsProgramme } from "@/lib/schemas";

let n = 0;
const id = () => `s${n++}`;
const tout = new Set(["halteres", "banc", "chaise_romaine", "tapis"]);
const p: ParamsProgramme = { niveau: "debutant", objectif: "muscle", jours: [1, 3, 5], dureeMax: 60 };

describe("bibliothèque", () => {
  it("chaque groupe a au moins une variante sans matériel", () => {
    for (const g of GROUPES) expect(EXERCICES.some((e) => e.groupe === g && e.materiel.length === 0)).toBe(true);
  });
});

describe("générateur", () => {
  it("3 jours = 3 full body, durée respectée, uniquement le matériel actif", () => {
    const s = genererProgramme(p, tout, id);
    expect(s).toHaveLength(3);
    for (const x of s) {
      expect(x.nom).toMatch(/Full body/);
      expect(dureeEstimee(x.exercices)).toBeLessThanOrEqual(60);
      expect(x.exercices.length).toBeGreaterThanOrEqual(3);
      for (const e of x.exercices) expect(estFaisable(exerciceParId.get(e.exerciceId)!, tout)).toBe(true);
    }
  });
  it("4 jours = haut / bas, 5 jours = push / pull / jambes", () => {
    expect(genererProgramme({ ...p, jours: [1, 2, 4, 5] }, tout, id).map((s) => s.nom)).toEqual(["Haut du corps", "Bas du corps et gainage", "Haut du corps (bis)", "Bas du corps et gainage (bis)"]);
    expect(genererProgramme({ ...p, jours: [1, 2, 3, 4, 5] }, tout, id)[2].nom).toMatch(/Jambes/);
  });
  it("sans aucun matériel : programme au poids du corps", () => {
    const s = genererProgramme(p, new Set(), id);
    expect(s[0].exercices.length).toBeGreaterThan(3);
    for (const e of s[0].exercices) expect(exerciceParId.get(e.exerciceId)!.materiel).toEqual([]);
  });
  it("durée max courte : moins d'exercices ou de séries", () => {
    const s = genererProgramme({ ...p, dureeMax: 25 }, tout, id);
    for (const x of s) expect(dureeEstimee(x.exercices)).toBeLessThanOrEqual(25);
  });
});

describe("désactiver un équipement", () => {
  it("désactiver les haltères remplace tous les exercices concernés", () => {
    const s = genererProgramme(p, tout, id);
    const sans = new Set(["banc", "chaise_romaine", "tapis"]);
    expect(exercicesImpossibles(s, sans).length).toBeGreaterThan(0);
    const r = adapterAuMateriel(s, sans);
    expect(exercicesImpossibles(r.seances, sans)).toEqual([]);
    expect(r.changements.length).toBeGreaterThan(0);
    for (const x of r.seances) expect(new Set(x.exercices.map((e) => e.exerciceId)).size).toBe(x.exercices.length);
  });
});

describe("progression prudente", () => {
  const ok = { reps: 12, charge: 10, rpe: 7, fait: true };
  it("propose une hausse seulement si tout est réussi, RPE ≤ 8", () => {
    expect(conseilProgression("8-12", [ok, ok, ok], false, false).type).toBe("augmenter");
    expect(conseilProgression("8-12", [ok, ok, { ...ok, reps: 9 }], false, false).type).toBe("maintenir");
    expect(conseilProgression("8-12", [ok, ok, { ...ok, rpe: 9 }], false, false).type).toBe("maintenir");
    expect(conseilProgression("8-12", [ok, ok, ok], true, false).type).toBe("maintenir");
    expect(conseilProgression("8-12", [ok, ok, { ...ok, rpe: 9 }], false, false, 1).type).toBe("alleger");
    expect(conseilProgression("8-12", [ok], false, true).type).toBe("alleger");
  });
});

describe("course", () => {
  it("allure", () => {
    expect(allure(30, 5)).toBe("6:00 /km");
    expect(allure(0, 5)).toBeNull();
  });
  it("plan trail : +10 % max, semaine allégée toutes les 4, finit à 15 km", () => {
    const plan = planTrail(4);
    expect(plan.at(-1)!.sortieLongueKm).toBe(15);
    for (let i = 1; i < plan.length; i++) {
      const prev = plan.filter((s, j) => j < i && !s.allegee).at(-1)!;
      if (!plan[i].allegee) expect(plan[i].sortieLongueKm).toBeLessThanOrEqual(Math.max(prev.sortieLongueKm * 1.1, prev.sortieLongueKm + 0.5) + 0.5);
    }
    expect(plan.filter((s) => s.allegee).every((s) => s.numero % 4 === 0)).toBe(true);
  });
});

describe("choix des exercices", () => {
  it("avec des haltères, pas d'exercice au poids du corps hors abdos", () => {
    const s = genererProgramme({ ...p, niveau: "intermediaire" }, tout, id);
    for (const x of s) for (const e of x.exercices) {
      const ex = exerciceParId.get(e.exerciceId)!;
      if (ex.groupe !== "abdominaux") expect(ex.materiel.length).toBeGreaterThan(0);
    }
  });
});
