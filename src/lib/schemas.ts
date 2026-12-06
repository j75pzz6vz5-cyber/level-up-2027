import { z } from "zod";

/**
 * Modèle de données unique de l'application.
 * Chaque enregistrement a un `id` et un `updatedAt` : c'est ce qui permettra
 * plus tard la synchronisation iPhone ↔ PC (Supabase) sans tout réécrire.
 * Zod vérifie chaque donnée avant enregistrement et à l'import d'une sauvegarde.
 */

const iso = z.string().min(10); // date ISO (AAAA-MM-JJ ou horodatage complet)
const cleJour = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date attendue au format AAAA-MM-JJ");

export const DomainSchema = z.object({
  id: z.string().min(1),
  nom: z.string().min(1).max(80),
  description: z.string().max(300).default(""),
  ordre: z.number().int(),
  updatedAt: iso,
});
export type Domain = z.infer<typeof DomainSchema>;

export const STATUTS_OBJECTIF = ["actif", "atteint", "en_pause", "abandonne"] as const;
export const StatutObjectif = z.enum(STATUTS_OBJECTIF);

export const GoalSchema = z.object({
  id: z.string().min(1),
  domainId: z.string().min(1),
  titre: z.string().trim().min(1, "Donne un titre à ton objectif").max(140),
  description: z.string().max(1000).default(""),
  /** « quantitatif » : progression calculée avec les valeurs ; « jalons » : avec les étapes cochées. */
  type: z.enum(["quantitatif", "jalons"]),
  unite: z.string().max(20).default(""),
  valeurDepart: z.number().finite().nullable().default(null),
  valeurCible: z.number().finite().nullable().default(null),
  valeurActuelle: z.number().finite().nullable().default(null),
  dateDebut: cleJour,
  echeance: cleJour,
  statut: StatutObjectif,
  /** 1 = normal, 2 = important, 3 = majeur */
  importance: z.number().int().min(1).max(3),
  ordre: z.number().int(),
  createdAt: iso,
  updatedAt: iso,
});
export type Goal = z.infer<typeof GoalSchema>;

export const StepSchema = z.object({
  id: z.string().min(1),
  goalId: z.string().min(1),
  titre: z.string().trim().min(1, "L'étape a besoin d'un titre").max(140),
  fait: z.boolean(),
  faitLe: iso.nullable().default(null),
  ordre: z.number().int(),
  createdAt: iso,
  updatedAt: iso,
});
export type Step = z.infer<typeof StepSchema>;

export const PrioriteSchema = z.object({
  id: z.string().min(1),
  texte: z.string().max(140),
  fait: z.boolean(),
});
export type Priorite = z.infer<typeof PrioriteSchema>;

export const BilanSoirSchema = z.object({
  accompli: z.string().max(2000).default(""),
  nonFait: z.string().max(2000).default(""),
  humeur: z.number().int().min(1).max(5).nullable().default(null),
  depenses: z.string().max(1000).default(""),
  activites: z.string().max(1000).default(""),
  ameliorer: z.string().max(1000).default(""),
  faitLe: iso,
});
export type BilanSoir = z.infer<typeof BilanSoirSchema>;

export const DaySchema = z.object({
  date: cleJour,
  priorites: z.array(PrioriteSchema).max(3),
  demarreLe: iso.nullable().default(null),
  soir: BilanSoirSchema.nullable().default(null),
  updatedAt: iso,
});
export type Day = z.infer<typeof DaySchema>;

export const CATEGORIES_CITATION = [
  "discipline",
  "ambition",
  "reussite",
  "argent",
  "sport",
  "confiance",
  "entrepreneuriat",
  "motivation",
] as const;
export const CategorieCitation = z.enum(CATEGORIES_CITATION);
export type CategorieCitation = z.infer<typeof CategorieCitation>;

export const QuoteSchema = z.object({
  id: z.string().min(1),
  texte: z.string().trim().min(3, "La phrase est trop courte").max(300),
  categorie: CategorieCitation,
  createdAt: iso,
  updatedAt: iso,
});
export type Quote = z.infer<typeof QuoteSchema>;

export const FavoriteSchema = z.object({
  quoteId: z.string().min(1),
  createdAt: iso,
});
export type Favorite = z.infer<typeof FavoriteSchema>;

export const SettingSchema = z.object({
  key: z.string().min(1),
  value: z.unknown(),
});
export type Setting = z.infer<typeof SettingSchema>;

/** Trace des suppressions, pour la future synchro multi-appareils. */
export const TombstoneSchema = z.object({
  id: z.string().min(1),
  table: z.string().min(1),
  rowId: z.string().min(1),
  deletedAt: iso,
});
export type Tombstone = z.infer<typeof TombstoneSchema>;
