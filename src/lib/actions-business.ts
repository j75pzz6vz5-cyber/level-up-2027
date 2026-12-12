import { syncObjectifCA } from "./actions-vie";
import { LIBELLE_STATUT, prochainNumero, totalDevis } from "./business";
import { cleJour } from "./dates";
import { type LevelUpDB, maintenantIso, nouvelId } from "./db";
import {
  type Contenu, ContenuSchema, type Devis, DevisSchema, type Prospect, ProspectSchema, type StatutProspect, TransactionSchema,
} from "./schemas";
import { annulerXp, gagnerXp, tablesXp } from "./xp-actions";

/**
 * Actions du module Business (ClairetNet'Eco43). Données 100 % pro.
 * Aucun message n'est envoyé : l'app prépare, Lucas envoie lui-même.
 */

async function trace(db: LevelUpDB, table: string, rowId: string, now: Date) {
  await db.tombstones.put({ id: `${table}:${rowId}`, table, rowId, deletedAt: maintenantIso(now) });
}

// ── Prospects ───────────────────────────────────────────────────────────────

export type ChampsProspect = Pick<Prospect, "nom" | "source"> &
  Partial<Pick<Prospect, "contact" | "commune" | "prestation" | "description" | "budgetAnnonce" | "statut" | "relance">>;

/** Crée ou modifie un prospect. Chaque changement de statut est noté dans l'historique. Passer à « Contacté » = +XP business (une fois). */
export async function enregistrerProspect(db: LevelUpDB, c: Partial<ChampsProspect>, id: string | null = null, now = new Date()) {
  return db.transaction("rw", [db.prospects, ...tablesXp(db)], async () => {
    const t = maintenantIso(now);
    const avant = id ? await db.prospects.get(id) : undefined;
    if (id && !avant) throw new Error("Prospect introuvable");
    const statut = c.statut ?? avant?.statut ?? "nouveau";
    const historique = [...(avant?.historique ?? [])];
    if (!avant) historique.push({ date: t, texte: `Ajouté (${LIBELLE_STATUT[statut]})` });
    else if (avant.statut !== statut) historique.push({ date: t, texte: `Statut : ${LIBELLE_STATUT[avant.statut]} → ${LIBELLE_STATUT[statut]}` });
    const p = ProspectSchema.parse({ ...(avant ?? {}), ...c, statut, historique, id: id ?? nouvelId(), createdAt: avant?.createdAt ?? t, updatedAt: t });
    await db.prospects.put(p);
    let xp = 0;
    if (statut === "contacte" && avant?.statut !== "contacte") {
      xp = await gagnerXp(db, { type: "business", sourceId: `contact:${p.id}`, domaine: "business", libelle: `Prospect contacté : ${p.nom}` }, now);
    }
    return { prospect: p, xp };
  });
}

export async function noterProspect(db: LevelUpDB, id: string, texte: string, now = new Date()) {
  const p = await db.prospects.get(id);
  if (!p || !texte.trim()) return;
  await db.prospects.put(ProspectSchema.parse({ ...p, historique: [...p.historique, { date: maintenantIso(now), texte: texte.trim().slice(0, 300) }], updatedAt: maintenantIso(now) }));
}

export async function supprimerProspect(db: LevelUpDB, id: string, now = new Date()) {
  await db.transaction("rw", db.prospects, db.devis, db.tombstones, async () => {
    await db.prospects.delete(id);
    await trace(db, "prospects", id, now);
    // Les devis restent (historique du CA) mais ne pointent plus vers le prospect.
    for (const d of await db.devis.where("prospectId").equals(id).toArray()) await db.devis.put({ ...d, prospectId: null, updatedAt: maintenantIso(now) });
  });
}

async function statutProspect(db: LevelUpDB, prospectId: string | null, statut: StatutProspect, now: Date) {
  if (!prospectId) return;
  const p = await db.prospects.get(prospectId);
  if (!p || p.statut === statut) return;
  const t = maintenantIso(now);
  await db.prospects.put({ ...p, statut, historique: [...p.historique, { date: t, texte: `Statut : ${LIBELLE_STATUT[p.statut]} → ${LIBELLE_STATUT[statut]}` }], updatedAt: t });
}

// ── Devis et factures ───────────────────────────────────────────────────────

export type ChampsDevis = Pick<Devis, "client" | "lignes"> & Partial<Pick<Devis, "prospectId" | "note">>;

const tablesDevis = (db: LevelUpDB) => [db.devis, db.prospects, db.transactions, db.goals, db.steps, db.tombstones, ...tablesXp(db)];

export async function enregistrerDevis(db: LevelUpDB, c: Partial<ChampsDevis>, id: string | null = null, now = new Date()) {
  return db.transaction("rw", tablesDevis(db), async () => {
    const t = maintenantIso(now);
    const avant = id ? await db.devis.get(id) : undefined;
    if (id && !avant) throw new Error("Devis introuvable");
    if (avant && avant.statut !== "brouillon" && c.lignes) throw new Error("Un devis envoyé ne se modifie plus : crée un nouveau devis.");
    const numero = avant?.numero ?? prochainNumero(await db.devis.toArray(), now.getFullYear());
    const d = DevisSchema.parse({ statut: "brouillon", ...(avant ?? {}), ...c, numero, id: id ?? nouvelId(), createdAt: avant?.createdAt ?? t, updatedAt: t });
    await db.devis.put(d);
    if (!avant) await statutProspect(db, d.prospectId, "devis_a_faire", now);
    return d;
  });
}

export async function supprimerDevis(db: LevelUpDB, id: string, now = new Date()) {
  await db.transaction("rw", tablesDevis(db), async () => {
    const d = await db.devis.get(id);
    if (!d) return;
    if (d.encaisseLe) throw new Error("Ce devis est encaissé : annule d'abord l'encaissement.");
    await db.devis.delete(id);
    await trace(db, "devis", id, now);
    await annulerXp(db, "business", `devis:${id}`, now);
  });
}

export type EtapeDevis = "envoyer" | "accepter" | "refuser" | "facturer" | "encaisser" | "annuler_encaissement";

/**
 * Fait avancer un devis. « Envoyer » veut dire : Lucas l'a envoyé LUI-MÊME (l'app n'envoie rien).
 * Encaisser crée le revenu PRO correspondant (une seule fois) et met à jour l'objectif de CA.
 */
export async function avancerDevis(db: LevelUpDB, id: string, etape: EtapeDevis, date = cleJour(new Date()), now = new Date()) {
  if (date > cleJour(now)) throw new Error("La date ne peut pas être dans le futur.");
  return db.transaction("rw", tablesDevis(db), async () => {
    const d = await db.devis.get(id);
    if (!d) throw new Error("Devis introuvable");
    const t = maintenantIso(now);
    let maj: Partial<Devis> = {};
    let xp = 0;
    switch (etape) {
      case "envoyer":
        if (d.statut !== "brouillon") throw new Error("Ce devis est déjà envoyé.");
        maj = { statut: "envoye", envoyeLe: date };
        await statutProspect(db, d.prospectId, "devis_envoye", now);
        xp = await gagnerXp(db, { type: "business", sourceId: `devis:${id}`, domaine: "business", libelle: `Devis envoyé : ${d.numero}` }, now);
        break;
      case "accepter":
        if (d.statut !== "envoye" && d.statut !== "refuse") throw new Error("Envoie d'abord le devis.");
        maj = { statut: "accepte", accepteLe: date };
        await statutProspect(db, d.prospectId, "devis_accepte", now);
        break;
      case "refuser":
        if (d.statut !== "envoye") throw new Error("Seul un devis envoyé peut être refusé.");
        maj = { statut: "refuse" };
        await statutProspect(db, d.prospectId, "devis_refuse", now);
        break;
      case "facturer":
        if (d.statut !== "accepte") throw new Error("Seul un devis accepté peut être facturé.");
        maj = { factureLe: date };
        break;
      case "encaisser": {
        if (d.statut !== "accepte") throw new Error("Seul un devis accepté peut être encaissé.");
        if (d.encaisseLe) throw new Error("Déjà encaissé.");
        maj = { encaisseLe: date, factureLe: d.factureLe ?? date };
        await db.transactions.put(
          TransactionSchema.parse({
            id: `devis:${id}`, espace: "pro", sens: "revenu", montant: totalDevis(d.lignes), date, categorie: "revenus_pro",
            libelle: `${d.client} (${d.numero})`, moyen: "virement", note: "Encaissement de devis", chargeId: null, createdAt: t, updatedAt: t,
          }),
        );
        await statutProspect(db, d.prospectId, "termine", now);
        break;
      }
      case "annuler_encaissement":
        maj = { encaisseLe: null };
        await db.transactions.delete(`devis:${id}`);
        await trace(db, "transactions", `devis:${id}`, now);
        break;
    }
    const nd = DevisSchema.parse({ ...d, ...maj, updatedAt: t });
    await db.devis.put(nd);
    if (etape === "encaisser" || etape === "annuler_encaissement") await syncObjectifCA(db, now);
    return { devis: nd, xp };
  });
}

// ── Contenus (TikTok / Facebook) ────────────────────────────────────────────

export type ChampsContenu = Pick<Contenu, "titre" | "plateforme"> & Partial<Pick<Contenu, "accroche" | "texte" | "datePrevue" | "statut">>;

export async function enregistrerContenu(db: LevelUpDB, c: Partial<ChampsContenu>, id: string | null = null, now = new Date()) {
  const t = maintenantIso(now);
  const avant = id ? await db.contenus.get(id) : undefined;
  if (id && !avant) throw new Error("Contenu introuvable");
  const x = ContenuSchema.parse({ statut: "idee", ...(avant ?? {}), ...c, id: id ?? nouvelId(), createdAt: avant?.createdAt ?? t, updatedAt: t });
  await db.contenus.put(x);
  return x;
}

/** Lucas a publié LUI-MÊME le contenu (l'app ne publie rien) : +XP business. */
export async function marquerPublie(db: LevelUpDB, id: string, date = cleJour(new Date()), now = new Date()) {
  return db.transaction("rw", [db.contenus, ...tablesXp(db)], async () => {
    const c = await db.contenus.get(id);
    if (!c) throw new Error("Contenu introuvable");
    await db.contenus.put({ ...c, statut: "publie", publieLe: date, updatedAt: maintenantIso(now) });
    return gagnerXp(db, { type: "business", sourceId: `contenu:${id}`, domaine: "business", libelle: `Publication : ${c.titre}` }, now);
  });
}

export async function supprimerContenu(db: LevelUpDB, id: string, now = new Date()) {
  await db.transaction("rw", db.contenus, db.tombstones, async () => {
    await db.contenus.delete(id);
    await trace(db, "contenus", id, now);
  });
}
