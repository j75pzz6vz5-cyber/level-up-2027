import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import { LevelUpDB } from "@/lib/db";
import {
  ajouterMoisDate, argentDisponible, calculEpargne, doublonProbable, etatBudget, euros, margeMensuelle, parseMontant,
  proposerAchats, suggererCategorie, totauxMois,
} from "@/lib/finances";
import {
  ajouterTransaction, definirBudget, enregistrerAchat, enregistrerCharge, enregistrerEpargne, enregistrerVersement,
  marquerAchete, payerCharge, supprimerVersement, vetementVersAchats, enregistrerVetement,
} from "@/lib/actions-vie";
import type { Achat, Epargne, Transaction } from "@/lib/schemas";
import { totaux } from "@/lib/xp";
import { exporterDonnees, importerDonnees, lireSauvegarde } from "@/lib/backup";

const now = new Date(2027, 2, 15, 12); // 15 mars 2027
const t0 = "2027-01-01T00:00:00.000Z";

const ep = (x: Partial<Epargne> = {}): Epargne => ({
  id: "e1", nom: "New York", budgetTotal: 250000, montantInitial: 40000, epargneMensuellePrevue: 20000, dateLimite: null,
  goalId: null, statut: "actif", createdAt: t0, updatedAt: t0, ...x,
});
const tr = (x: Partial<Transaction>): Transaction => ({
  id: Math.random().toString(36), espace: "perso", sens: "depense", montant: 1000, date: "2027-03-10", categorie: "autres",
  libelle: "x", moyen: "carte", note: "", chargeId: null, createdAt: t0, updatedAt: t0, ...x,
});

describe("montants", () => {
  it("lit les montants à la française, en centimes", () => {
    expect(parseMontant("12")).toBe(1200);
    expect(parseMontant("12,5")).toBe(1250);
    expect(parseMontant("1 234,56 €")).toBe(123456);
    expect(parseMontant("0,1")).toBe(10);
    expect(parseMontant("abc")).toBeNull();
    expect(parseMontant("-5")).toBeNull();
    expect(parseMontant("1,234")).toBeNull();
  });
  it("affiche en euros", () => {
    expect(euros(123456).replace(/\s/g, " ")).toBe("1 234,56 €");
  });
  it("31 janvier + 1 mois = fin février", () => {
    expect(ajouterMoisDate(new Date(2027, 0, 31), 1).getDate()).toBe(28);
    expect(ajouterMoisDate(new Date(2028, 0, 31), 1).getDate()).toBe(29);
  });
});

describe("épargne", () => {
  it("exemple du cahier : 2 500 €, 400 € épargnés, 200 €/mois → 2 100 € restants, 11 mois", () => {
    const c = calculEpargne(ep(), [], now);
    expect(c.restant).toBe(210000);
    expect(c.moisNecessaires).toBe(11);
    expect(Math.round(c.pct)).toBe(16);
  });
  it("versements irréguliers et retraits comptent ; le prévu ne compte jamais", () => {
    const v = (montant: number) => ({ id: String(montant), epargneId: "e1", date: "2027-03-01", montant, note: "", createdAt: t0, updatedAt: t0 });
    const c = calculEpargne(ep(), [v(15000), v(3333), v(-5000)], now);
    expect(c.epargne).toBe(40000 + 15000 + 3333 - 5000);
  });
  it("épargne prévue nulle : pas de date estimée", () => {
    const c = calculEpargne(ep({ epargneMensuellePrevue: 0 }), [], now);
    expect(c.moisNecessaires).toBeNull();
    expect(c.statut).toBe("sans_rythme");
  });
  it("date limite : effort à augmenter", () => {
    const c = calculEpargne(ep({ dateLimite: "2027-09-15" }), [], now); // 6 mois
    expect(c.mensuelNecessaire).toBe(35000);
    expect(c.statut).toBe("effort");
    expect(c.ecart).toBe(15000);
  });
  it("date limite aujourd'hui : tout le reste ce mois-ci, pas en retard", () => {
    const c = calculEpargne(ep({ dateLimite: "2027-03-15" }), [], now);
    expect(c.statut).toBe("effort");
    expect(c.mensuelNecessaire).toBe(210000);
  });
  it("date limite passée : en retard avec une proposition (non appliquée)", () => {
    const c = calculEpargne(ep({ dateLimite: "2027-03-01" }), [], now);
    expect(c.statut).toBe("en_retard");
    expect(c.proposition).toMatch(/2028/);
  });
  it("objectif atteint", () => {
    expect(calculEpargne(ep({ montantInitial: 250000 }), [], now).statut).toBe("atteint");
  });
});

describe("budgets, totaux et classification", () => {
  it("aucun total ne mélange perso et pro", () => {
    const ts = [tr({ montant: 1000 }), tr({ montant: 5000, espace: "pro" }), tr({ sens: "revenu", montant: 200000, categorie: "salaire" })];
    expect(totauxMois(ts, "perso", "2027-03")).toMatchObject({ revenus: 200000, depenses: 1000 });
    expect(totauxMois(ts, "pro", "2027-03")).toMatchObject({ revenus: 0, depenses: 5000 });
  });
  it("prévision de fin de mois et seuil", () => {
    const b = { id: "perso:essence", espace: "perso" as const, categorie: "essence" as const, plafond: 10000, updatedAt: t0 };
    const e = etatBudget(b, [tr({ categorie: "essence", montant: 7500 })], "2027-03", now);
    expect(e.seuil).toBe(70);
    expect(e.prevision).toBe(Math.round((7500 / 15) * 31));
  });
  it("argent disponible = revenus − dépenses − charges restantes − épargne prévue", () => {
    const d = argentDisponible({
      transactions: [tr({ sens: "revenu", montant: 200000, categorie: "salaire" }), tr({ montant: 30000 })],
      charges: [{ id: "c", espace: "perso", libelle: "Loyer", montant: 60000, categorie: "logement", jourDuMois: 5, actif: true, createdAt: t0, updatedAt: t0 }],
      epargnes: [ep()],
      versements: [],
      espace: "perso",
      mois: "2027-03",
    });
    expect(d.disponible).toBe(200000 - 30000 - 60000 - 20000);
  });
  it("le nom du commerçant seul ne suffit pas : Intermarché 20 € reste à confirmer", () => {
    const h = [tr({ libelle: "Intermarché", montant: 2000, categorie: "essence" }), tr({ libelle: "Intermarché", montant: 2100, categorie: "alimentation" })];
    expect(suggererCategorie("Intermarché", 2000, h).confiance).not.toBe("elevee");
  });
  it("une correction sert d'indice pour le même libellé et un montant proche, pas pour tout le commerçant", () => {
    const h = [tr({ libelle: "Total Access", montant: 6000, categorie: "essence" }), tr({ libelle: "Total Access", montant: 5500, categorie: "essence" })];
    expect(suggererCategorie("Total Access", 5800, h)).toEqual({ categorie: "essence", confiance: "elevee" });
    expect(suggererCategorie("Total Access", 350, h).confiance).not.toBe("elevee");
  });
  it("détecte un doublon (même montant à un jour près)", () => {
    const e = [tr({ montant: 4250, date: "2027-03-10" })];
    expect(doublonProbable({ espace: "perso", sens: "depense", montant: 4250, date: "2027-03-11" }, e)).not.toBeNull();
    expect(doublonProbable({ espace: "pro", sens: "depense", montant: 4250, date: "2027-03-11" }, e)).toBeNull();
  });
});

describe("arbitrage des achats", () => {
  const achat = (x: Partial<Achat>): Achat => ({
    id: "a", nom: "Veste", prix: 20000, prixMax: null, priorite: 2, categorie: "vetements", dateSouhaitee: null, moisPrevu: null,
    statut: "envie", note: "", createdAt: t0, updatedAt: t0, ...x,
  });
  it("propose un mois avec une explication, en gardant une marge pour les imprévus", () => {
    const p = proposerAchats([achat({})], 25000, now); // 20 000 utilisables/mois
    expect(p[0].mois).toBe("2027-04");
    expect(p[0].explication).toMatch(/imprévus/);
  });
  it("les articles prioritaires passent d'abord", () => {
    const p = proposerAchats([achat({ id: "envie", priorite: 3 }), achat({ id: "vital", priorite: 1 })], 25000, now);
    expect(p.find((x) => x.achatId === "vital")!.mois).toBe("2027-04");
    expect(p.find((x) => x.achatId === "envie")!.mois).toBe("2027-05");
  });
  it("sans marge : aucune proposition, mais une explication", () => {
    expect(proposerAchats([achat({})], -100, now)[0].mois).toBeNull();
    expect(proposerAchats([achat({})], null, now)[0].explication).toMatch(/données/);
  });
});

describe("actions phase 3 (base réelle)", () => {
  let db: LevelUpDB;
  let n = 0;
  beforeEach(async () => {
    db = new LevelUpDB(`fin-${n++}`);
    await db.open();
  });
  const xp = async () => totaux(await db.xpEvents.toArray()).total;
  const dep = (montant: number, date = "2027-03-10", libelle = "Station") =>
    ajouterTransaction(db, { espace: "perso", sens: "depense", montant, date, categorie: "essence", libelle }, {}, now);

  it("alertes 70 / 90 / 100 % : une seule fois par seuil et par mois", async () => {
    await definirBudget(db, "perso", "essence", 10000, now);
    await dep(7500);
    expect((await db.alertes.toArray()).map((a) => a.seuil)).toEqual([70]);
    await dep(100, "2027-03-11", "Café"); // autre catégorie ? non : essence aussi
    expect(await db.alertes.count()).toBe(1);
    await dep(2000, "2027-03-12", "Péage");
    await dep(1000, "2027-03-13", "Station 2");
    const s = (await db.alertes.toArray()).map((a) => a.seuil).sort();
    expect(s).toEqual([100, 70, 90]);
    expect((await db.alertes.toArray()).filter((a) => !a.vue).map((a) => a.seuil)).toEqual([100]);
  });
  it("un doublon probable demande confirmation", async () => {
    await dep(4250);
    const r = await dep(4250, "2027-03-11");
    expect(r.ok).toBe(false);
    expect(await db.transactions.count()).toBe(1);
    await ajouterTransaction(db, { espace: "perso", sens: "depense", montant: 4250, date: "2027-03-11", categorie: "essence", libelle: "Station" }, { forcer: true }, now);
    expect(await db.transactions.count()).toBe(2);
  });
  it("payer une charge fixe crée une seule dépense, au bon jour même en février", async () => {
    const c = await enregistrerCharge(db, { espace: "perso", libelle: "Loyer", montant: 60000, categorie: "logement", jourDuMois: 31 }, null, now);
    await payerCharge(db, c.id, "2027-02", now);
    await payerCharge(db, c.id, "2027-02", now);
    const ts = await db.transactions.toArray();
    expect(ts).toHaveLength(1);
    expect(ts[0].date).toBe("2027-02-28");
  });
  it("épargne : XP du mois quand le prévu est atteint, retirée si le versement est supprimé", async () => {
    const { epargne } = await enregistrerEpargne(db, { nom: "NY", budgetTotal: 250000, montantInitial: 40000, epargneMensuellePrevue: 20000, dateLimite: null }, null, now);
    const { versement } = await enregistrerVersement(db, { epargneId: epargne.id, date: "2027-03-15", montant: 20000 }, null, now);
    expect(await xp()).toBe(25);
    await supprimerVersement(db, versement.id, now);
    expect(await xp()).toBe(0);
  });
  it("épargne atteinte : statut atteint et +150 XP une seule fois", async () => {
    const { epargne } = await enregistrerEpargne(db, { nom: "Sécurité", budgetTotal: 10000, montantInitial: 0, epargneMensuellePrevue: 0, dateLimite: null }, null, now);
    await enregistrerVersement(db, { epargneId: epargne.id, date: "2027-03-15", montant: 10000 }, null, now);
    await enregistrerVersement(db, { epargneId: epargne.id, date: "2027-03-15", montant: 500 }, null, now);
    expect((await db.epargnes.get(epargne.id))!.statut).toBe("atteint");
    expect(await xp()).toBe(150);
  });
  it("un versement futur est refusé", async () => {
    await expect(enregistrerVersement(db, { epargneId: "x", date: "2027-04-01", montant: 100 }, null, now)).rejects.toThrow();
  });
  it("acheter un article enregistre la dépense perso une seule fois", async () => {
    const a = await enregistrerAchat(db, { nom: "Montre", prix: 15000, priorite: 2 }, null, now);
    await marquerAchete(db, a.id, 14000, "2027-03-15", now);
    await marquerAchete(db, a.id, 14000, "2027-03-15", now);
    expect(await db.transactions.count()).toBe(1);
    expect((await db.achats.get(a.id))!.statut).toBe("achete");
  });
  it("un vêtement manquant passe dans Mes Achats", async () => {
    const v = await enregistrerVetement(db, { nom: "Chemise blanche", type: "haut", statut: "manquant", prix: 4000 }, null, now);
    const a = await vetementVersAchats(db, v.id, now);
    expect(a.categorie).toBe("vetements");
  });
  it("marge mensuelle depuis l'historique", async () => {
    await ajouterTransaction(db, { espace: "perso", sens: "revenu", montant: 200000, date: "2027-02-01", categorie: "salaire", libelle: "Salaire" }, {}, now);
    await ajouterTransaction(db, { espace: "perso", sens: "depense", montant: 150000, date: "2027-02-10", categorie: "autres", libelle: "Divers" }, {}, now);
    const m = margeMensuelle({ transactions: await db.transactions.toArray(), charges: [], epargnes: [], versements: [], now });
    expect(m).toBe(50000);
  });
  it("la sauvegarde contient les données phase 3 et se réimporte", async () => {
    await dep(1234);
    const s = await exporterDonnees(db, now);
    const r = lireSauvegarde(JSON.stringify(s));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    await db.transactions.clear();
    await importerDonnees(db, r.sauvegarde);
    expect(await db.transactions.count()).toBe(1);
  });
});
