import { masquerJusquau } from "./coach-proactif";
import { type LevelUpDB, maintenantIso } from "./db";
import { type ReponseCoach, ReponseCoachSchema } from "./schemas";

/** Mémorise la réponse de Lucas à une proposition du coach (rien d'autre n'est modifié). */
export async function repondreCoach(db: LevelUpDB, id: string, reponse: ReponseCoach["reponse"], now = new Date()) {
  const r = ReponseCoachSchema.parse({ id, reponse, jusquau: masquerJusquau(reponse, now), updatedAt: maintenantIso(now) });
  await db.coach.put(r);
  return r;
}

/** Réactive toutes les propositions écartées « pour toujours ». */
export async function reinitialiserCoach(db: LevelUpDB) {
  await db.coach.clear();
}
