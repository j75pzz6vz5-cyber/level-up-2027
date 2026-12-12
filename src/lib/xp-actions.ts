import { cleJour } from "./dates";
import { type LevelUpDB, REGLAGES, lireReglage, maintenantIso } from "./db";
import { type DomaineXp, type TypeXp, type XpEvent, XpEventSchema } from "./schemas";
import { type Bareme, type RegleXp, deciderGain, fusionnerBareme, idXp } from "./xp";

/** Écritures d'XP. À appeler DANS la transaction de l'action qui les déclenche. */

export async function lireBareme(db: LevelUpDB): Promise<Bareme> {
  return fusionnerBareme(await lireReglage<Partial<Record<TypeXp, Partial<RegleXp>>> | null>(db, REGLAGES.bareme, null));
}

export interface Gain {
  type: TypeXp;
  sourceId: string;
  domaine: DomaineXp;
  libelle: string;
}

/** Enregistre un gain (idempotent). Renvoie l'XP gagnée (0 si déjà acquise ou plafond atteint). */
export async function gagnerXp(db: LevelUpDB, g: Gain, now = new Date()): Promise<number> {
  const jour = cleJour(now);
  const id = idXp(g.type, g.sourceId);
  const [bareme, memeJour, meme] = await Promise.all([
    lireBareme(db),
    db.xpEvents.where("jour").equals(jour).toArray(),
    db.xpEvents.get(id),
  ]);
  const existants = [...memeJour, ...(meme && meme.jour !== jour ? [meme] : [])];
  const d = deciderGain({ type: g.type, sourceId: g.sourceId, jour, bareme, existants });
  if (d.action === "ignorer") return 0;
  const t = maintenantIso(now);
  const ev: XpEvent = XpEventSchema.parse({
    id,
    type: g.type,
    sourceId: g.sourceId,
    domaine: g.domaine,
    montant: d.montant,
    libelle: g.libelle,
    jour,
    plafonne: d.plafonne,
    statut: "acquis",
    createdAt: meme?.createdAt ?? t,
    updatedAt: t,
  });
  await db.xpEvents.put(ev);
  return d.montant;
}

/** Annule un gain (l'XP disparaît, la ligne reste dans l'historique). */
export async function annulerXp(db: LevelUpDB, type: TypeXp, sourceId: string, now = new Date()): Promise<void> {
  const ev = await db.xpEvents.get(idXp(type, sourceId));
  if (!ev || ev.statut === "annule") return;
  await db.xpEvents.put({ ...ev, statut: "annule", updatedAt: maintenantIso(now) });
}

/** Tables à inclure dans une transaction qui touche à l'XP. */
export const tablesXp = (db: LevelUpDB) => [db.xpEvents, db.settings];
