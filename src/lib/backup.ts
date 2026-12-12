import { z } from "zod";
import { type LevelUpDB, REGLAGES, TABLES, maintenantIso } from "./db";
import {
  DaySchema,
  DomainSchema,
  EquipmentSchema,
  FavoriteSchema,
  GoalSchema,
  HabitLogSchema,
  HabitSchema,
  JournalEntrySchema,
  ProgrammeSchema,
  QuoteSchema,
  SettingSchema,
  StepSchema,
  TombstoneSchema,
  WorkoutSchema,
  XpEventSchema,
  AchatSchema, AlerteSchema, BudgetSchema, ChargeFixeSchema, EpargneSchema, TenueSchema, TransactionSchema,
  VersementSchema, VetementSchema, VieItemSchema, CommandeSchema, ProspectSchema, DevisSchema, ContenuSchema, ReponseCoachSchema,
} from "./schemas";

/**
 * Sauvegarde : export de TOUTES les données dans un fichier JSON lisible,
 * et import qui vérifie le fichier avant de remplacer quoi que ce soit.
 */
export const FORMAT_SAUVEGARDE = 6;

export const SauvegardeSchema = z.object({
  app: z.literal("level-up-2027"),
  format: z.number().int().min(1).max(FORMAT_SAUVEGARDE),
  exporteLe: z.string(),
  donnees: z.object({
    settings: z.array(SettingSchema),
    domains: z.array(DomainSchema),
    goals: z.array(GoalSchema),
    steps: z.array(StepSchema),
    days: z.array(DaySchema),
    quotes: z.array(QuoteSchema),
    favorites: z.array(FavoriteSchema),
    tombstones: z.array(TombstoneSchema).default([]),
    // Phase 2 (absent des sauvegardes de format 1)
    xpEvents: z.array(XpEventSchema).default([]),
    habits: z.array(HabitSchema).default([]),
    habitLogs: z.array(HabitLogSchema).default([]),
    equipment: z.array(EquipmentSchema).default([]),
    programmes: z.array(ProgrammeSchema).default([]),
    workouts: z.array(WorkoutSchema).default([]),
    journal: z.array(JournalEntrySchema).default([]),
    // Phase 3 (absent des sauvegardes de format 1 et 2)
    transactions: z.array(TransactionSchema).default([]),
    charges: z.array(ChargeFixeSchema).default([]),
    budgets: z.array(BudgetSchema).default([]),
    alertes: z.array(AlerteSchema).default([]),
    epargnes: z.array(EpargneSchema).default([]),
    versements: z.array(VersementSchema).default([]),
    achats: z.array(AchatSchema).default([]),
    vetements: z.array(VetementSchema).default([]),
    tenues: z.array(TenueSchema).default([]),
    vie: z.array(VieItemSchema).default([]),
    // Phase 4
    commandes: z.array(CommandeSchema).default([]),
    // Phase 5
    prospects: z.array(ProspectSchema).default([]),
    devis: z.array(DevisSchema).default([]),
    contenus: z.array(ContenuSchema).default([]),
    // Phase 7
    coach: z.array(ReponseCoachSchema).default([]),
  }),
});
export type Sauvegarde = z.infer<typeof SauvegardeSchema>;

export async function exporterDonnees(db: LevelUpDB, now = new Date()): Promise<Sauvegarde> {
  return db.transaction("r", TABLES.map((t) => db.table(t)), async () => {
    const donnees = Object.fromEntries(
      await Promise.all(TABLES.map(async (t) => [t, await db.table(t).toArray()] as const)),
    ) as Sauvegarde["donnees"];
    // L'info « dernier export » n'a pas de sens dans le fichier lui-même.
    donnees.settings = donnees.settings.filter((s) => s.key !== REGLAGES.dernierExport);
    return { app: "level-up-2027", format: FORMAT_SAUVEGARDE, exporteLe: maintenantIso(now), donnees };
  });
}

export type ResultatLecture =
  | { ok: true; sauvegarde: Sauvegarde; resume: Record<string, number> }
  | { ok: false; erreur: string };

/** Lit et vérifie un fichier de sauvegarde, sans rien modifier. */
export function lireSauvegarde(texte: string): ResultatLecture {
  let brut: unknown;
  try {
    brut = JSON.parse(texte);
  } catch {
    return { ok: false, erreur: "Ce fichier n'est pas un fichier JSON valide." };
  }
  const r = SauvegardeSchema.safeParse(brut);
  if (!r.success) {
    const premier = r.error.issues[0];
    const ou = premier?.path.join(" › ") || "fichier";
    return {
      ok: false,
      erreur: `Ce fichier n'est pas une sauvegarde Level Up valide (${ou} : ${premier?.message ?? "format inconnu"}).`,
    };
  }
  const d = r.data.donnees;
  return {
    ok: true,
    sauvegarde: r.data,
    resume: {
      objectifs: d.goals.length,
      étapes: d.steps.length,
      journées: d.days.length,
      "phrases perso": d.quotes.length,
      favoris: d.favorites.length,
      habitudes: d.habits.length,
      séances: d.workouts.length,
      "gains d'XP": d.xpEvents.length,
      opérations: d.transactions.length,
      "objectifs d'épargne": d.epargnes.length,
      achats: d.achats.length,
      prospects: d.prospects.length,
      devis: d.devis.length,
    },
  };
}

/** Remplace toutes les données locales par celles de la sauvegarde (tout ou rien). */
export async function importerDonnees(db: LevelUpDB, s: Sauvegarde): Promise<void> {
  await db.transaction("rw", TABLES.map((t) => db.table(t)), async () => {
    for (const t of TABLES) {
      await db.table(t).clear();
      const lignes = s.donnees[t];
      if (lignes.length) await db.table(t).bulkPut(lignes);
    }
  });
}

export function nomFichierSauvegarde(now = new Date()): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `level-up-2027-sauvegarde-${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}.json`;
}
