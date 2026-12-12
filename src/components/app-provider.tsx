"use client";

import { createContext, type ReactNode, useContext, useEffect, useState } from "react";
import { REGLAGES, getDb, lireReglage } from "@/lib/db";
import { initialiserDonnees } from "@/lib/seed";
import { initialiserPhase2 } from "@/lib/actions-sport";
import { avecBase } from "@/lib/base-path";
import { useLiveQuery } from "dexie-react-hooks";

/**
 * Démarrage de l'application côté navigateur :
 * ouvre la base locale, précharge les données au premier lancement,
 * demande au navigateur de conserver les données, installe le mode hors ligne.
 */
type Etat = "chargement" | "pret" | "erreur";

const Ctx = createContext<{ etat: Etat; erreur: string | null; maintenant: Date | null }>({
  etat: "chargement",
  erreur: null,
  maintenant: null,
});

export function AppProvider({ children }: { children: ReactNode }) {
  const [etat, setEtat] = useState<Etat>("chargement");
  const [erreur, setErreur] = useState<string | null>(null);
  const maintenant = useMaintenant();

  useEffect(() => {
    let annule = false;
    (async () => {
      try {
        const db = getDb();
        await db.open();
        await initialiserDonnees(db, new Date());
        await initialiserPhase2(db, new Date());
        // Demande au navigateur de ne pas effacer les données en cas de manque de place (silencieux).
        void navigator.storage?.persist?.().catch(() => undefined);
        if (!annule) setEtat("pret");
      } catch (e) {
        console.error(e);
        if (!annule) {
          setErreur(
            "Impossible d'ouvrir la base de données locale. Vérifie que tu n'es pas en navigation privée, puis recharge la page.",
          );
          setEtat("erreur");
        }
      }
    })();
    return () => {
      annule = true;
    };
  }, []);

  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register(avecBase("/sw.js"), { scope: avecBase("/") }).catch((e) => console.warn("Service worker non installé", e));
  }, []);

  return <Ctx.Provider value={{ etat, erreur, maintenant }}>{children}</Ctx.Provider>;
}

export function useApp() {
  return useContext(Ctx);
}

/** Date courante, mise à jour chaque minute (null avant l'affichage dans le navigateur). */
function useMaintenant(): Date | null {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    const maj = () => setNow(new Date());
    maj();
    const t = setInterval(maj, 60_000);
    const vis = () => document.visibilityState === "visible" && maj();
    document.addEventListener("visibilitychange", vis);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", vis);
    };
  }, []);
  return now;
}

/** Année cible réglable dans Paramètres (2027 par défaut). */
export function useAnneeCible(): number {
  const { etat } = useApp();
  return useLiveQuery(() => (etat === "pret" ? lireReglage(getDb(), REGLAGES.anneeCible, 2027) : 2027), [etat]) ?? 2027;
}

/** true quand le navigateur signale l'absence de réseau. */
export function useHorsLigne(): boolean {
  const [hors, setHors] = useState(false);
  useEffect(() => {
    const maj = () => setHors(!navigator.onLine);
    maj();
    window.addEventListener("online", maj);
    window.addEventListener("offline", maj);
    return () => {
      window.removeEventListener("online", maj);
      window.removeEventListener("offline", maj);
    };
  }, []);
  return hors;
}
