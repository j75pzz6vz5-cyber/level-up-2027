"use client";

import { useState } from "react";
import { ChevronLeft, ChevronRight, ThumbsUp, TrendingUp } from "lucide-react";
import { useApp } from "@/components/app-provider";
import { Card, Chargement, Choix, cx } from "@/components/ui";
import { bilan, lecture, periode } from "@/lib/coach-proactif";
import { euros } from "@/lib/finances";
import { useBusiness, useFinances, useHabitLogs, useHabitudes, useJours, useObjectifs, useSeances, useXpEvents } from "@/lib/hooks";

type Type = "semaine" | "mois" | "annee";

export default function Bilans() {
  const { maintenant } = useApp();
  const workouts = useSeances();
  const habits = useHabitudes();
  const logs = useHabitLogs();
  const xp = useXpEvents();
  const days = useJours();
  const fin = useFinances();
  const goals = useObjectifs();
  const biz = useBusiness();
  const [type, setType] = useState<Type>("semaine");
  const [decalage, setDecalage] = useState(0);

  if (!maintenant || !workouts || !habits || !logs || !xp || !days || !fin || !goals || !biz) return <Chargement />;
  const donnees = { workouts, habits, logs, xp, days, transactions: fin.transactions, versements: fin.versements, goals, devis: biz.devis };
  const p = periode(type, maintenant, decalage);
  const pAvant = periode(type, maintenant, decalage - 1);
  const b = bilan(donnees, p.debut, p.fin);
  const avant = bilan(donnees, pAvant.debut, pAvant.fin);
  const l = lecture(b, avant);

  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight lg:text-3xl">Bilans</h1>
        <p className="text-sm text-muted">Uniquement ce que tu as enregistré. Comparé à la période précédente.</p>
      </header>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Choix label="Période" valeur={type} onChange={(v) => { setType(v); setDecalage(0); }} options={[{ v: "semaine", label: "Semaine" }, { v: "mois", label: "Mois" }, { v: "annee", label: "Année" }]} />
        <div className="flex items-center gap-1">
          <button type="button" aria-label="Période précédente" onClick={() => setDecalage(decalage - 1)} className="flex size-11 items-center justify-center rounded-xl text-muted hover:bg-card-hover hover:text-fg">
            <ChevronLeft className="size-5" />
          </button>
          <span className="min-w-40 text-center text-sm font-medium" data-testid="periode">{p.titre}</span>
          <button type="button" aria-label="Période suivante" disabled={decalage >= 0} onClick={() => setDecalage(decalage + 1)} className="flex size-11 items-center justify-center rounded-xl text-muted hover:bg-card-hover hover:text-fg disabled:opacity-30">
            <ChevronRight className="size-5" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat titre="Séances muscu" valeur={b.seances} avant={avant.seances} />
        <Stat titre="Km courus" valeur={b.kmCourus} avant={avant.kmCourus} />
        <Stat titre="Activités" valeur={b.activites} avant={avant.activites} />
        <Stat titre="XP gagnée" valeur={b.xp} avant={avant.xp} />
        <Stat titre="Habitudes tenues" texte={b.tauxHabitudes === null ? "—" : `${Math.round(b.tauxHabitudes * 100)} %`} />
        <Stat titre="Priorités faites" texte={`${b.prioritesFaites} / ${b.prioritesTotal}`} />
        <Stat titre="Humeur moyenne" texte={b.humeurMoyenne === null ? "—" : `${String(b.humeurMoyenne).replace(".", ",")} / 5`} />
        <Stat titre="Objectifs atteints" valeur={b.objectifsAtteints} />
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card titre="Argent perso">
          <Ligne label="Revenus" valeur={euros(b.revenusPerso)} />
          <Ligne label="Dépenses" valeur={euros(b.depensesPerso)} />
          <Ligne label="Épargne versée" valeur={euros(b.epargneVersee)} />
        </Card>
        <Card titre="ClairetNet'Eco43">
          <Ligne label="CA encaissé" valeur={euros(b.caEncaisse)} />
          <p className="mt-2 text-xs text-muted">Totaux séparés : rien n&apos;est mélangé avec tes finances perso.</p>
        </Card>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card titre="Points forts">
          {l.forts.length ? (
            <ul className="flex flex-col gap-2" data-testid="forts">
              {l.forts.map((x) => <li key={x} className="flex gap-2 text-sm"><ThumbsUp className="mt-0.5 size-4 shrink-0 text-success" /> {x}</li>)}
            </ul>
          ) : <p className="text-sm text-muted">Pas encore assez de données sur cette période.</p>}
        </Card>
        <Card titre="À améliorer">
          {l.ameliorer.length ? (
            <ul className="flex flex-col gap-2">
              {l.ameliorer.map((x) => <li key={x} className="flex gap-2 text-sm"><TrendingUp className="mt-0.5 size-4 shrink-0 text-warning" /> {x}</li>)}
            </ul>
          ) : <p className="text-sm text-muted">Rien de particulier. Bravo.</p>}
        </Card>
      </div>
    </div>
  );
}

function Stat({ titre, valeur, avant, texte }: { titre: string; valeur?: number; avant?: number; texte?: string }) {
  const diff = valeur !== undefined && avant !== undefined ? Math.round((valeur - avant) * 10) / 10 : null;
  return (
    <div className="rounded-2xl border border-line bg-card p-4">
      <p className="text-xs font-medium tracking-wide text-muted uppercase">{titre}</p>
      <p className="mt-1 text-2xl font-semibold tabular-nums" data-testid={`stat-${titre}`}>{texte ?? String(valeur ?? 0).replace(".", ",")}</p>
      {diff !== null && diff !== 0 && (
        <p className={cx("text-xs", diff > 0 ? "text-success" : "text-muted")}>{diff > 0 ? "+" : ""}{String(diff).replace(".", ",")} vs avant</p>
      )}
    </div>
  );
}

function Ligne({ label, valeur }: { label: string; valeur: string }) {
  return (
    <p className="flex justify-between gap-2 py-1 text-sm">
      <span className="text-muted">{label}</span>
      <span className="font-medium tabular-nums">{valeur}</span>
    </p>
  );
}

