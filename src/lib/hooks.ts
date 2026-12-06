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
