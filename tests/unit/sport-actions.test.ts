import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import { LevelUpDB } from "@/lib/db";
import { initialiserDonnees } from "@/lib/seed";
import {
  annulerSeance, basculerEquipement, creerHabitude, creerProgramme, demarrerSeance, enregistrerActivite,
  enregistrerCourse, initialiserPhase2, majSerie, marquerHabitude, terminerSeance,
} from "@/lib/actions-sport";
import { basculerEtape, ajouterEtape, modifierObjectif } from "@/lib/actions";
import { EQUIPEMENTS_INITIAUX, exerciceParId } from "@/lib/exercices";
import { totaux } from "@/lib/xp";
import { exporterDonnees, importerDonnees, lireSauvegarde } from "@/lib/backup";

let db: LevelUpDB;
let n = 0;
const now = new Date(2027, 0, 4, 18); // lundi
const xp = async () => totaux(await db.xpEvents.toArray()).total;

beforeEach(async () => {
  db = new LevelUpDB(`sport-${n++}`);
  await db.open();
  await initialiserDonnees(db, now);
  await initialiserPhase2(db, now);
});

async function seanceFaite() {
  const p = await creerProgramme(db, { niveau: "debutant", objectif: "muscle", jours: [1, 3, 5], dureeMax: 60 }, now);
  const w = await demarrerSeance(db, p.seances[0].id, now);
  await majSerie(db, w.id, 0, 0, { reps: 10, charge: 8, rpe: 7, fait: true }, now);
  return w;
}

describe("séances et XP", () => {
  it("terminer une séance donne +50 XP une seule fois", async () => {
    const w = await seanceFaite();
    expect((await terminerSeance(db, w.id, { dureeMin: 45, fatigue: false, douleur: false, commentaire: "" }, now)).xp).toBe(50);
    expect((await terminerSeance(db, w.id, { dureeMin: 45, fatigue: false, douleur: false, commentaire: "" }, now)).xp).toBe(0);
    expect(await xp()).toBe(50);
  });
  it("une séance annulée ne donne aucun XP", async () => {
    const w = await seanceFaite();
    await terminerSeance(db, w.id, { dureeMin: 45, fatigue: false, douleur: false, commentaire: "" }, now);
    await annulerSeance(db, w.id, now);
    expect(await xp()).toBe(0);
    expect((await db.xpEvents.toArray())[0].statut).toBe("annule");
  });
  it("une séance sans série validée ne peut pas être terminée", async () => {
    const p = await creerProgramme(db, { niveau: "debutant", objectif: "muscle", jours: [1], dureeMax: 60 }, now);
    const w = await demarrerSeance(db, p.seances[0].id, now);
    await expect(terminerSeance(db, w.id, { dureeMin: 10, fatigue: false, douleur: false, commentaire: "" }, now)).rejects.toThrow();
    expect(await xp()).toBe(0);
  });
  it("la charge précédente est reprise à la séance suivante", async () => {
    const w = await seanceFaite();
    await terminerSeance(db, w.id, { dureeMin: 45, fatigue: false, douleur: false, commentaire: "" }, now);
    const w2 = await demarrerSeance(db, w.seanceProgrammeId!, new Date(2027, 0, 6));
    expect(w2.exercices[0].series[0].charge).toBe(8);
  });
  it("plafond : 3e séance du jour = 0 XP", async () => {
    for (let i = 0; i < 2; i++) await enregistrerActivite(db, { date: "2027-01-04", activite: "paddle", dureeMin: 60, distanceKm: null, commentaire: "" }, now);
    const r = await enregistrerActivite(db, { date: "2027-01-04", activite: "velo", dureeMin: 30, distanceKm: null, commentaire: "" }, now);
    expect(r.xp).toBe(0);
    expect(await xp()).toBe(100);
  });
});

describe("matériel", () => {
  it("désactiver les haltères remplace les exercices concernés du programme", async () => {
    const p = await creerProgramme(db, { niveau: "debutant", objectif: "muscle", jours: [1, 3, 5], dureeMax: 60 }, now);
    expect(p.seances.flatMap((s) => s.exercices).some((x) => exerciceParId.get(x.exerciceId)!.materiel.includes("halteres"))).toBe(true);
    const changements = await basculerEquipement(db, "halteres", now);
    expect(changements.length).toBeGreaterThan(0);
    const apres = (await db.programmes.toArray()).find((x) => x.actif)!;
    expect(apres.seances.flatMap((s) => s.exercices).some((x) => exerciceParId.get(x.exerciceId)!.materiel.includes("halteres"))).toBe(false);
    expect((await db.equipment.get("halteres"))?.actif).toBe(false);
  });
});

describe("course et trail", () => {
  it("+40 XP et l'objectif trail suit la plus longue course sans arrêt", async () => {
    const r = await enregistrerCourse(db, { date: "2027-01-04", distanceKm: 6, dureeMin: 40, sansArret: true, fatigue: false, douleur: false, commentaire: "" }, now);
    expect(r.xp).toBe(40);
    await enregistrerCourse(db, { date: "2027-01-04", distanceKm: 9, dureeMin: 70, sansArret: false, fatigue: false, douleur: false, commentaire: "" }, now);
    const trail = await db.goals.filter((g) => g.titre.includes("15 km")).first();
    expect(trail?.valeurActuelle).toBe(6);
    const c = (await db.workouts.toArray()).find((w) => w.distanceKm === 6)!;
    await annulerSeance(db, c.id, now);
    expect((await db.goals.get(trail!.id))?.valeurActuelle).toBe(0);
  });
  it("refuse une course dans le futur", async () => {
    await expect(enregistrerCourse(db, { date: "2027-02-01", distanceKm: 5, dureeMin: 30, sansArret: true, fatigue: false, douleur: false, commentaire: "" }, now)).rejects.toThrow();
  });
});

describe("habitudes", () => {
  it("cocher +10 XP, décocher retire, repos ne donne rien", async () => {
    const h = await creerHabitude(db, { nom: "Lire 20 min", domaine: "habitudes", jours: [0, 1, 2, 3, 4, 5, 6] }, now);
    await marquerHabitude(db, h.id, "2027-01-04", "fait", now);
    await marquerHabitude(db, h.id, "2027-01-04", "fait", now);
    expect(await xp()).toBe(10);
    await marquerHabitude(db, h.id, "2027-01-04", "repos", now);
    expect(await xp()).toBe(0);
    await expect(marquerHabitude(db, h.id, "2027-01-05", "fait", now)).rejects.toThrow();
  });
});

describe("objectifs et XP", () => {
  it("étape cochée +20, décochée retirée ; objectif important atteint +150", async () => {
    const g = (await db.goals.toArray()).find((x) => x.titre.includes("1 000"))!;
    const e = await ajouterEtape(db, g.id, "Premier client", now);
    await basculerEtape(db, e.id, now);
    expect(await xp()).toBe(20);
    await basculerEtape(db, e.id, now);
    expect(await xp()).toBe(0);
    await modifierObjectif(db, g.id, { valeurActuelle: 1000 }, now);
    expect(await xp()).toBe(150);
    await modifierObjectif(db, g.id, { valeurActuelle: 800 }, now);
    expect(await xp()).toBe(0);
  });
});

describe("sauvegarde phase 2", () => {
  it("export / import garde XP, habitudes, séances et matériel", async () => {
    const w = await seanceFaite();
    await terminerSeance(db, w.id, { dureeMin: 45, fatigue: false, douleur: false, commentaire: "" }, now);
    await creerHabitude(db, { nom: "Méditer", domaine: "vie", jours: [1] }, now);
    const lu = lireSauvegarde(JSON.stringify(await exporterDonnees(db, now)));
    expect(lu.ok).toBe(true);
    const autre = new LevelUpDB(`sport-r-${n++}`);
    await autre.open();
    if (lu.ok) await importerDonnees(autre, lu.sauvegarde);
    expect(totaux(await autre.xpEvents.toArray()).total).toBe(50);
    expect(await autre.habits.count()).toBe(1);
    expect(await autre.equipment.count()).toBe(EQUIPEMENTS_INITIAUX.length);
    expect(await autre.workouts.count()).toBe(1);
  });
  it("une sauvegarde de format 1 (phase 1) reste importable", () => {
    const v1 = { app: "level-up-2027", format: 1, exporteLe: "x", donnees: { settings: [], domains: [], goals: [], steps: [], days: [], quotes: [], favorites: [] } };
    expect(lireSauvegarde(JSON.stringify(v1)).ok).toBe(true);
  });
});

describe("matériel d'après la photo de Lucas", () => {
  it("met à jour une seule fois le matériel d'une base existante, sans toucher à ses ajouts", async () => {
    const vieille = new LevelUpDB(`materiel-${Math.random()}`);
    await vieille.open();
    const t = now.toISOString();
    await vieille.settings.put({ key: "phase2InitialiseLe", value: t });
    await vieille.equipment.bulkPut([
      { id: "barre_traction", nom: "Barre de traction", type: "Barre", poids: [], quantite: 1, description: "", actif: false, predefini: true, updatedAt: t },
      { id: "elastiques", nom: "Élastiques", type: "Accessoire", poids: [], quantite: 1, description: "", actif: false, predefini: true, updatedAt: t },
      { id: "kettlebell", nom: "Kettlebell", type: "Poids", poids: [12], quantite: 1, description: "", actif: false, predefini: false, updatedAt: t },
    ]);
    await initialiserPhase2(vieille, now);
    expect((await vieille.equipment.get("barre_traction"))!.actif).toBe(true);
    expect((await vieille.equipment.get("elastiques"))!.actif).toBe(true);
    expect((await vieille.equipment.get("barre_longue"))!.actif).toBe(true);
    expect((await vieille.equipment.get("station_dips"))!.actif).toBe(true);
    expect((await vieille.equipment.get("kettlebell"))!.actif).toBe(false);
    // Lucas désactive ensuite la barre : la mise à jour ne revient pas dessus.
    await basculerEquipement(vieille, "barre_traction", now);
    await initialiserPhase2(vieille, now);
    expect((await vieille.equipment.get("barre_traction"))!.actif).toBe(false);
  });
  it("le programme utilise la barre longue et la tour", async () => {
    const p = await creerProgramme(db, { niveau: "intermediaire", objectif: "force", jours: [1, 3, 5], dureeMax: 75 }, now);
    const ids = p.seances.flatMap((s) => s.exercices.map((e) => e.exerciceId));
    expect(ids.some((id) => exerciceParId.get(id)!.materiel.includes("barre_longue"))).toBe(true);
    expect(ids.some((id) => ["tractions", "tractions_elastique", "dips", "dips_triceps", "releve_genoux_chaise", "releve_jambes_suspendu"].includes(id))).toBe(true);
  });
});
