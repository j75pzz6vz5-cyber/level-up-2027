import { cleJour } from "./dates";
import { type LevelUpDB, REGLAGES, ecrireReglage, lireReglage, maintenantIso, nouvelId } from "./db";
import { EQUIPEMENTS_INITIAUX, VERSION_MATERIEL, exerciceParId } from "./exercices";
import { challengeMois, cleMois, cleSemaine, missionsSemaine } from "./missions";
import { adapterAuMateriel, genererProgramme } from "./programme";
import {
  type Equipment,
  EquipmentSchema,
  type Habit,
  HabitSchema,
  JournalEntrySchema,
  type ParamsProgramme,
  ParamsProgrammeSchema,
  type Programme,
  type Serie,
  SerieSchema,
  type Workout,
  WorkoutSchema,
} from "./schemas";
import { annulerXp, gagnerXp, tablesXp } from "./xp-actions";

/**
 * Actions de la phase 2 (habitudes, sport, journal, missions).
 * Comme en phase 1 : l'interface passe TOUJOURS par ces fonctions.
 */

const REGLAGE_TRAIL = "objectifTrailId";

/** Données de départ de la phase 2 (une seule fois) : le matériel. */
export async function initialiserPhase2(db: LevelUpDB, now = new Date()) {
  await db.transaction("rw", db.settings, db.equipment, db.goals, async () => {
    if (await db.settings.get(REGLAGES.phase2InitialiseLe)) {
      await mettreAJourMateriel(db, now);
      return;
    }
    const t = maintenantIso(now);
    for (const e of EQUIPEMENTS_INITIAUX) {
      if (await db.equipment.get(e.id)) continue;
      await db.equipment.put(EquipmentSchema.parse({ ...e, poids: [...e.poids], quantite: 1, description: "", predefini: true, updatedAt: t }));
    }
    const trail = await db.goals.filter((g) => g.domainId === "sport" && /15\s*km/i.test(g.titre)).first();
    if (trail) await db.settings.put({ key: REGLAGE_TRAIL, value: trail.id });
    await db.settings.put({ key: REGLAGES.phase2InitialiseLe, value: t });
    await db.settings.put({ key: REGLAGE_VERSION_MATERIEL, value: VERSION_MATERIEL });
  });
}

const REGLAGE_VERSION_MATERIEL = "versionMateriel";

/**
 * Mise à jour UNIQUE du matériel déjà enregistré (d'après la photo de Lucas) :
 * ajoute ce qui manque, active la barre de traction et les élastiques, renomme
 * les éléments prédéfinis. Ce que Lucas a ajouté lui-même n'est pas touché.
 */
async function mettreAJourMateriel(db: LevelUpDB, now: Date) {
  if ((await db.settings.get(REGLAGE_VERSION_MATERIEL))?.value === VERSION_MATERIEL) return;
  const t = maintenantIso(now);
  for (const e of EQUIPEMENTS_INITIAUX) {
    const actuel = await db.equipment.get(e.id);
    if (!actuel) {
      await db.equipment.put(EquipmentSchema.parse({ ...e, poids: [...e.poids], quantite: 1, description: "", predefini: true, updatedAt: t }));
    } else if (actuel.predefini) {
      const actif = e.id === "barre_traction" || e.id === "elastiques" ? true : actuel.actif;
      await db.equipment.put({ ...actuel, nom: e.nom, actif, updatedAt: t });
    }
  }
  await db.settings.put({ key: REGLAGE_VERSION_MATERIEL, value: VERSION_MATERIEL });
}

// ── Habitudes ────────────────────────────────────────────────────────────────

export type ChampsHabitude = Pick<Habit, "nom" | "domaine" | "jours">;

export async function creerHabitude(db: LevelUpDB, c: ChampsHabitude, now = new Date()) {
  const t = maintenantIso(now);
  const h = HabitSchema.parse({ ...c, id: nouvelId(), actif: true, ordre: await db.habits.count(), createdAt: t, updatedAt: t });
  await db.habits.add(h);
  return h;
}

export async function modifierHabitude(db: LevelUpDB, id: string, c: Partial<ChampsHabitude & { actif: boolean }>, now = new Date()) {
  const h = await db.habits.get(id);
  if (!h) throw new Error("Habitude introuvable");
  await db.habits.put(HabitSchema.parse({ ...h, ...c, updatedAt: maintenantIso(now) }));
}

/** Supprime l'habitude et son historique. L'XP déjà gagnée reste (les actions ont eu lieu). */
export async function supprimerHabitude(db: LevelUpDB, id: string, now = new Date()) {
  await db.transaction("rw", db.habits, db.habitLogs, db.tombstones, async () => {
    const logs = await db.habitLogs.where("habitId").equals(id).primaryKeys();
    await db.habitLogs.bulkDelete(logs);
    await db.habits.delete(id);
    await db.tombstones.put({ id: `habits:${id}`, table: "habits", rowId: id, deletedAt: maintenantIso(now) });
  });
}

/**
 * Marque une habitude pour un jour : « fait », « repos » ou rien (null).
 * Seulement aujourd'hui ou un jour passé. L'XP suit : fait → +XP, sinon retirée.
 */
export async function marquerHabitude(db: LevelUpDB, habitId: string, date: string, statut: "fait" | "repos" | null, now = new Date()) {
  if (date > cleJour(now)) throw new Error("Impossible de valider un jour futur.");
  await db.transaction("rw", [db.habits, db.habitLogs, ...tablesXp(db), db.workouts, db.programmes], async () => {
    const h = await db.habits.get(habitId);
    if (!h) return;
    const id = `${habitId}:${date}`;
    if (statut === null) await db.habitLogs.delete(id);
    else await db.habitLogs.put({ id, habitId, date, statut, updatedAt: maintenantIso(now) });
    if (statut === "fait") await gagnerXp(db, { type: "habitude", sourceId: id, domaine: h.domaine, libelle: h.nom }, now);
    else await annulerXp(db, "habitude", id, now);
    await verifierMissions(db, now);
  });
}

// ── Matériel ─────────────────────────────────────────────────────────────────

async function actifs(db: LevelUpDB): Promise<Set<string>> {
  return new Set((await db.equipment.toArray()).filter((e) => e.actif).map((e) => e.id));
}

export async function programmeActif(db: LevelUpDB): Promise<Programme | null> {
  return (await db.programmes.filter((p) => p.actif).first()) ?? null;
}

/** Active / désactive un équipement et adapte aussitôt le programme en cours. */
export async function basculerEquipement(db: LevelUpDB, id: string, now = new Date()): Promise<string[]> {
  return db.transaction("rw", db.equipment, db.programmes, async () => {
    const e = await db.equipment.get(id);
    if (!e) return [];
    await db.equipment.put({ ...e, actif: !e.actif, updatedAt: maintenantIso(now) });
    const p = await programmeActif(db);
    if (!p) return [];
    const { seances, changements } = adapterAuMateriel(p.seances, await actifs(db));
    if (changements.length) await db.programmes.put({ ...p, seances, remplacements: [...changements, ...p.remplacements].slice(0, 20), updatedAt: maintenantIso(now) });
    return changements;
  });
}

export async function ajouterEquipement(db: LevelUpDB, c: Pick<Equipment, "nom" | "type" | "poids" | "description">, now = new Date()) {
  const e = EquipmentSchema.parse({ ...c, id: nouvelId(), quantite: 1, actif: true, predefini: false, updatedAt: maintenantIso(now) });
  await db.equipment.add(e);
  return e;
}

export async function modifierPoidsEquipement(db: LevelUpDB, id: string, poids: number[], now = new Date()) {
  const e = await db.equipment.get(id);
  if (!e) return;
  await db.equipment.put(EquipmentSchema.parse({ ...e, poids: [...new Set(poids)].sort((a, b) => a - b), updatedAt: maintenantIso(now) }));
}

export async function supprimerEquipement(db: LevelUpDB, id: string) {
  const e = await db.equipment.get(id);
  if (!e || e.predefini) throw new Error("Les équipements de base se désactivent mais ne se suppriment pas.");
  if (e.actif) await basculerEquipement(db, id);
  await db.equipment.delete(id);
}

// ── Programme ────────────────────────────────────────────────────────────────

export async function creerProgramme(db: LevelUpDB, params: ParamsProgramme, now = new Date()): Promise<Programme> {
  const p = ParamsProgrammeSchema.parse(params);
  return db.transaction("rw", db.programmes, db.equipment, async () => {
    const t = maintenantIso(now);
    for (const ancien of await db.programmes.filter((x) => x.actif).toArray()) await db.programmes.put({ ...ancien, actif: false, updatedAt: t });
    const prog: Programme = { id: nouvelId(), params: p, seances: genererProgramme(p, await actifs(db), nouvelId), remplacements: [], actif: true, createdAt: t, updatedAt: t };
    await db.programmes.add(prog);
    return prog;
  });
}

export async function effacerRemplacements(db: LevelUpDB) {
  const p = await programmeActif(db);
  if (p) await db.programmes.put({ ...p, remplacements: [] });
}

// ── Séances ──────────────────────────────────────────────────────────────────

/** Dernières séries enregistrées pour un exercice (pour pré-remplir les charges). */
async function dernieresSeries(db: LevelUpDB, exerciceId: string): Promise<Serie[] | null> {
  const ws = await db.workouts.where("type").equals("muscu").filter((w) => w.statut === "terminee").reverse().sortBy("date");
  for (const w of ws) {
    const x = w.exercices.find((e) => e.exerciceId === exerciceId);
    if (x) return x.series;
  }
  return null;
}

/** Démarre une séance du programme (ou reprend celle déjà en cours aujourd'hui). */
export async function demarrerSeance(db: LevelUpDB, seanceProgrammeId: string, now = new Date()): Promise<Workout> {
  const date = cleJour(now);
  const deja = await db.workouts.filter((w) => w.statut === "en_cours" && w.seanceProgrammeId === seanceProgrammeId).first();
  if (deja) return deja;
  const p = await programmeActif(db);
  const sp = p?.seances.find((s) => s.id === seanceProgrammeId);
  if (!sp) throw new Error("Séance introuvable dans le programme.");
  const exercices = await Promise.all(
    sp.exercices.map(async (x) => {
      const avant = await dernieresSeries(db, x.exerciceId);
      return {
        exerciceId: x.exerciceId,
        cible: x.reps,
        series: Array.from({ length: x.series }, (_, i) => ({ reps: null, charge: avant?.[i]?.charge ?? avant?.[0]?.charge ?? null, rpe: null, fait: false })),
      };
    }),
  );
  const t = maintenantIso(now);
  const w = WorkoutSchema.parse({ id: nouvelId(), date, type: "muscu", nom: sp.nom, seanceProgrammeId, exercices, statut: "en_cours", createdAt: t, updatedAt: t });
  await db.workouts.add(w);
  return w;
}

export async function majSerie(db: LevelUpDB, workoutId: string, exIndex: number, serieIndex: number, serie: Partial<Serie>, now = new Date()) {
  await db.transaction("rw", db.workouts, async () => {
    const w = await db.workouts.get(workoutId);
    if (!w || w.statut !== "en_cours") return;
    const exercices = w.exercices.map((x, i) =>
      i !== exIndex ? x : { ...x, series: x.series.map((s, j) => (j !== serieIndex ? s : SerieSchema.parse({ ...s, ...serie }))) },
    );
    await db.workouts.put({ ...w, exercices, updatedAt: maintenantIso(now) });
  });
}

export async function ajouterSerie(db: LevelUpDB, workoutId: string, exIndex: number, now = new Date()) {
  const w = await db.workouts.get(workoutId);
  if (!w || w.statut !== "en_cours") return;
  const exercices = w.exercices.map((x, i) => {
    if (i !== exIndex || x.series.length >= 10) return x;
    const der = x.series.at(-1);
    return { ...x, series: [...x.series, { reps: null, charge: der?.charge ?? null, rpe: null, fait: false }] };
  });
  await db.workouts.put({ ...w, exercices, updatedAt: maintenantIso(now) });
}

/**
 * Fin de séance, en UNE transaction : séance enregistrée, XP, missions.
 * Aucune XP si aucune série n'a été validée.
 */
export async function terminerSeance(
  db: LevelUpDB,
  id: string,
  fin: { dureeMin: number | null; fatigue: boolean; douleur: boolean; commentaire: string },
  now = new Date(),
): Promise<{ xp: number }> {
  return db.transaction("rw", [db.workouts, db.programmes, db.habits, db.habitLogs, ...tablesXp(db)], async () => {
    const w = await db.workouts.get(id);
    if (!w || w.statut !== "en_cours") return { xp: 0 };
    const nbFaites = w.exercices.reduce((t, x) => t + x.series.filter((s) => s.fait).length, 0);
    if (nbFaites === 0) throw new Error("Valide au moins une série avant de terminer la séance.");
    await db.workouts.put(WorkoutSchema.parse({ ...w, ...fin, statut: "terminee", updatedAt: maintenantIso(now) }));
    const xp = await gagnerXp(db, { type: "seance", sourceId: w.id, domaine: "sport", libelle: w.nom }, now);
    await verifierMissions(db, now);
    return { xp };
  });
}

/** Annuler une séance (en cours ou terminée) : elle ne compte plus et son XP est retirée. */
export async function annulerSeance(db: LevelUpDB, id: string, now = new Date()) {
  await db.transaction("rw", [db.workouts, db.programmes, db.habits, db.habitLogs, db.goals, ...tablesXp(db)], async () => {
    const w = await db.workouts.get(id);
    if (!w) return;
    await db.workouts.put({ ...w, statut: "annulee", updatedAt: maintenantIso(now) });
    await annulerXp(db, w.type === "course" ? "course" : "seance", w.id, now);
    if (w.type === "course") await syncObjectifTrail(db, now);
    await verifierMissions(db, now);
  });
}

export interface SaisieCourse {
  date: string;
  distanceKm: number;
  dureeMin: number;
  sansArret: boolean;
  fatigue: boolean;
  douleur: boolean;
  commentaire: string;
}

export async function enregistrerCourse(db: LevelUpDB, c: SaisieCourse, now = new Date()): Promise<{ xp: number }> {
  if (c.date > cleJour(now)) throw new Error("Impossible d'enregistrer une course dans le futur.");
  return db.transaction("rw", [db.workouts, db.goals, db.programmes, db.habits, db.habitLogs, ...tablesXp(db)], async () => {
    const t = maintenantIso(now);
    const w = WorkoutSchema.parse({ id: nouvelId(), type: "course", nom: `Course ${c.distanceKm} km`, statut: "terminee", createdAt: t, updatedAt: t, ...c });
    await db.workouts.add(w);
    const xp = await gagnerXp(db, { type: "course", sourceId: w.id, domaine: "sport", libelle: w.nom }, now);
    await syncObjectifTrail(db, now);
    await verifierMissions(db, now);
    return { xp };
  });
}

export const LIBELLE_ACTIVITE: Record<NonNullable<Workout["activite"]>, string> = {
  paddle: "Paddle",
  natation: "Natation",
  velo: "Vélo",
  marche: "Marche",
  randonnee: "Randonnée",
  sport_collectif: "Sport collectif",
  autre: "Autre activité",
};

export async function enregistrerActivite(
  db: LevelUpDB,
  c: { date: string; activite: NonNullable<Workout["activite"]>; dureeMin: number; distanceKm: number | null; commentaire: string },
  now = new Date(),
): Promise<{ xp: number }> {
  if (c.date > cleJour(now)) throw new Error("Impossible d'enregistrer une activité dans le futur.");
  return db.transaction("rw", [db.workouts, db.programmes, db.habits, db.habitLogs, ...tablesXp(db)], async () => {
    const t = maintenantIso(now);
    const w = WorkoutSchema.parse({ id: nouvelId(), type: "activite", nom: LIBELLE_ACTIVITE[c.activite], statut: "terminee", createdAt: t, updatedAt: t, ...c });
    await db.workouts.add(w);
    const xp = await gagnerXp(db, { type: "seance", sourceId: w.id, domaine: "sport", libelle: `${w.nom} (${c.dureeMin} min)` }, now);
    await verifierMissions(db, now);
    return { xp };
  });
}

/** L'objectif « trail 15 km » suit la plus longue course faite sans s'arrêter. */
async function syncObjectifTrail(db: LevelUpDB, now: Date) {
  const id = await lireReglage<string | null>(db, REGLAGE_TRAIL, null);
  const g = id ? await db.goals.get(id) : undefined;
  if (!g) return;
  const courses = await db.workouts.where("type").equals("course").filter((w) => w.statut === "terminee" && w.sansArret).toArray();
  const max = Math.max(0, ...courses.map((w) => w.distanceKm ?? 0));
  const val = Math.min(max, g.valeurCible ?? max);
  if (g.valeurActuelle !== val) await db.goals.put({ ...g, valeurActuelle: val, updatedAt: maintenantIso(now) });
}

export async function lierObjectifTrail(db: LevelUpDB, goalId: string | null) {
  await ecrireReglage(db, REGLAGE_TRAIL, goalId);
}

// ── Missions et challenges ───────────────────────────────────────────────────

/** Donne (ou retire) l'XP des missions de la semaine et du challenge du mois en cours. */
export async function verifierMissions(db: LevelUpDB, now = new Date()) {
  const [habits, logs, programme, workouts] = await Promise.all([db.habits.toArray(), db.habitLogs.toArray(), programmeActif(db), db.workouts.toArray()]);
  const sem = cleSemaine(now);
  for (const m of missionsSemaine({ now, habits, logs, programme, workouts })) {
    const sourceId = `${sem}:${m.id}`;
    if (m.reussie) await gagnerXp(db, { type: "challenge_hebdo", sourceId, domaine: m.id === "habitudes" ? "habitudes" : "sport", libelle: m.libelle }, now);
    else await annulerXp(db, "challenge_hebdo", sourceId, now);
  }
  const c = challengeMois(now, workouts);
  const sid = `${cleMois(now)}:${c.id}`;
  if (c.reussie) await gagnerXp(db, { type: "challenge_mensuel", sourceId: sid, domaine: "sport", libelle: c.libelle }, now);
  else await annulerXp(db, "challenge_mensuel", sid, now);
}

// ── Journal libre ────────────────────────────────────────────────────────────

export async function ajouterNoteJournal(db: LevelUpDB, texte: string, now = new Date(), date = cleJour(now)) {
  const t = maintenantIso(now);
  const e = JournalEntrySchema.parse({ id: nouvelId(), date, texte, createdAt: t, updatedAt: t });
  await db.journal.add(e);
  return e;
}

export async function supprimerNoteJournal(db: LevelUpDB, id: string, now = new Date()) {
  await db.transaction("rw", db.journal, db.tombstones, async () => {
    await db.journal.delete(id);
    await db.tombstones.put({ id: `journal:${id}`, table: "journal", rowId: id, deletedAt: maintenantIso(now) });
  });
}

/** Barème personnalisé (Paramètres). */
export async function enregistrerBareme(db: LevelUpDB, perso: Record<string, { xp: number; plafondJour: number | null }>) {
  await ecrireReglage(db, REGLAGES.bareme, perso);
}

export const nomExercice = (id: string) => exerciceParId.get(id)?.nom ?? id;
