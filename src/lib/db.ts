import Dexie, { type EntityTable } from "dexie";
import type {
  Achat, Alerte, Commande, Contenu, Devis, Prospect, ReponseCoach, Budget, ChargeFixe, Day, Domain, Epargne, Equipment, Favorite, Goal, Habit, HabitLog, JournalEntry, Programme, Quote,
  Setting, Step, Tenue, Tombstone, Transaction, Versement, Vetement, VieItem, Workout, XpEvent,
} from "./schemas";

/**
 * Base de données locale UNIQUE (IndexedDB via Dexie), partagée par tous les modules.
 * Elle reste sur l'appareil et fonctionne sans internet.
 *
 * Pour ajouter une table plus tard : créer `this.version(2).stores({...})`
 * en reprenant les tables existantes. Ne jamais modifier une version déjà publiée.
 */
export class LevelUpDB extends Dexie {
  settings!: EntityTable<Setting, "key">;
  domains!: EntityTable<Domain, "id">;
  goals!: EntityTable<Goal, "id">;
  steps!: EntityTable<Step, "id">;
  days!: EntityTable<Day, "date">;
  quotes!: EntityTable<Quote, "id">;
  favorites!: EntityTable<Favorite, "quoteId">;
  tombstones!: EntityTable<Tombstone, "id">;
  xpEvents!: EntityTable<XpEvent, "id">;
  habits!: EntityTable<Habit, "id">;
  habitLogs!: EntityTable<HabitLog, "id">;
  equipment!: EntityTable<Equipment, "id">;
  programmes!: EntityTable<Programme, "id">;
  workouts!: EntityTable<Workout, "id">;
  journal!: EntityTable<JournalEntry, "id">;
  transactions!: EntityTable<Transaction, "id">;
  charges!: EntityTable<ChargeFixe, "id">;
  budgets!: EntityTable<Budget, "id">;
  alertes!: EntityTable<Alerte, "id">;
  epargnes!: EntityTable<Epargne, "id">;
  versements!: EntityTable<Versement, "id">;
  achats!: EntityTable<Achat, "id">;
  vetements!: EntityTable<Vetement, "id">;
  tenues!: EntityTable<Tenue, "id">;
  vie!: EntityTable<VieItem, "id">;
  commandes!: EntityTable<Commande, "id">;
  prospects!: EntityTable<Prospect, "id">;
  devis!: EntityTable<Devis, "id">;
  contenus!: EntityTable<Contenu, "id">;
  coach!: EntityTable<ReponseCoach, "id">;

  constructor(nom = "level-up-2027") {
    super(nom);
    this.version(1).stores({
      settings: "key",
      domains: "id, ordre",
      goals: "id, domainId, statut, echeance, ordre",
      steps: "id, goalId, ordre",
      days: "date",
      quotes: "id, categorie",
      favorites: "quoteId",
      tombstones: "id, table",
    });
    // Phase 2 : XP, habitudes, sport, journal libre.
    this.version(2).stores({
      xpEvents: "id, type, domaine, jour, statut",
      habits: "id, ordre",
      habitLogs: "id, habitId, date",
      equipment: "id",
      programmes: "id",
      workouts: "id, date, type, statut",
      journal: "id, date",
    });
    // Phase 3 : finances (perso/pro), épargne, achats, dressing, vie perso.
    this.version(3).stores({
      transactions: "id, date, espace, categorie",
      charges: "id, espace",
      budgets: "id, espace",
      alertes: "id, mois, vue",
      epargnes: "id, statut",
      versements: "id, epargneId, date",
      achats: "id, statut",
      vetements: "id, type",
      tenues: "id",
      vie: "id, type, date",
    });
    // Phase 4 : historique de l'assistant.
    this.version(4).stores({ commandes: "id, createdAt" });
    // Phase 5 : business ClairetNet'Eco43.
    this.version(5).stores({ prospects: "id, statut", devis: "id, statut, prospectId", contenus: "id, statut" });
    // Phase 7 : réponses aux propositions du coach.
    this.version(6).stores({ coach: "id" });
  }
}

/** Liste des tables, dans l'ordre utilisé pour l'export et l'import. */
export const TABLES = [
  "settings",
  "domains",
  "goals",
  "steps",
  "days",
  "quotes",
  "favorites",
  "tombstones",
  "xpEvents",
  "habits",
  "habitLogs",
  "equipment",
  "programmes",
  "workouts",
  "journal",
  "transactions",
  "charges",
  "budgets",
  "alertes",
  "epargnes",
  "versements",
  "achats",
  "vetements",
  "tenues",
  "vie",
  "commandes",
  "prospects",
  "devis",
  "contenus",
  "coach",
] as const;
export type NomTable = (typeof TABLES)[number];

let instance: LevelUpDB | null = null;

/** Base de l'application (créée à la première utilisation, côté navigateur). */
export function getDb(): LevelUpDB {
  if (!instance) instance = new LevelUpDB();
  return instance;
}

export function nouvelId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function maintenantIso(now = new Date()): string {
  return now.toISOString();
}

/** Lecture typée d'un réglage. */
export async function lireReglage<T>(db: LevelUpDB, key: string, defaut: T): Promise<T> {
  const r = await db.settings.get(key);
  return r === undefined ? defaut : (r.value as T);
}

export async function ecrireReglage(db: LevelUpDB, key: string, value: unknown): Promise<void> {
  await db.settings.put({ key, value });
}

export const REGLAGES = {
  anneeCible: "anneeCible",
  initialiseLe: "initialiseLe",
  dernierExport: "dernierExport",
  bareme: "bareme",
  phase2InitialiseLe: "phase2InitialiseLe",
} as const;
