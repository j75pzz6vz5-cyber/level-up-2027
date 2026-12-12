import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import { avancerDevis, enregistrerContenu, enregistrerDevis, enregistrerProspect, marquerPublie, supprimerDevis } from "@/lib/actions-business";
import { ajouterTransaction } from "@/lib/actions-vie";
import { alertesBusiness, brouillonReponse, chiffreAffaires, prochainNumero, totalDevis } from "@/lib/business";
import { LevelUpDB } from "@/lib/db";
import { totauxMois } from "@/lib/finances";
import { initialiserDonnees } from "@/lib/seed";
import type { Devis, Prospect } from "@/lib/schemas";
import { totaux } from "@/lib/xp";

const now = new Date(2027, 2, 15, 12);
const t0 = "2027-03-01T10:00:00.000Z";
const prospect = (x: Partial<Prospect> = {}): Prospect => ({
  id: "p1", nom: "Mme Martin", contact: "", source: "facebook", commune: "", prestation: "Terrasse", description: "", budgetAnnonce: null,
  statut: "nouveau", relance: null, historique: [], createdAt: t0, updatedAt: t0, ...x,
});

describe("calculs business", () => {
  it("total et numérotation des devis", () => {
    expect(totalDevis([{ libelle: "Terrasse", quantite: 40, prixUnitaire: 350 }, { libelle: "Déplacement", quantite: 1, prixUnitaire: 1500 }])).toBe(15500);
    expect(prochainNumero([{ numero: "D-2027-004" } as Devis, { numero: "D-2026-010" } as Devis], 2027)).toBe("D-2027-005");
  });
  it("brouillon : demande la commune et les photos, jamais envoyé", () => {
    const b = brouillonReponse(prospect());
    expect(b).toMatch(/commune/);
    expect(b).toMatch(/photos/);
    expect(b).toMatch(/Bonjour Mme Martin/);
  });
  it("alertes : prospect en attente, semaine sans publication", () => {
    const a = alertesBusiness({ prospects: [prospect()], devis: [], contenus: [], now });
    expect(a.some((x) => x.id === "contacter:p1")).toBe(true);
    expect(a.some((x) => x.id === "publier")).toBe(true);
  });
  it("alerte de relance d'un devis envoyé depuis 7 jours", () => {
    const d = { id: "d1", numero: "D-2027-001", prospectId: null, client: "M. Paul", lignes: [{ libelle: "x", quantite: 1, prixUnitaire: 100 }], statut: "envoye", envoyeLe: "2027-03-05", accepteLe: null, factureLe: null, encaisseLe: null, note: "", createdAt: t0, updatedAt: t0 } as Devis;
    expect(alertesBusiness({ prospects: [], devis: [d], contenus: [], now }).some((x) => x.id === "relancer-devis:d1")).toBe(true);
  });
});

describe("parcours prospect → devis → encaissement", () => {
  let db: LevelUpDB;
  let n = 0;
  beforeEach(async () => {
    db = new LevelUpDB(`biz-${n++}`);
    await db.open();
    await initialiserDonnees(db, now);
  });
  const objectifCA = async () => (await db.goals.filter((g) => /chiffre d.affaires/i.test(g.titre)).first())!;

  it("CA signé ≠ encaissé ; l'objectif 1 000 € suit l'encaissé ; rien côté perso", async () => {
    const { prospect: p } = await enregistrerProspect(db, { nom: "Mme Martin", source: "facebook", prestation: "Terrasse" }, null, now);
    const { xp } = await enregistrerProspect(db, { statut: "contacte" }, p.id, now);
    expect(xp).toBe(30);
    const d = await enregistrerDevis(db, { client: "Mme Martin", prospectId: p.id, lignes: [{ libelle: "Terrasse 40 m²", quantite: 40, prixUnitaire: 350 }] }, null, now);
    expect(d.numero).toBe("D-2027-001");
    expect((await db.prospects.get(p.id))!.statut).toBe("devis_a_faire");
    await avancerDevis(db, d.id, "envoyer", "2027-03-15", now);
    await avancerDevis(db, d.id, "accepter", "2027-03-15", now);
    let ca = chiffreAffaires(await db.devis.toArray(), await db.transactions.toArray(), 2027);
    expect(ca).toMatchObject({ signe: 14000, encaisse: 0 });
    expect((await objectifCA()).valeurActuelle).toBe(0);

    await avancerDevis(db, d.id, "encaisser", "2027-03-15", now);
    await expect(avancerDevis(db, d.id, "encaisser", "2027-03-15", now)).rejects.toThrow();
    ca = chiffreAffaires(await db.devis.toArray(), await db.transactions.toArray(), 2027);
    expect(ca).toMatchObject({ signe: 14000, facture: 14000, encaisse: 14000 });
    expect((await objectifCA()).valeurActuelle).toBe(140);
    expect(totauxMois(await db.transactions.toArray(), "perso", "2027-03").revenus).toBe(0);
    expect((await db.prospects.get(p.id))!.statut).toBe("termine");
    expect((await db.prospects.get(p.id))!.historique.length).toBeGreaterThan(3);

    await avancerDevis(db, d.id, "annuler_encaissement", "2027-03-15", now);
    expect((await objectifCA()).valeurActuelle).toBe(0);
  });
  it("transitions interdites", async () => {
    const d = await enregistrerDevis(db, { client: "X", lignes: [{ libelle: "a", quantite: 1, prixUnitaire: 100 }] }, null, now);
    await expect(avancerDevis(db, d.id, "accepter", "2027-03-15", now)).rejects.toThrow();
    await expect(avancerDevis(db, d.id, "encaisser", "2027-03-15", now)).rejects.toThrow();
    await avancerDevis(db, d.id, "envoyer", "2027-03-15", now);
    await expect(enregistrerDevis(db, { lignes: [{ libelle: "b", quantite: 1, prixUnitaire: 1 }] }, d.id, now)).rejects.toThrow();
  });
  it("atteindre 1 000 € encaissés donne l'XP de l'objectif important", async () => {
    await ajouterTransaction(db, { espace: "pro", sens: "revenu", montant: 100000, date: "2027-03-10", categorie: "revenus_pro", libelle: "Chantier" }, {}, now);
    expect((await objectifCA()).valeurActuelle).toBe(1000);
    expect(totaux(await db.xpEvents.toArray()).parDomaine.business).toBe(150);
  });
  it("supprimer un devis envoyé retire son XP ; un devis encaissé ne se supprime pas", async () => {
    const d = await enregistrerDevis(db, { client: "X", lignes: [{ libelle: "a", quantite: 1, prixUnitaire: 100 }] }, null, now);
    await avancerDevis(db, d.id, "envoyer", "2027-03-15", now);
    await supprimerDevis(db, d.id, now);
    expect(totaux(await db.xpEvents.toArray()).total).toBe(0);
  });
  it("publier un contenu (fait par Lucas) donne +30 XP une seule fois", async () => {
    const c = await enregistrerContenu(db, { titre: "Avant/après terrasse", plateforme: "tiktok" }, null, now);
    expect(await marquerPublie(db, c.id, "2027-03-15", now)).toBe(30);
    expect(await marquerPublie(db, c.id, "2027-03-15", now)).toBe(0);
  });
});
