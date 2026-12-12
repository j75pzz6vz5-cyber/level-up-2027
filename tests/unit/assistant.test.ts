import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import { type Contexte, type Intention, comprendre, decrire, trouverDuree, trouverMontant } from "@/lib/assistant";
import { executer, repondre } from "@/lib/assistant-actions";
import { creerHabitude, initialiserPhase2 } from "@/lib/actions-sport";
import { enregistrerEpargne } from "@/lib/actions-vie";
import { LevelUpDB } from "@/lib/db";
import { initialiserDonnees } from "@/lib/seed";
import type { Epargne, Habit } from "@/lib/schemas";
import { totaux } from "@/lib/xp";

const now = new Date(2027, 2, 15, 18);
const t0 = "2027-01-01T00:00:00.000Z";
const habit: Habit = { id: "h1", nom: "Lire 20 minutes", domaine: "vie", jours: [0, 1, 2, 3, 4, 5, 6], actif: true, ordre: 0, createdAt: t0, updatedAt: t0 };
const ep: Epargne = { id: "e1", nom: "Voyage New York", budgetTotal: 250000, montantInitial: 0, epargneMensuellePrevue: 20000, dateLimite: null, goalId: null, statut: "actif", createdAt: t0, updatedAt: t0 };
const ctx: Contexte = { now, habits: [habit], epargnes: [ep], historique: [] };
const c = (t: string) => comprendre(t, ctx);

describe("lecture des nombres", () => {
  it("montants", () => {
    expect(trouverMontant("j'ai dépensé 45 € d'essence")).toBe(4500);
    expect(trouverMontant("reçu 1 800 € de salaire")).toBe(180000);
    expect(trouverMontant("12,5 euros au resto")).toBe(1250);
    expect(trouverMontant("couru 5 km en 30 min")).toBeNull();
  });
  it("durées", () => {
    expect(trouverDuree("1 h de paddle")).toBe(60);
    expect(trouverDuree("1h30 de vélo")).toBe(90);
    expect(trouverDuree("45 minutes")).toBe(45);
  });
});

describe("compréhension des phrases", () => {
  it("dépense d'essence perso", () => {
    expect(c("J'ai dépensé 45 € d'essence")).toMatchObject({ type: "operation", sens: "depense", montant: 4500, categorie: "essence", espace: "perso" });
  });
  it("dépense hier", () => {
    expect(c("hier j'ai dépensé 20 € au restaurant")).toMatchObject({ date: "2027-03-14", categorie: "restaurants" });
  });
  it("dépense pro", () => {
    expect(c("j'ai payé 80 € de produits pour l'entreprise")).toMatchObject({ espace: "pro" });
  });
  it("revenu salaire", () => {
    expect(c("J'ai reçu 1 800 € de salaire")).toMatchObject({ type: "operation", sens: "revenu", montant: 180000, categorie: "salaire" });
  });
  it("versement d'épargne sur le bon objectif", () => {
    expect(c("J'ai mis 200 € de côté pour New York")).toMatchObject({ type: "versement", montant: 20000, epargneId: "e1" });
  });
  it("course", () => {
    expect(c("J'ai couru 5 km en 32 minutes")).toMatchObject({ type: "course", distanceKm: 5, dureeMin: 32 });
    expect(c("j'ai couru 5 km").type).toBe("incomplet");
  });
  it("activité", () => {
    expect(c("J'ai fait 1 h de paddle")).toMatchObject({ type: "activite", activite: "paddle", dureeMin: 60 });
  });
  it("habitude", () => {
    expect(c("Coche lire 20 minutes")).toMatchObject({ type: "habitude", habitId: "h1" });
  });
  it("note, priorité, achat", () => {
    expect(c("Note : client rappelé")).toEqual({ type: "note", texte: "client rappelé" });
    expect(c("Priorité : appeler le comptable")).toEqual({ type: "priorite", texte: "appeler le comptable" });
    expect(c("Ajoute une veste à 120 € à mes achats")).toEqual({ type: "achat", nom: "Veste", prix: 12000 });
  });
  it("questions", () => {
    expect(c("Combien il me reste ce mois-ci ?")).toMatchObject({ type: "question", sujet: "disponible" });
    expect(c("Quel est mon niveau ?")).toMatchObject({ type: "question", sujet: "niveau" });
    expect(c("Où en est mon budget essence ?")).toMatchObject({ type: "question", sujet: "budget", categorie: "essence" });
  });
  it("montant manquant = question, jamais d'invention", () => {
    expect(c("j'ai dépensé de l'essence").type).toBe("incomplet");
  });
  it("phrase inconnue", () => {
    expect(c("il fait beau").type).toBe("inconnu");
  });
  it("la confirmation décrit l'action avant de la faire", () => {
    expect(decrire(c("J'ai dépensé 45 € d'essence") as Intention, now)).toMatch(/^Enregistrer une dépense de 45,00/);
  });
});

describe("exécution réelle", () => {
  let db: LevelUpDB;
  let n = 0;
  beforeEach(async () => {
    db = new LevelUpDB(`assist-${n++}`);
    await db.open();
    await initialiserDonnees(db, now);
    await initialiserPhase2(db, now);
  });

  it("dépense puis question : la réponse utilise les vraies données", async () => {
    await executer(db, { type: "operation", sens: "revenu", montant: 180000, libelle: "Salaire", categorie: "salaire", espace: "perso", date: "2027-03-01", sur: true }, now);
    await executer(db, { type: "operation", sens: "depense", montant: 4500, libelle: "Essence", categorie: "essence", espace: "perso", date: "2027-03-15", sur: true }, now);
    expect(await db.transactions.count()).toBe(2);
    expect(await repondre(db, "disponible", undefined, now)).toMatch(/1\s?755,00/);
  });
  it("course via l'assistant = +40 XP", async () => {
    const r = await executer(db, { type: "course", distanceKm: 5, dureeMin: 30, date: "2027-03-15" }, now);
    expect(r.xp).toBe(40);
    expect(totaux(await db.xpEvents.toArray()).total).toBe(40);
  });
  it("habitude cochée via l'assistant", async () => {
    const h = await creerHabitude(db, { nom: "Lire", domaine: "vie", jours: [0, 1, 2, 3, 4, 5, 6] }, now);
    const r = await executer(db, { type: "habitude", habitId: h.id, nom: h.nom, date: "2027-03-15" }, now);
    expect(r.xp).toBe(10);
  });
  it("versement réel via l'assistant", async () => {
    const { epargne } = await enregistrerEpargne(db, { nom: "NY", budgetTotal: 250000, montantInitial: 0, epargneMensuellePrevue: 20000, dateLimite: null }, null, now);
    const r = await executer(db, { type: "versement", montant: 20000, epargneId: epargne.id, epargneNom: "NY", date: "2027-03-15" }, now);
    expect(r.xp).toBe(25);
  });
  it("une 4e priorité est refusée avec une explication (rien n'est dit « fait »)", async () => {
    for (const t of ["a", "b", "c"]) await executer(db, { type: "priorite", texte: t }, now);
    await expect(executer(db, { type: "priorite", texte: "d" }, now)).rejects.toThrow(/3 priorités/);
  });
  it("un versement futur échoue", async () => {
    await expect(executer(db, { type: "versement", montant: 100, epargneId: "x", epargneNom: "x", date: "2027-04-01" }, now)).rejects.toThrow();
  });
});

describe("historique", () => {
  it("garde l'ordre des échanges même à la même milliseconde", async () => {
    const { journaliser } = await import("@/lib/assistant-actions");
    const db = new LevelUpDB("assist-histo");
    await db.open();
    for (const t of ["a", "b", "c"]) await journaliser(db, t, "r", "reponse", now);
    expect((await db.commandes.orderBy("createdAt").reverse().toArray()).map((c) => c.texte)).toEqual(["c", "b", "a"]);
  });
});

describe("assistant et business", () => {
  it("nouveau client pour une terrasse", () => {
    expect(c("J'ai trouvé un client pour une terrasse")).toEqual({ type: "prospect", nom: "Nouveau client", prestation: "Terrasse" });
    expect(c("Nouveau client Mme Durand pour des vitres à Brioude")).toMatchObject({ nom: "Mme Durand", prestation: "Vitres" });
  });
});
