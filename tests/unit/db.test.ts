import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import { LevelUpDB } from "@/lib/db";
import { initialiserDonnees } from "@/lib/seed";
import { exporterDonnees, importerDonnees, lireSauvegarde } from "@/lib/backup";
import {
  ajouterEtape, basculerEtape, basculerFavori, demarrerJournee, enregistrerBilanSoir,
  modifierObjectif, supprimerObjectif, ajouterCitation,
} from "@/lib/actions";

let db: LevelUpDB;
let n = 0;
beforeEach(async () => {
  db = new LevelUpDB(`test-${n++}`);
  await db.open();
});

const now = new Date(2026, 11, 6, 9);

describe("base locale", () => {
  it("précharge les 4 domaines et 22 objectifs une seule fois", async () => {
    expect(await initialiserDonnees(db, now)).toBe(true);
    expect(await initialiserDonnees(db, now)).toBe(false);
    expect(await db.domains.count()).toBe(4);
    expect(await db.goals.count()).toBe(22);
    const trail = await db.goals.filter((g) => g.titre.includes("15 km")).first();
    expect(trail?.valeurCible).toBe(15);
    expect(trail?.echeance).toBe("2027-12-31");
  });

  it("supprimer un objectif supprime ses étapes et garde une trace pour la synchro", async () => {
    await initialiserDonnees(db, now);
    const g = (await db.goals.toArray())[0];
    const e = await ajouterEtape(db, g.id, "Première étape", now);
    await basculerEtape(db, e.id, now);
    expect((await db.steps.get(e.id))?.fait).toBe(true);
    await supprimerObjectif(db, g.id, now);
    expect(await db.goals.get(g.id)).toBeUndefined();
    expect(await db.steps.count()).toBe(0);
    expect(await db.tombstones.count()).toBe(2);
  });

  it("refuse une échéance avant le début", async () => {
    await initialiserDonnees(db, now);
    const g = (await db.goals.toArray())[0];
    await expect(modifierObjectif(db, g.id, { echeance: "2020-01-01" }, now)).rejects.toThrow();
    await expect(modifierObjectif(db, g.id, { titre: "  " }, now)).rejects.toThrow();
  });

  it("rituels : 3 priorités max et bilan du soir", async () => {
    const j = await demarrerJournee(db, ["A", "", "B", "C", "D"], now);
    expect(j.priorites.map((p) => p.texte)).toEqual(["A", "B", "C"]);
    await enregistrerBilanSoir(db, { accompli: "A", nonFait: "B", humeur: 4, depenses: "", activites: "", ameliorer: "Se coucher tôt" }, now);
    const lu = await db.days.get("2026-12-06");
    expect(lu?.soir?.humeur).toBe(4);
    expect(lu?.priorites).toHaveLength(3);
  });

  it("export puis import restaure toutes les données", async () => {
    await initialiserDonnees(db, now);
    const g = (await db.goals.toArray())[0];
    await ajouterEtape(db, g.id, "Étape", now);
    await demarrerJournee(db, ["Prio"], now);
    const q = await ajouterCitation(db, "Ma phrase à moi", "discipline", now);
    await basculerFavori(db, q.id, now);
    await basculerFavori(db, "b-3", now);

    const sauvegarde = await exporterDonnees(db, now);
    const texte = JSON.stringify(sauvegarde);

    const autre = new LevelUpDB(`test-restaure-${n++}`);
    await autre.open();
    const lu = lireSauvegarde(texte);
    expect(lu.ok).toBe(true);
    if (!lu.ok) return;
    await importerDonnees(autre, lu.sauvegarde);
    expect(await autre.goals.count()).toBe(22);
    expect(await autre.steps.count()).toBe(1);
    expect(await autre.days.count()).toBe(1);
    expect(await autre.quotes.count()).toBe(1);
    expect(await autre.favorites.count()).toBe(2);
  });

  it("refuse un fichier invalide sans rien modifier", async () => {
    expect(lireSauvegarde("pas du json").ok).toBe(false);
    expect(lireSauvegarde(JSON.stringify({ app: "autre" })).ok).toBe(false);
    const r = lireSauvegarde(JSON.stringify({ app: "level-up-2027", format: 1, exporteLe: "x", donnees: { settings: [], domains: [], goals: [{ id: 1 }], steps: [], days: [], quotes: [], favorites: [] } }));
    expect(r.ok).toBe(false);
  });
});
