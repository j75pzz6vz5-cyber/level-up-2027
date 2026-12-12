"use client";

import { useEffect } from "react";
import { AlertTriangle, RotateCcw } from "lucide-react";

/** Écran affiché si une page plante : les données, elles, restent sur l'appareil. */
export default function Erreur({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-4 py-16 text-center">
      <AlertTriangle className="size-10 text-warning" />
      <h1 className="text-xl font-semibold">Oups, cet écran a rencontré un problème</h1>
      <p className="text-sm text-muted">Tes données ne sont pas perdues : elles restent enregistrées sur cet appareil. Réessaie, ou recharge l&apos;app.</p>
      <div className="flex gap-2">
        <button type="button" onClick={() => retry()} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-primary px-4 text-sm font-medium text-white">
          <RotateCcw className="size-4" /> Réessayer
        </button>
        <button type="button" onClick={() => window.location.reload()} className="inline-flex min-h-11 items-center rounded-xl border border-line bg-surface px-4 text-sm">
          Recharger
        </button>
      </div>
    </div>
  );
}
