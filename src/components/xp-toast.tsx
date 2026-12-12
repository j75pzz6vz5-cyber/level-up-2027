"use client";

import { createContext, type ReactNode, useCallback, useContext, useRef, useState } from "react";
import { Sparkles } from "lucide-react";

/** Petit message discret en bas de l'écran (« +50 XP »…). */
const Ctx = createContext<(texte: string) => void>(() => {});

export function ToastProvider({ children }: { children: ReactNode }) {
  const [texte, setTexte] = useState<string | null>(null);
  const t = useRef<ReturnType<typeof setTimeout> | null>(null);
  const afficher = useCallback((x: string) => {
    setTexte(x);
    if (t.current) clearTimeout(t.current);
    t.current = setTimeout(() => setTexte(null), 2600);
  }, []);
  return (
    <Ctx.Provider value={afficher}>
      {children}
      {texte && (
        <div role="status" className="pointer-events-none fixed inset-x-0 bottom-24 z-[60] flex justify-center px-4 lg:bottom-8">
          <div className="flex animate-sheet-in items-center gap-2 rounded-full border border-primary/40 bg-surface px-4 py-2.5 text-sm font-medium shadow-2xl">
            <Sparkles className="size-4 text-primary-light" /> {texte}
          </div>
        </div>
      )}
    </Ctx.Provider>
  );
}

export const useToast = () => useContext(Ctx);

/** Texte de retour après une action qui peut donner de l'XP. */
export function texteXp(xp: number, action: string): string {
  return xp > 0 ? `${action} · +${xp} XP` : `${action} · XP déjà comptée ou plafond du jour atteint`;
}
