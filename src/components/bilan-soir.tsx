"use client";

import { useState } from "react";
import { Moon } from "lucide-react";
import { enregistrerBilanSoir } from "@/lib/actions";
import { getDb } from "@/lib/db";
import type { Day } from "@/lib/schemas";
import { Bouton, Champ, classeSaisie, cx } from "./ui";

const HUMEURS = ["Difficile", "Bof", "Correcte", "Bonne", "Excellente"];

/** Formulaire du rituel du soir. Pré-rempli avec les priorités faites / non faites. */
export function BilanSoirForm({ jour, date, onTermine }: { jour: Day | null; date: string; onTermine: () => void }) {
  const s = jour?.soir;
  const faites = jour?.priorites.filter((p) => p.fait).map((p) => `• ${p.texte}`).join("\n") ?? "";
  const nonFaites = jour?.priorites.filter((p) => !p.fait).map((p) => `• ${p.texte}`).join("\n") ?? "";
  const [v, setV] = useState({
    accompli: s?.accompli ?? faites,
    nonFait: s?.nonFait ?? nonFaites,
    humeur: s?.humeur ?? null,
    depenses: s?.depenses ?? "",
    activites: s?.activites ?? "",
    ameliorer: s?.ameliorer ?? "",
  });
  const [erreur, setErreur] = useState<string | null>(null);
  const maj = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLTextAreaElement>) => setV({ ...v, [k]: e.target.value });

  const valider = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await enregistrerBilanSoir(getDb(), v, new Date(), date);
      onTermine();
    } catch {
      setErreur("Impossible d'enregistrer le bilan. Réessaie.");
    }
  };

  const zone = cx(classeSaisie, "min-h-20 resize-y");
  return (
    <form onSubmit={valider} className="flex flex-col gap-4">
      <Champ label="Ce que j'ai accompli">{(id) => <textarea id={id} className={zone} value={v.accompli} onChange={maj("accompli")} maxLength={2000} />}</Champ>
      <Champ label="Ce que je n'ai pas fait">{(id) => <textarea id={id} className={zone} value={v.nonFait} onChange={maj("nonFait")} maxLength={2000} />}</Champ>
      <fieldset className="flex flex-col gap-1.5">
        <legend className="mb-1.5 text-sm font-medium">Mon humeur</legend>
        <div className="grid grid-cols-5 gap-1.5">
          {HUMEURS.map((h, i) => (
            <button
              key={h}
              type="button"
              aria-pressed={v.humeur === i + 1}
              onClick={() => setV({ ...v, humeur: v.humeur === i + 1 ? null : i + 1 })}
              className={cx(
                "flex min-h-14 flex-col items-center justify-center rounded-xl border text-xs transition-colors",
                v.humeur === i + 1 ? "border-primary bg-primary/15 text-fg" : "border-line bg-card text-muted hover:bg-card-hover",
              )}
            >
              <span className="text-base font-semibold">{i + 1}</span>
              <span className="text-[10px]">{h}</span>
            </button>
          ))}
        </div>
      </fieldset>
      <Champ label="Mes dépenses importantes" aide="Le suivi détaillé arrivera avec le module Finances.">
        {(id) => <textarea id={id} className={zone} value={v.depenses} onChange={maj("depenses")} maxLength={1000} />}
      </Champ>
      <Champ label="Mes activités">{(id) => <textarea id={id} className={zone} value={v.activites} onChange={maj("activites")} maxLength={1000} />}</Champ>
      <Champ label="Ce que je veux améliorer demain" aide="Tu le retrouveras demain matin en commençant ta journée.">
        {(id) => <textarea id={id} className={zone} value={v.ameliorer} onChange={maj("ameliorer")} maxLength={1000} />}
      </Champ>
      {erreur && <p className="text-sm text-danger">{erreur}</p>}
      <Bouton type="submit" variante="primaire">
        <Moon className="size-4" /> Enregistrer mon bilan
      </Bouton>
    </form>
  );
}
