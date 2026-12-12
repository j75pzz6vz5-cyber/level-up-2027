"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Dumbbell, Footprints, Repeat, Target } from "lucide-react";
import { useApp } from "@/components/app-provider";
import { Bouton, Card, Chargement, cx } from "@/components/ui";
import { nomExercice } from "@/lib/actions-sport";
import { ajouterJours, cleJour, dateLongue } from "@/lib/dates";
import { estPrevu } from "@/lib/habits";
import { useHabitLogs, useHabitudes, useObjectifs, useProgramme, useSeances } from "@/lib/hooks";
import { lundi } from "@/lib/missions";

/** Planning de la semaine : séances prévues et faites, habitudes, échéances d'objectifs. */
export default function Planning() {
  const { maintenant } = useApp();
  const prog = useProgramme();
  const workouts = useSeances();
  const habits = useHabitudes();
  const logs = useHabitLogs();
  const goals = useObjectifs();
  const [decalage, setDecalage] = useState(0);
  if (!maintenant || !prog || !workouts || !habits || !logs || !goals) return <Chargement />;

  const debut = ajouterJours(lundi(maintenant), decalage * 7);
  const jours = Array.from({ length: 7 }, (_, i) => ajouterJours(debut, i));
  const aujourdHui = cleJour(maintenant);
  const fin = ajouterJours(debut, 6);
  const titre = `Semaine du ${debut.getDate()} ${debut.toLocaleDateString("fr-FR", { month: "short" })} au ${fin.getDate()} ${fin.toLocaleDateString("fr-FR", { month: "short" })}`;

  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight lg:text-3xl">Planning</h1>
          <p className="text-sm text-muted">{titre}</p>
        </div>
        <div className="flex gap-2">
          <Bouton aria-label="Semaine précédente" onClick={() => setDecalage(decalage - 1)}><ChevronLeft className="size-4" /></Bouton>
          <Bouton onClick={() => setDecalage(0)} disabled={decalage === 0}>Cette semaine</Bouton>
          <Bouton aria-label="Semaine suivante" onClick={() => setDecalage(decalage + 1)}><ChevronRight className="size-4" /></Bouton>
        </div>
      </header>

      <ol className="grid gap-3 lg:grid-cols-7 lg:gap-2">
        {jours.map((d) => {
          const k = cleJour(d);
          const seance = prog.p?.seances.find((s) => s.jour === d.getDay());
          const faites = workouts.filter((w) => w.date === k && w.statut === "terminee");
          const hab = habits.filter((h) => h.actif && estPrevu(h, d));
          const habFaites = hab.filter((h) => logs.some((l) => l.habitId === h.id && l.date === k && l.statut === "fait")).length;
          const echeances = goals.filter((g) => g.echeance === k && g.statut === "actif");
          const vide = !seance && !faites.length && !hab.length && !echeances.length;
          return (
            <li key={k}>
              <Card className={cx("h-full p-3 sm:p-3", k === aujourdHui && "border-primary/60")}>
                <p className={cx("mb-2 text-sm font-medium", k === aujourdHui ? "text-primary-light" : "text-fg")}>{dateLongue(d).replace(/ \d{4}$/, "")}</p>
                <ul className="flex flex-col gap-1.5 text-xs">
                  {seance && !faites.some((w) => w.seanceProgrammeId === seance.id) && (
                    <li className="flex items-start gap-1.5 text-muted" title={seance.exercices.map((x) => nomExercice(x.exerciceId)).join(", ")}>
                      <Dumbbell className="mt-0.5 size-3.5 shrink-0" /> Prévu : {seance.nom}
                    </li>
                  )}
                  {faites.map((w) => (
                    <li key={w.id} className="flex items-start gap-1.5 text-success">
                      {w.type === "course" ? <Footprints className="mt-0.5 size-3.5 shrink-0" /> : <Dumbbell className="mt-0.5 size-3.5 shrink-0" />} {w.nom} ✓
                    </li>
                  ))}
                  {hab.length > 0 && (
                    <li className="flex items-start gap-1.5 text-muted">
                      <Repeat className="mt-0.5 size-3.5 shrink-0" /> Habitudes {k <= aujourdHui ? `${habFaites}/${hab.length}` : `(${hab.length})`}
                    </li>
                  )}
                  {echeances.map((g) => (
                    <li key={g.id} className="flex items-start gap-1.5 text-warning">
                      <Target className="mt-0.5 size-3.5 shrink-0" /> Échéance : {g.titre}
                    </li>
                  ))}
                  {vide && <li className="text-subtle">Rien de prévu</li>}
                </ul>
              </Card>
            </li>
          );
        })}
      </ol>
      {!prog.p && (
        <p className="text-sm text-muted">
          Crée ton programme dans{" "}
          <Link href="/sport/" className="text-primary-light hover:underline">Sport & Physique</Link> pour voir tes séances ici.
        </p>
      )}
    </div>
  );
}
