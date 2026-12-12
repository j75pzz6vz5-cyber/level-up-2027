import type { EntityTable, IDType } from "dexie";
import type { z } from "zod";
import { syncXpObjectif } from "./actions";
import { cleJour } from "./dates";
import { type LevelUpDB, REGLAGES, lireReglage, maintenantIso, nouvelId } from "./db";
import { cleMoisDe, doublonProbable, etatBudget, joursDansMois, seuilsAtteints, versesDuMois } from "./finances";
import {
  type Achat, AchatSchema, AlerteSchema, BudgetSchema, type Categorie, type ChargeFixe, ChargeFixeSchema, type Epargne,
  EpargneSchema, type EspaceFinance, type Tenue, TenueSchema, type Transaction, TransactionSchema, type Versement,
  VersementSchema, type Vetement, VetementSchema, type VieItem, VieItemSchema,
} from "./schemas";
import { annulerXp, gagnerXp, tablesXp } from "./xp-actions";

/**
 * Actions de la phase 3 : finances (perso/pro), épargne, achats, dressing, vie perso.
 * L'interface passe TOUJOURS par ces fonctions (validation Zod + transactions).
 */

type Ligne = { id: string; createdAt: string; updatedAt: string };

/** Crée ou met à jour une ligne validée par son schéma. */
async function enregistrer<T extends Ligne>(
  table: EntityTable<T, "id">,
  schema: z.ZodType<T>,
  champs: Partial<NoInfer<T>>,
  id: string | null,
  now: Date,
): Promise<T> {
  const t = maintenantIso(now);
  const avant = id ? await table.get(id as IDType<T, "id">) : undefined;
  if (id && !avant) throw new Error("Élément introuvable");
  const ligne = schema.parse({ ...(avant ?? {}), ...champs, id: id ?? nouvelId(), createdAt: avant?.createdAt ?? t, updatedAt: t });
  await table.put(ligne);
  return ligne;
}

async function tracerSuppression(db: LevelUpDB, table: string, rowId: string, now: Date) {
  await db.tombstones.put({ id: `${table}:${rowId}`, table, rowId, deletedAt: maintenantIso(now) });
}

async function supprimerLigne(db: LevelUpDB, nom: "transactions" | "charges" | "budgets" | "achats" | "vetements" | "tenues" | "vie", id: string, now: Date) {
  await db.transaction("rw", db.table(nom), db.tombstones, async () => {
    await db.table(nom).delete(id);
    await tracerSuppression(db, nom, id, now);
  });
}

// ── Opérations (revenus / dépenses) ─────────────────────────────────────────

export type ChampsTransaction = Pick<Transaction, "espace" | "sens" | "montant" | "date" | "categorie" | "libelle"> &
  Partial<Pick<Transaction, "moyen" | "note">>;

/**
 * Ajoute une opération. Si un doublon probable existe et que `forcer` est faux,
 * rien n'est enregistré et le doublon est renvoyé pour demander confirmation.
 */
const tablesOperation = (db: LevelUpDB) => [db.transactions, db.budgets, db.alertes, db.goals, db.steps, db.tombstones, ...tablesXp(db)];

export async function ajouterTransaction(db: LevelUpDB, c: ChampsTransaction, opts: { forcer?: boolean } = {}, now = new Date()) {
  return db.transaction("rw", tablesOperation(db), async () => {
    if (!opts.forcer) {
      const proches = await db.transactions.where("espace").equals(c.espace).toArray();
      const d = doublonProbable(c, proches);
      if (d) return { ok: false as const, doublon: d };
    }
    const t = await enregistrer(db.transactions, TransactionSchema, { ...c, chargeId: null }, null, now);
    const alertes = await verifierAlertes(db, c.espace, t.date.slice(0, 7), now);
    if (t.espace === "pro") await syncObjectifCA(db, now);
    return { ok: true as const, transaction: t, alertes };
  });
}

export async function modifierTransaction(db: LevelUpDB, id: string, c: Partial<ChampsTransaction>, now = new Date()) {
  return db.transaction("rw", tablesOperation(db), async () => {
    const t = await enregistrer(db.transactions, TransactionSchema, c, id, now);
    await verifierAlertes(db, t.espace, t.date.slice(0, 7), now);
    await syncObjectifCA(db, now);
    return t;
  });
}

export async function supprimerTransaction(db: LevelUpDB, id: string, now = new Date()) {
  await db.transaction("rw", tablesOperation(db), async () => {
    await db.transactions.delete(id);
    await tracerSuppression(db, "transactions", id, now);
    await syncObjectifCA(db, now);
  });
}

/**
 * L'objectif « 1 000 € de chiffre d'affaires » suit le CA PRO réellement encaissé
 * sur l'année cible (revenus pro). XP « objectif important » si atteint.
 */
export async function syncObjectifCA(db: LevelUpDB, now = new Date()) {
  const g = await db.goals.filter((x) => x.domainId === "business" && x.type === "quantitatif" && /chiffre d.affaires/i.test(x.titre)).first();
  if (!g) return;
  const annee = String(await lireReglage(db, REGLAGES.anneeCible, 2027));
  const encaisse = (await db.transactions.where("espace").equals("pro").toArray())
    .filter((t) => t.sens === "revenu" && t.date.startsWith(annee))
    .reduce((s, t) => s + t.montant, 0);
  const val = Math.floor(encaisse / 100);
  if (g.valeurActuelle === val) return;
  const goal = { ...g, valeurActuelle: val, updatedAt: maintenantIso(now) };
  await db.goals.put(goal);
  await syncXpObjectif(db, goal, now);
}

// ── Budgets et alertes (70 / 90 / 100 %, une fois par seuil et par mois) ────

export async function definirBudget(db: LevelUpDB, espace: EspaceFinance, categorie: Categorie, plafond: number, now = new Date()) {
  const b = BudgetSchema.parse({ id: `${espace}:${categorie}`, espace, categorie, plafond, updatedAt: maintenantIso(now) });
  await db.transaction("rw", [db.budgets, db.transactions, db.alertes], async () => {
    await db.budgets.put(b);
    await verifierAlertes(db, espace, cleMoisDe(now), now);
  });
  return b;
}

export const supprimerBudget = (db: LevelUpDB, id: string, now = new Date()) => supprimerLigne(db, "budgets", id, now);

/** Crée les alertes manquantes (jamais deux fois la même). Renvoie les nouvelles. */
export async function verifierAlertes(db: LevelUpDB, espace: EspaceFinance, mois: string, now = new Date()) {
  const [budgets, transactions] = await Promise.all([
    db.budgets.where("espace").equals(espace).toArray(),
    db.transactions.where("espace").equals(espace).toArray(),
  ]);
  const nouvelles = [];
  for (const b of budgets) {
    const e = etatBudget(b, transactions, mois, now);
    for (const seuil of seuilsAtteints(e.part)) {
      const id = `budget:${b.id}:${mois}:${seuil}`;
      if (await db.alertes.get(id)) continue;
      const t = maintenantIso(now);
      // Un seul message visible : les seuils plus bas du même mois passent en « vu ».
      for (const bas of [70, 90].filter((x) => x < seuil)) {
        const ancienne = await db.alertes.get(`budget:${b.id}:${mois}:${bas}`);
        if (ancienne && !ancienne.vue) await db.alertes.put({ ...ancienne, vue: true, updatedAt: t });
      }
      const a = AlerteSchema.parse({ id, type: "budget", budgetId: b.id, mois, seuil, vue: false, createdAt: t, updatedAt: t });
      await db.alertes.put(a);
      nouvelles.push(a);
    }
  }
  return nouvelles;
}

export async function marquerAlerteVue(db: LevelUpDB, id: string, now = new Date()) {
  const a = await db.alertes.get(id);
  if (a) await db.alertes.put({ ...a, vue: true, updatedAt: maintenantIso(now) });
}

// ── Charges fixes ───────────────────────────────────────────────────────────

export type ChampsCharge = Pick<ChargeFixe, "espace" | "libelle" | "montant" | "categorie" | "jourDuMois">;

export const enregistrerCharge = (db: LevelUpDB, c: Partial<ChampsCharge & { actif: boolean }>, id: string | null = null, now = new Date()) =>
  enregistrer(db.charges, ChargeFixeSchema, { actif: true, ...c }, id, now);

export const supprimerCharge = (db: LevelUpDB, id: string, now = new Date()) => supprimerLigne(db, "charges", id, now);

/** Marque une charge comme payée pour un mois : crée la dépense correspondante (une seule fois). */
export async function payerCharge(db: LevelUpDB, chargeId: string, mois: string, now = new Date()) {
  return db.transaction("rw", [db.charges, db.transactions, db.budgets, db.alertes], async () => {
    const c = await db.charges.get(chargeId);
    if (!c) throw new Error("Charge introuvable");
    const id = `charge:${chargeId}:${mois}`;
    if (await db.transactions.get(id)) return;
    const jour = String(Math.min(c.jourDuMois, joursDansMois(mois))).padStart(2, "0");
    const t = maintenantIso(now);
    await db.transactions.put(
      TransactionSchema.parse({
        id, espace: c.espace, sens: "depense", montant: c.montant, date: `${mois}-${jour}`, categorie: c.categorie,
        libelle: c.libelle, moyen: "prelevement", note: "Charge fixe", chargeId, createdAt: t, updatedAt: t,
      }),
    );
    await verifierAlertes(db, c.espace, mois, now);
  });
}

export async function annulerPaiementCharge(db: LevelUpDB, chargeId: string, mois: string, now = new Date()) {
  await supprimerLigne(db, "transactions", `charge:${chargeId}:${mois}`, now);
}

// ── Épargne ─────────────────────────────────────────────────────────────────

export type ChampsEpargne = Pick<Epargne, "nom" | "budgetTotal" | "montantInitial" | "epargneMensuellePrevue" | "dateLimite"> &
  Partial<Pick<Epargne, "goalId">>;

const tablesEpargne = (db: LevelUpDB) => [db.epargnes, db.versements, db.tombstones, ...tablesXp(db)];

export async function enregistrerEpargne(db: LevelUpDB, c: Partial<ChampsEpargne & { statut: Epargne["statut"] }>, id: string | null = null, now = new Date()) {
  return db.transaction("rw", tablesEpargne(db), async () => {
    const e = await enregistrer(db.epargnes, EpargneSchema, { statut: "actif", ...c }, id, now);
    return synchroniserEpargne(db, e.id, now);
  });
}

export async function supprimerEpargne(db: LevelUpDB, id: string, now = new Date()) {
  await db.transaction("rw", tablesEpargne(db), async () => {
    const vs = await db.versements.where("epargneId").equals(id).primaryKeys();
    for (const v of vs) await tracerSuppression(db, "versements", v, now);
    await db.versements.bulkDelete(vs);
    await db.epargnes.delete(id);
    await tracerSuppression(db, "epargnes", id, now);
  });
}

export type ChampsVersement = Pick<Versement, "epargneId" | "date" | "montant"> & Partial<Pick<Versement, "note">>;

/** Ajoute ou modifie un versement RÉEL (jamais créé automatiquement à partir du prévu). */
export async function enregistrerVersement(db: LevelUpDB, c: Partial<ChampsVersement>, id: string | null = null, now = new Date()) {
  if (c.date && c.date > cleJour(now)) throw new Error("Un versement ne peut pas être dans le futur.");
  return db.transaction("rw", tablesEpargne(db), async () => {
    const v = await enregistrer(db.versements, VersementSchema, c, id, now);
    const r = await synchroniserEpargne(db, v.epargneId, now);
    return { versement: v, xp: r.xp };
  });
}

export async function supprimerVersement(db: LevelUpDB, id: string, now = new Date()) {
  await db.transaction("rw", tablesEpargne(db), async () => {
    const v = await db.versements.get(id);
    if (!v) return;
    await db.versements.delete(id);
    await tracerSuppression(db, "versements", id, now);
    await synchroniserEpargne(db, v.epargneId, now);
  });
}

/**
 * Recalcule le statut et l'XP d'un objectif d'épargne :
 * - « Épargne mensuelle réalisée » (+25) si les versements du mois atteignent le prévu ;
 * - objectif atteint (+150) une seule fois ; retiré si on repasse en dessous.
 */
async function synchroniserEpargne(db: LevelUpDB, id: string, now: Date): Promise<{ epargne: Epargne; xp: number }> {
  const e = await db.epargnes.get(id);
  if (!e) throw new Error("Objectif d'épargne introuvable");
  const vs = await db.versements.where("epargneId").equals(id).toArray();
  const total = e.montantInitial + vs.reduce((s, v) => s + v.montant, 0);
  let xp = 0;
  const mois = cleMoisDe(now);
  const source = `${id}:${mois}`;
  if (e.epargneMensuellePrevue > 0 && versesDuMois(vs, mois) >= e.epargneMensuellePrevue) {
    xp += await gagnerXp(db, { type: "epargne", sourceId: source, domaine: "finances", libelle: `Épargne du mois : ${e.nom}` }, now);
  } else await annulerXp(db, "epargne", source, now);

  let statut = e.statut;
  if (total >= e.budgetTotal && e.statut === "actif") statut = "atteint";
  if (total < e.budgetTotal && e.statut === "atteint") statut = "actif";
  if (statut === "atteint") {
    xp += await gagnerXp(db, { type: "objectif_important", sourceId: `epargne:${id}`, domaine: "finances", libelle: `Objectif d'épargne atteint : ${e.nom}` }, now);
  } else if (statut === "actif") await annulerXp(db, "objectif_important", `epargne:${id}`, now);
  const epargne = statut === e.statut ? e : { ...e, statut, updatedAt: maintenantIso(now) };
  if (epargne !== e) await db.epargnes.put(epargne);
  return { epargne, xp };
}

// ── Mes Achats ──────────────────────────────────────────────────────────────

export type ChampsAchat = Pick<Achat, "nom" | "prix" | "priorite"> & Partial<Pick<Achat, "prixMax" | "categorie" | "dateSouhaitee" | "note">>;

export const enregistrerAchat = (db: LevelUpDB, c: Partial<ChampsAchat & Pick<Achat, "statut" | "moisPrevu">>, id: string | null = null, now = new Date()) =>
  enregistrer(db.achats, AchatSchema, { statut: "envie", ...c }, id, now);

export const supprimerAchat = (db: LevelUpDB, id: string, now = new Date()) => supprimerLigne(db, "achats", id, now);

/** L'utilisateur accepte (ou change) le mois proposé. null = retour en simple envie. */
export const planifierAchat = (db: LevelUpDB, id: string, mois: string | null, now = new Date()) =>
  enregistrerAchat(db, { moisPrevu: mois, statut: mois ? "planifie" : "envie" }, id, now);

/** Achat réellement fait : statut « acheté » + dépense perso enregistrée (une seule fois). */
export async function marquerAchete(db: LevelUpDB, id: string, montant: number, date: string, now = new Date()) {
  await db.transaction("rw", [db.achats, db.transactions, db.budgets, db.alertes], async () => {
    const a = await enregistrerAchat(db, { statut: "achete" }, id, now);
    const t = maintenantIso(now);
    await db.transactions.put(
      TransactionSchema.parse({
        id: `achat:${id}`, espace: "perso", sens: "depense", montant, date, categorie: a.categorie, libelle: a.nom,
        moyen: "carte", note: "Depuis Mes Achats", chargeId: null, createdAt: t, updatedAt: t,
      }),
    );
    await verifierAlertes(db, "perso", date.slice(0, 7), now);
  });
}

// ── Style & Dressing ────────────────────────────────────────────────────────

export const enregistrerVetement = (db: LevelUpDB, c: Partial<Omit<Vetement, "id" | "createdAt" | "updatedAt">>, id: string | null = null, now = new Date()) =>
  enregistrer(db.vetements, VetementSchema, c, id, now);

export async function supprimerVetement(db: LevelUpDB, id: string, now = new Date()) {
  await db.transaction("rw", db.vetements, db.tenues, db.tombstones, async () => {
    await db.vetements.delete(id);
    await tracerSuppression(db, "vetements", id, now);
    // Retire le vêtement des tenues qui l'utilisaient.
    for (const t of await db.tenues.toArray()) {
      if (t.vetementIds.includes(id)) await db.tenues.put({ ...t, vetementIds: t.vetementIds.filter((x) => x !== id), updatedAt: maintenantIso(now) });
    }
  });
}

/** Ajoute un vêtement manquant à « Mes Achats » (catégorie vêtements). */
export async function vetementVersAchats(db: LevelUpDB, id: string, now = new Date()) {
  const v = await db.vetements.get(id);
  if (!v) throw new Error("Vêtement introuvable");
  if (!v.prix) throw new Error("Indique d'abord un prix estimé.");
  return enregistrerAchat(db, { nom: v.nom, prix: v.prix, priorite: 2, categorie: "vetements", note: "Depuis le dressing" }, null, now);
}

export const enregistrerTenue = (db: LevelUpDB, c: Partial<Omit<Tenue, "id" | "createdAt" | "updatedAt">>, id: string | null = null, now = new Date()) =>
  enregistrer(db.tenues, TenueSchema, c, id, now);

export const supprimerTenue = (db: LevelUpDB, id: string, now = new Date()) => supprimerLigne(db, "tenues", id, now);

// ── Vie personnelle ─────────────────────────────────────────────────────────

export const enregistrerVie = (db: LevelUpDB, c: Partial<Omit<VieItem, "id" | "createdAt" | "updatedAt">>, id: string | null = null, now = new Date()) =>
  enregistrer(db.vie, VieItemSchema, c, id, now);

export const supprimerVie = (db: LevelUpDB, id: string, now = new Date()) => supprimerLigne(db, "vie", id, now);

/** Relation : « j'ai pris des nouvelles aujourd'hui ». */
export const contactPris = (db: LevelUpDB, id: string, now = new Date()) => enregistrerVie(db, { date: cleJour(now) }, id, now);
