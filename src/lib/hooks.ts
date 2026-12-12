"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { getDb } from "./db";
import { grouperEtapes } from "./goals";

/** Lectures « en direct » de la base : l'écran se met à jour tout seul après chaque action. */

export function useDomaines() {
  return useLiveQuery(() => getDb().domains.orderBy("ordre").toArray(), []);
}

export function useObjectifs() {
  return useLiveQuery(() => getDb().goals.orderBy("ordre").toArray(), []);
}

export function useEtapes() {
  return useLiveQuery(async () => grouperEtapes(await getDb().steps.toArray()), []);
}

export function useJour(date: string | null) {
  return useLiveQuery(async () => (date ? ((await getDb().days.get(date)) ?? null) : null), [date]);
}

export function useReglage<T>(key: string) {
  return useLiveQuery(async () => {
    const r = await getDb().settings.get(key);
    return { valeur: (r?.value ?? null) as T | null };
  }, [key]);
}

export function useCitationsPerso() {
  return useLiveQuery(() => getDb().quotes.orderBy("categorie").toArray(), []);
}

export function useFavoris() {
  return useLiveQuery(async () => new Set((await getDb().favorites.toArray()).map((f) => f.quoteId)), []);
}

// ── Phase 2 ──────────────────────────────────────────────────────────────────

export function useXpEvents() {
  return useLiveQuery(() => getDb().xpEvents.toArray(), []);
}

export function useHabitudes() {
  return useLiveQuery(() => getDb().habits.orderBy("ordre").toArray(), []);
}

export function useHabitLogs() {
  return useLiveQuery(() => getDb().habitLogs.toArray(), []);
}

export function useMateriel() {
  return useLiveQuery(() => getDb().equipment.toArray(), []);
}

export function useProgramme() {
  return useLiveQuery(async () => ({ p: (await getDb().programmes.filter((x) => x.actif).first()) ?? null }), []);
}

export function useSeances() {
  return useLiveQuery(() => getDb().workouts.orderBy("date").reverse().toArray(), []);
}

export function useNotesJournal() {
  return useLiveQuery(() => getDb().journal.orderBy("date").reverse().toArray(), []);
}

export function useJours() {
  return useLiveQuery(() => getDb().days.toArray(), []);
}

// ── Phase 3 ──────────────────────────────────────────────────────────────────

/** Toutes les données d'argent en une lecture (les écrans filtrent perso / pro). */
export function useFinances() {
  return useLiveQuery(async () => {
    const db = getDb();
    const [transactions, charges, budgets, alertes, epargnes, versements, achats] = await Promise.all([
      db.transactions.orderBy("date").reverse().toArray(),
      db.charges.toArray(),
      db.budgets.toArray(),
      db.alertes.toArray(),
      db.epargnes.toArray(),
      db.versements.orderBy("date").reverse().toArray(),
      db.achats.toArray(),
    ]);
    return { transactions, charges, budgets, alertes, epargnes, versements, achats };
  }, []);
}

export function useDressing() {
  return useLiveQuery(async () => ({ vetements: await getDb().vetements.toArray(), tenues: await getDb().tenues.toArray() }), []);
}

export function useVie() {
  return useLiveQuery(() => getDb().vie.toArray(), []);
}

// ── Phase 4 ──────────────────────────────────────────────────────────────────

export function useCommandes() {
  return useLiveQuery(() => getDb().commandes.orderBy("createdAt").reverse().limit(50).toArray(), []);
}

// ── Phase 5 ──────────────────────────────────────────────────────────────────

export function useBusiness() {
  return useLiveQuery(async () => {
    const db = getDb();
    const [prospects, devis, contenus] = await Promise.all([db.prospects.toArray(), db.devis.toArray(), db.contenus.toArray()]);
    return { prospects, devis, contenus };
  }, []);
}

// ── Phase 7 ──────────────────────────────────────────────────────────────────

export function useReponsesCoach() {
  return useLiveQuery(() => getDb().coach.toArray(), []);
}
