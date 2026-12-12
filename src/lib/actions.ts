import { cleJour } from "./dates";
import { progressionObjectif } from "./goals";
import { annulerXp, gagnerXp, tablesXp } from "./xp-actions";
import { domaineXpDeObjectif } from "./xp";
import { type LevelUpDB, maintenantIso, nouvelId } from "./db";
import {
  type BilanSoir,
  BilanSoirSchema,
  type CategorieCitation,
  type Day,
  DaySchema,
  type Goal,
  GoalSchema,
  QuoteSchema,
  StepSchema,
} from "./schemas";

/**
 * Actions centralisées : l'interface (et plus tard l'assistant vocal) passent
 * TOUJOURS par ces fonctions pour modifier les données. Chaque action vérifie
 * les données (Zod) et met à jour `updatedAt`.
 */

async function tombe(db: LevelUpDB, table: string, rowId: string, now: Date) {
  await db.tombstones.put({ id: `${table}:${rowId}`, table, rowId, deletedAt: maintenantIso(now) });
}

// ── Objectifs ────────────────────────────────────────────────────────────────

export type ChampsObjectif = Omit<Goal, "id" | "createdAt" | "updatedAt" | "ordre">;

export async function creerObjectif(db: LevelUpDB, champs: ChampsObjectif, now = new Date()): Promise<Goal> {
  const ordre = (await db.goals.where("domainId").equals(champs.domainId).count()) ?? 0;
  const t = maintenantIso(now);
  const goal = GoalSchema.parse({ ...champs, id: nouvelId(), ordre, createdAt: t, updatedAt: t });
  await db.goals.add(goal);
  return goal;
}

export async function modifierObjectif(
  db: LevelUpDB,
  id: string,
  champs: Partial<ChampsObjectif>,
  now = new Date(),
): Promise<Goal> {
  const actuel = await db.goals.get(id);
  if (!actuel) throw new Error("Objectif introuvable");
  const goal = GoalSchema.parse({ ...actuel, ...champs, updatedAt: maintenantIso(now) });
  if (goal.echeance < goal.dateDebut) throw new Error("L'échéance doit être après la date de début.");
  await db.transaction("rw", [db.goals, db.steps, ...tablesXp(db)], async () => {
    await db.goals.put(goal);
    await syncXpObjectif(db, goal, now);
  });
  return goal;
}

/** +XP « objectif important atteint » (importance ≥ 2), retirée si l'objectif n'est plus atteint. */
export async function syncXpObjectif(db: LevelUpDB, goal: Goal, now: Date) {
  const steps = await db.steps.where("goalId").equals(goal.id).toArray();
  const p = progressionObjectif(goal, steps);
  const atteint = goal.statut === "atteint" || (goal.type === "quantitatif" && p !== null && p >= 1);
  if (atteint && goal.importance >= 2 && goal.statut !== "abandonne") {
    await gagnerXp(db, { type: "objectif_important", sourceId: goal.id, domaine: domaineXpDeObjectif(goal.domainId), libelle: goal.titre }, now);
  } else {
    await annulerXp(db, "objectif_important", goal.id, now);
  }
}

/** Supprime un objectif ET ses étapes. */
export async function supprimerObjectif(db: LevelUpDB, id: string, now = new Date()): Promise<void> {
  await db.transaction("rw", db.goals, db.steps, db.tombstones, async () => {
    const etapes = await db.steps.where("goalId").equals(id).toArray();
    for (const e of etapes) await tombe(db, "steps", e.id, now);
    await db.steps.bulkDelete(etapes.map((e) => e.id));
    await db.goals.delete(id);
    await tombe(db, "goals", id, now);
  });
}

// ── Étapes ───────────────────────────────────────────────────────────────────

export async function ajouterEtape(db: LevelUpDB, goalId: string, titre: string, now = new Date()) {
  const ordre = await db.steps.where("goalId").equals(goalId).count();
  const t = maintenantIso(now);
  const step = StepSchema.parse({ id: nouvelId(), goalId, titre, fait: false, faitLe: null, ordre, createdAt: t, updatedAt: t });
  await db.steps.add(step);
  return step;
}

export async function basculerEtape(db: LevelUpDB, id: string, now = new Date()) {
  await db.transaction("rw", [db.steps, db.goals, ...tablesXp(db)], async () => {
    const s = await db.steps.get(id);
    if (!s) return;
    const fait = !s.fait;
    await db.steps.put({ ...s, fait, faitLe: fait ? maintenantIso(now) : null, updatedAt: maintenantIso(now) });
    const goal = await db.goals.get(s.goalId);
    if (fait) {
      await gagnerXp(db, { type: "etape", sourceId: s.id, domaine: domaineXpDeObjectif(goal?.domainId ?? ""), libelle: s.titre }, now);
    } else {
      await annulerXp(db, "etape", s.id, now);
    }
    if (goal) await syncXpObjectif(db, goal, now);
  });
}

export async function renommerEtape(db: LevelUpDB, id: string, titre: string, now = new Date()) {
  const s = await db.steps.get(id);
  if (!s) return;
  await db.steps.put(StepSchema.parse({ ...s, titre, updatedAt: maintenantIso(now) }));
}

export async function supprimerEtape(db: LevelUpDB, id: string, now = new Date()) {
  await db.transaction("rw", [db.steps, db.tombstones, ...tablesXp(db)], async () => {
    await db.steps.delete(id);
    await annulerXp(db, "etape", id, now);
    await tombe(db, "steps", id, now);
  });
}

// ── Journée (rituels) ────────────────────────────────────────────────────────

function jourVide(date: string, now: Date): Day {
  return { date, priorites: [], demarreLe: null, soir: null, updatedAt: maintenantIso(now) };
}

export async function lireJour(db: LevelUpDB, date: string, now = new Date()): Promise<Day> {
  return (await db.days.get(date)) ?? jourVide(date, now);
}

/** Rituel du matin : fixe les priorités (3 max) et marque la journée comme commencée. */
export async function demarrerJournee(db: LevelUpDB, textes: string[], now = new Date()): Promise<Day> {
  const date = cleJour(now);
  const jour = await lireJour(db, date, now);
  const priorites = textes
    .map((t) => t.trim())
    .filter(Boolean)
    .slice(0, 3)
    .map((texte) => {
      // Une priorité déjà présente (même texte) garde son état « fait ».
      const existante = jour.priorites.find((p) => p.texte === texte);
      return existante ?? { id: nouvelId(), texte, fait: false };
    });
  const d = DaySchema.parse({ ...jour, priorites, demarreLe: jour.demarreLe ?? maintenantIso(now), updatedAt: maintenantIso(now) });
  await db.days.put(d);
  return d;
}

export async function basculerPriorite(db: LevelUpDB, date: string, prioriteId: string, now = new Date()) {
  const jour = await db.days.get(date);
  if (!jour) return;
  const priorites = jour.priorites.map((p) => (p.id === prioriteId ? { ...p, fait: !p.fait } : p));
  await db.days.put({ ...jour, priorites, updatedAt: maintenantIso(now) });
}

export type ChampsBilan = Omit<BilanSoir, "faitLe">;

/** Rituel du soir pour la journée `date` (par défaut aujourd'hui). */
export async function enregistrerBilanSoir(db: LevelUpDB, champs: ChampsBilan, now = new Date(), date = cleJour(now)) {
  const jour = await lireJour(db, date, now);
  const soir = BilanSoirSchema.parse({ ...champs, faitLe: maintenantIso(now) });
  await db.days.put(DaySchema.parse({ ...jour, soir, updatedAt: maintenantIso(now) }));
}

// ── Citations ────────────────────────────────────────────────────────────────

export async function ajouterCitation(db: LevelUpDB, texte: string, categorie: CategorieCitation, now = new Date()) {
  const t = maintenantIso(now);
  const q = QuoteSchema.parse({ id: nouvelId(), texte, categorie, createdAt: t, updatedAt: t });
  await db.quotes.add(q);
  return q;
}

export async function supprimerCitation(db: LevelUpDB, id: string, now = new Date()) {
  await db.transaction("rw", db.quotes, db.favorites, db.tombstones, async () => {
    await db.quotes.delete(id);
    await db.favorites.delete(id);
    await tombe(db, "quotes", id, now);
  });
}

export async function basculerFavori(db: LevelUpDB, quoteId: string, now = new Date()): Promise<boolean> {
  return db.transaction("rw", db.favorites, db.tombstones, async () => {
    if (await db.favorites.get(quoteId)) {
      await db.favorites.delete(quoteId);
      await tombe(db, "favorites", quoteId, now);
      return false;
    }
    await db.favorites.put({ quoteId, createdAt: maintenantIso(now) });
    return true;
  });
}
