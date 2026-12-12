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

// ── Phase 2 : XP, habitudes, sport ──────────────────────────────────────────

export const DOMAINES_XP = ["sport", "business", "finances", "style", "vie", "habitudes"] as const;
export const DomaineXp = z.enum(DOMAINES_XP);
export type DomaineXp = z.infer<typeof DomaineXp>;

export const TYPES_XP = [
  "seance",
  "course",
  "habitude",
  "business",
  "epargne",
  "etape",
  "challenge_hebdo",
  "challenge_mensuel",
  "objectif_important",
] as const;
export const TypeXp = z.enum(TYPES_XP);
export type TypeXp = z.infer<typeof TypeXp>;

/**
 * Un gain d'XP. L'id vaut `type:sourceId` : une même action ne peut donc
 * rapporter qu'une seule fois. Une annulation garde la ligne (historique)
 * mais passe son statut à « annule » : l'XP disparaît des totaux.
 */
export const XpEventSchema = z.object({
  id: z.string().min(1),
  type: TypeXp,
  sourceId: z.string().min(1),
  domaine: DomaineXp,
  montant: z.number().int().min(0),
  libelle: z.string().max(200),
  jour: cleJour,
  plafonne: z.boolean().default(false),
  statut: z.enum(["acquis", "annule"]),
  createdAt: iso,
  updatedAt: iso,
});
export type XpEvent = z.infer<typeof XpEventSchema>;

export const HabitSchema = z.object({
  id: z.string().min(1),
  nom: z.string().trim().min(1, "Donne un nom à ton habitude").max(80),
  domaine: DomaineXp,
  /** Jours prévus : 0 = dimanche … 6 = samedi. */
  jours: z.array(z.number().int().min(0).max(6)).min(1, "Choisis au moins un jour"),
  actif: z.boolean(),
  ordre: z.number().int(),
  createdAt: iso,
  updatedAt: iso,
});
export type Habit = z.infer<typeof HabitSchema>;

export const HabitLogSchema = z.object({
  id: z.string().min(1), // `${habitId}:${date}`
  habitId: z.string().min(1),
  date: cleJour,
  statut: z.enum(["fait", "repos"]),
  updatedAt: iso,
});
export type HabitLog = z.infer<typeof HabitLogSchema>;

export const EquipmentSchema = z.object({
  id: z.string().min(1),
  nom: z.string().trim().min(1).max(60),
  type: z.string().max(40).default(""),
  poids: z.array(z.number().positive()).default([]),
  quantite: z.number().int().min(1).default(1),
  description: z.string().max(300).default(""),
  actif: z.boolean(),
  predefini: z.boolean().default(false),
  updatedAt: iso,
});
export type Equipment = z.infer<typeof EquipmentSchema>;

export const ExercicePrevuSchema = z.object({
  exerciceId: z.string().min(1),
  series: z.number().int().min(1).max(10),
  reps: z.string().max(20), // « 8-12 », « 30 s »
  repos: z.number().int().min(0).max(600), // secondes
});
export type ExercicePrevu = z.infer<typeof ExercicePrevuSchema>;

export const SeanceProgrammeSchema = z.object({
  id: z.string().min(1),
  nom: z.string().max(60),
  jour: z.number().int().min(0).max(6),
  exercices: z.array(ExercicePrevuSchema),
});
export type SeanceProgramme = z.infer<typeof SeanceProgrammeSchema>;

export const NIVEAUX = ["debutant", "intermediaire", "avance"] as const;
export const OBJECTIFS_MUSCU = ["muscle", "force", "tonification"] as const;
export const ParamsProgrammeSchema = z.object({
  niveau: z.enum(NIVEAUX),
  objectif: z.enum(OBJECTIFS_MUSCU),
  jours: z.array(z.number().int().min(0).max(6)).min(1).max(6),
  dureeMax: z.number().int().min(15).max(150),
});
export type ParamsProgramme = z.infer<typeof ParamsProgrammeSchema>;

export const ProgrammeSchema = z.object({
  id: z.string().min(1),
  params: ParamsProgrammeSchema,
  seances: z.array(SeanceProgrammeSchema),
  /** Remplacements faits automatiquement (matériel désactivé), à signaler. */
  remplacements: z.array(z.string()).default([]),
  actif: z.boolean(),
  createdAt: iso,
  updatedAt: iso,
});
export type Programme = z.infer<typeof ProgrammeSchema>;

export const SerieSchema = z.object({
  reps: z.number().int().min(0).max(200).nullable(),
  charge: z.number().min(0).max(500).nullable(),
  rpe: z.number().int().min(1).max(10).nullable(),
  fait: z.boolean(),
});
export type Serie = z.infer<typeof SerieSchema>;

export const ACTIVITES = ["paddle", "natation", "velo", "marche", "randonnee", "sport_collectif", "autre"] as const;

export const WorkoutSchema = z.object({
  id: z.string().min(1),
  date: cleJour,
  type: z.enum(["muscu", "course", "activite"]),
  nom: z.string().max(80),
  seanceProgrammeId: z.string().nullable().default(null),
  exercices: z
    .array(z.object({ exerciceId: z.string().min(1), cible: z.string().max(20), series: z.array(SerieSchema) }))
    .default([]),
  dureeMin: z.number().min(0).max(1440).nullable().default(null),
  distanceKm: z.number().min(0).max(300).nullable().default(null),
  sansArret: z.boolean().default(false),
  activite: z.enum(ACTIVITES).nullable().default(null),
  fatigue: z.boolean().default(false),
  douleur: z.boolean().default(false),
  commentaire: z.string().max(1000).default(""),
  statut: z.enum(["en_cours", "terminee", "annulee"]),
  createdAt: iso,
  updatedAt: iso,
});
export type Workout = z.infer<typeof WorkoutSchema>;

export const JournalEntrySchema = z.object({
  id: z.string().min(1),
  date: cleJour,
  texte: z.string().trim().min(1, "Écris quelque chose").max(5000),
  createdAt: iso,
  updatedAt: iso,
});
export type JournalEntry = z.infer<typeof JournalEntrySchema>;

// ── Phase 3 : finances, achats, style, vie personnelle ──────────────────────
// Montants TOUJOURS en centimes (entiers). Perso et pro jamais mélangés.

const cleMoisSchema = z.string().regex(/^\d{4}-\d{2}$/, "Mois attendu au format AAAA-MM");
const centimes = z.number().int().min(0).max(100_000_000);

export const ESPACES_FINANCE = ["perso", "pro"] as const;
export const EspaceFinance = z.enum(ESPACES_FINANCE);
export type EspaceFinance = z.infer<typeof EspaceFinance>;

export const CATEGORIES_DEPENSE = [
  "essence", "alimentation", "restaurants", "shopping", "vetements", "logement", "assurance", "transport",
  "sante", "loisirs", "voyages", "abonnements", "materiel_pro", "produits_pro", "autres",
] as const;
export const CATEGORIES_REVENU = ["salaire", "revenus_pro", "autres_revenus", "exceptionnel"] as const;
export const CATEGORIES = [...CATEGORIES_DEPENSE, ...CATEGORIES_REVENU] as const;
export const Categorie = z.enum(CATEGORIES);
export type Categorie = z.infer<typeof Categorie>;

export const TransactionSchema = z.object({
  id: z.string().min(1),
  espace: EspaceFinance,
  sens: z.enum(["revenu", "depense"]),
  montant: centimes.min(1, "Le montant doit être supérieur à 0"),
  date: cleJour,
  categorie: Categorie,
  libelle: z.string().trim().min(1, "Indique un libellé").max(120),
  moyen: z.enum(["carte", "especes", "virement", "prelevement", "autre"]).default("carte"),
  note: z.string().max(500).default(""),
  /** Charge fixe d'origine (paiement marqué depuis la liste des charges). */
  chargeId: z.string().nullable().default(null),
  createdAt: iso,
  updatedAt: iso,
});
export type Transaction = z.infer<typeof TransactionSchema>;

export const ChargeFixeSchema = z.object({
  id: z.string().min(1),
  espace: EspaceFinance,
  libelle: z.string().trim().min(1, "Indique un libellé").max(80),
  montant: centimes.min(1, "Le montant doit être supérieur à 0"),
  categorie: Categorie,
  jourDuMois: z.number().int().min(1).max(31),
  actif: z.boolean(),
  createdAt: iso,
  updatedAt: iso,
});
export type ChargeFixe = z.infer<typeof ChargeFixeSchema>;

export const BudgetSchema = z.object({
  id: z.string().min(1), // `${espace}:${categorie}`
  espace: EspaceFinance,
  categorie: Categorie,
  plafond: centimes.min(1, "Le budget doit être supérieur à 0"),
  updatedAt: iso,
});
export type Budget = z.infer<typeof BudgetSchema>;

/** Alerte de budget : une seule par seuil, par budget et par mois (id stable). */
export const AlerteSchema = z.object({
  id: z.string().min(1), // `budget:${budgetId}:${mois}:${seuil}`
  type: z.literal("budget"),
  budgetId: z.string().min(1),
  mois: cleMoisSchema,
  seuil: z.union([z.literal(70), z.literal(90), z.literal(100)]),
  vue: z.boolean(),
  createdAt: iso,
  updatedAt: iso,
});
export type Alerte = z.infer<typeof AlerteSchema>;

export const EpargneSchema = z.object({
  id: z.string().min(1),
  nom: z.string().trim().min(1, "Donne un nom à ton objectif").max(80),
  budgetTotal: centimes.min(1, "Le montant visé doit être supérieur à 0"),
  montantInitial: centimes.default(0),
  epargneMensuellePrevue: centimes.default(0),
  dateLimite: cleJour.nullable().default(null),
  goalId: z.string().nullable().default(null),
  statut: z.enum(["actif", "atteint", "archive"]),
  createdAt: iso,
  updatedAt: iso,
});
export type Epargne = z.infer<typeof EpargneSchema>;

export const VersementSchema = z.object({
  id: z.string().min(1),
  epargneId: z.string().min(1),
  date: cleJour,
  /** Négatif = retrait. */
  montant: z.number().int().min(-100_000_000).max(100_000_000).refine((v) => v !== 0, "Le montant ne peut pas être 0"),
  note: z.string().max(200).default(""),
  createdAt: iso,
  updatedAt: iso,
});
export type Versement = z.infer<typeof VersementSchema>;

export const AchatSchema = z.object({
  id: z.string().min(1),
  nom: z.string().trim().min(1, "Donne un nom à l'article").max(100),
  prix: centimes.min(1, "Indique un prix estimé"),
  prixMax: centimes.nullable().default(null),
  priorite: z.number().int().min(1).max(3), // 1 = indispensable, 3 = envie
  categorie: Categorie.default("shopping"),
  dateSouhaitee: cleMoisSchema.nullable().default(null),
  moisPrevu: cleMoisSchema.nullable().default(null),
  statut: z.enum(["envie", "planifie", "achete", "abandonne"]),
  note: z.string().max(500).default(""),
  createdAt: iso,
  updatedAt: iso,
});
export type Achat = z.infer<typeof AchatSchema>;

export const TYPES_VETEMENT = ["haut", "bas", "chaussures", "veste", "sport", "accessoire"] as const;
export const VetementSchema = z.object({
  id: z.string().min(1),
  nom: z.string().trim().min(1, "Donne un nom").max(80),
  type: z.enum(TYPES_VETEMENT),
  couleur: z.string().max(30).default(""),
  statut: z.enum(["possede", "manquant"]),
  prix: centimes.nullable().default(null),
  note: z.string().max(300).default(""),
  createdAt: iso,
  updatedAt: iso,
});
export type Vetement = z.infer<typeof VetementSchema>;

export const TenueSchema = z.object({
  id: z.string().min(1),
  nom: z.string().trim().min(1, "Donne un nom à la tenue").max(80),
  occasion: z.string().max(60).default(""),
  vetementIds: z.array(z.string()).default([]),
  note: z.string().max(300).default(""),
  createdAt: iso,
  updatedAt: iso,
});
export type Tenue = z.infer<typeof TenueSchema>;

export const TYPES_VIE = ["voyage", "experience", "bucket", "relation", "souvenir"] as const;
export const VieItemSchema = z.object({
  id: z.string().min(1),
  type: z.enum(TYPES_VIE),
  titre: z.string().trim().min(1, "Donne un titre").max(120),
  date: cleJour.nullable().default(null),
  lieu: z.string().max(80).default(""),
  budget: centimes.nullable().default(null),
  statut: z.enum(["idee", "prevu", "fait"]),
  /** Relations : prendre des nouvelles tous les N jours. */
  frequenceJours: z.number().int().min(1).max(365).nullable().default(null),
  note: z.string().max(2000).default(""),
  createdAt: iso,
  updatedAt: iso,
});
export type VieItem = z.infer<typeof VieItemSchema>;

// ── Phase 4 : assistant (historique des commandes) ─────────────────────────

export const CommandeSchema = z.object({
  id: z.string().min(1),
  texte: z.string().max(500),
  reponse: z.string().max(2000),
  statut: z.enum(["fait", "annule", "erreur", "reponse", "incompris"]),
  createdAt: iso,
  updatedAt: iso,
});
export type Commande = z.infer<typeof CommandeSchema>;

// ── Phase 5 : business ClairetNet'Eco43 ─────────────────────────────────────

export const STATUTS_PROSPECT = [
  "nouveau", "a_contacter", "contacte", "en_attente", "devis_a_faire", "devis_envoye", "devis_accepte", "devis_refuse", "termine", "perdu",
] as const;
export const SOURCES_PROSPECT = ["facebook", "tiktok", "bouche_a_oreille", "telephone", "site", "autre"] as const;

export const ProspectSchema = z.object({
  id: z.string().min(1),
  nom: z.string().trim().min(1, "Indique un nom ou un pseudo").max(80),
  contact: z.string().max(120).default(""),
  source: z.enum(SOURCES_PROSPECT),
  commune: z.string().max(60).default(""),
  prestation: z.string().max(80).default(""),
  description: z.string().max(2000).default(""),
  budgetAnnonce: z.number().int().min(0).max(100_000_000).nullable().default(null),
  statut: z.enum(STATUTS_PROSPECT),
  /** Prochaine relance prévue. */
  relance: cleJour.nullable().default(null),
  historique: z.array(z.object({ date: iso, texte: z.string().max(300) })).default([]),
  createdAt: iso,
  updatedAt: iso,
});
export type Prospect = z.infer<typeof ProspectSchema>;
export type StatutProspect = Prospect["statut"];

export const LigneDevisSchema = z.object({
  libelle: z.string().trim().min(1, "Chaque ligne a besoin d'un libellé").max(120),
  quantite: z.number().min(0.01).max(100_000),
  prixUnitaire: z.number().int().min(0).max(100_000_000),
});
export type LigneDevis = z.infer<typeof LigneDevisSchema>;

export const DevisSchema = z.object({
  id: z.string().min(1),
  numero: z.string().min(1).max(30),
  prospectId: z.string().nullable().default(null),
  client: z.string().trim().min(1, "Indique le client").max(80),
  lignes: z.array(LigneDevisSchema).min(1, "Ajoute au moins une ligne"),
  statut: z.enum(["brouillon", "envoye", "accepte", "refuse"]),
  envoyeLe: cleJour.nullable().default(null),
  accepteLe: cleJour.nullable().default(null),
  factureLe: cleJour.nullable().default(null),
  encaisseLe: cleJour.nullable().default(null),
  note: z.string().max(1000).default(""),
  createdAt: iso,
  updatedAt: iso,
});
export type Devis = z.infer<typeof DevisSchema>;

export const ContenuSchema = z.object({
  id: z.string().min(1),
  titre: z.string().trim().min(1, "Donne un titre").max(120),
  plateforme: z.enum(["tiktok", "facebook", "les_deux"]),
  statut: z.enum(["idee", "pret", "publie"]),
  accroche: z.string().max(200).default(""),
  texte: z.string().max(3000).default(""),
  datePrevue: cleJour.nullable().default(null),
  publieLe: cleJour.nullable().default(null),
  createdAt: iso,
  updatedAt: iso,
});
export type Contenu = z.infer<typeof ContenuSchema>;

// ── Phase 7 : coach proactif (réponses mémorisées) ─────────────────────────

export const REPONSES_COACH = ["oui", "pas_cette_semaine", "plus_tard", "jamais"] as const;
export const ReponseCoachSchema = z.object({
  id: z.string().min(1), // identifiant stable de la proposition (ex. « activite:paddle »)
  reponse: z.enum(REPONSES_COACH),
  /** Proposition masquée jusqu'à cette date (incluse). null = pour toujours (« jamais »). */
  jusquau: cleJour.nullable(),
  updatedAt: iso,
});
export type ReponseCoach = z.infer<typeof ReponseCoachSchema>;
