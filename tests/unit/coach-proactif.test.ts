import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import { repondreCoach } from "@/lib/actions-coach";
import { type DonneesCoach, bilan, filtrer, lecture, periode, propositions } from "@/lib/coach-proactif";
import { LevelUpDB } from "@/lib/db";
import type { Workout } from "@/lib/schemas";

const now = new Date(2027, 2, 24, 12); // mercredi 24 mars 2027
const t0 = "2027-01-01T00:00:00.000Z";
const w = (x: Partial<Workout>): Workout => ({
  id: Math.random().toString(36), date: "2027-03-01", type: "activite", nom: "", seanceProgrammeId: null, exercices: [], dureeMin: 60,
  distanceKm: null, sansArret: false, activite: "paddle", fatigue: false, douleur: false, commentaire: "", statut: "terminee", createdAt: t0, updatedAt: t0, ...x,
});
const vide: DonneesCoach = { now, workouts: [], goals: [], alertes: [], budgets: [], epargnes: [], versements: [], achats: [], vie: [], prospects: [], devis: [], contenus: [] };

describe("coach proactif", () => {
  it("propose une activité délaissée depuis 14 jours, avec la raison", () => {
    const p = propositions({ ...vide, workouts: [w({ date: "2027-03-01" })] });
    const a = p.find((x) => x.id === "activite:paddle")!;
    expect(a.raison).toMatch(/23 jours/);
    expect(a.jamais).toMatch(/plus faire de paddle/);
  });
  it("ne propose rien d'une activité récente", () => {
    expect(propositions({ ...vide, workouts: [w({ date: "2027-03-20" })] }).some((x) => x.id === "activite:paddle")).toBe(false);
  });
  it("épargne du mois en retard (à partir du 20)", () => {
    const e = { id: "e", nom: "NY", budgetTotal: 1000, montantInitial: 0, epargneMensuellePrevue: 20000, dateLimite: null, goalId: null, statut: "actif" as const, createdAt: t0, updatedAt: t0 };
    expect(propositions({ ...vide, epargnes: [e] })[0].texte).toMatch(/Il manque 200/);
  });
  it("réponses mémorisées : jamais, pas cette semaine, plus tard, oui", async () => {
    const ps = propositions({ ...vide, workouts: [w({})] }).filter((p) => p.id.startsWith("activite"));
    const db = new LevelUpDB("coach-1");
    await db.open();
    await repondreCoach(db, "activite:paddle", "pas_cette_semaine", now);
    let r = await db.coach.toArray();
    expect(filtrer(ps, r, now)).toHaveLength(0);
    expect(filtrer(ps, r, new Date(2027, 2, 28))).toHaveLength(0); // dimanche
    expect(filtrer(ps, r, new Date(2027, 2, 29))).toHaveLength(1); // lundi suivant
    await repondreCoach(db, "activite:paddle", "plus_tard", now);
    r = await db.coach.toArray();
    expect(filtrer(ps, r, new Date(2027, 2, 26))).toHaveLength(0);
    expect(filtrer(ps, r, new Date(2027, 2, 27))).toHaveLength(1);
    await repondreCoach(db, "activite:paddle", "oui", now);
    r = await db.coach.toArray();
    expect(filtrer(ps, r, now)).toHaveLength(0);
    expect(filtrer(ps, r, new Date(2027, 2, 25))).toHaveLength(1);
    await repondreCoach(db, "activite:paddle", "jamais", now);
    r = await db.coach.toArray();
    expect(filtrer(ps, r, new Date(2028, 0, 1))).toHaveLength(0);
  });
});

describe("bilans", () => {
  it("périodes", () => {
    expect(periode("semaine", now)).toMatchObject({ debut: "2027-03-22", fin: "2027-03-28" });
    expect(periode("mois", now, -1)).toMatchObject({ debut: "2027-02-01", fin: "2027-02-28" });
    expect(periode("annee", now)).toMatchObject({ debut: "2027-01-01", fin: "2027-12-31" });
  });
  it("chiffres réels uniquement, perso et pro séparés", () => {
    const b = bilan(
      {
        workouts: [w({ date: "2027-03-23" }), w({ date: "2027-03-23", type: "course", distanceKm: 5.25 }), w({ date: "2027-03-23", statut: "annulee" })],
        habits: [], logs: [], xp: [], days: [], versements: [], goals: [], devis: [],
        transactions: [
          { id: "1", espace: "perso", sens: "depense", montant: 1000, date: "2027-03-23", categorie: "autres", libelle: "x", moyen: "carte", note: "", chargeId: null, createdAt: t0, updatedAt: t0 },
          { id: "2", espace: "pro", sens: "revenu", montant: 5000, date: "2027-03-23", categorie: "revenus_pro", libelle: "x", moyen: "carte", note: "", chargeId: null, createdAt: t0, updatedAt: t0 },
        ],
      },
      "2027-03-22",
      "2027-03-28",
    );
    expect(b).toMatchObject({ activites: 1, kmCourus: 5.3, depensesPerso: 1000, revenusPerso: 0, caEncaisse: 5000 });
    expect(lecture(b, null).forts.some((x) => /encaissés/.test(x))).toBe(true);
  });
});
