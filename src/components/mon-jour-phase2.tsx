"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, CalendarDays, Check, Circle, Dumbbell, Play, Sparkles } from "lucide-react";
import { Bouton, Card, Chargement, Pastille, cx } from "./ui";
import { texteXp, useToast } from "./xp-toast";
import { demarrerSeance, marquerHabitude } from "@/lib/actions-sport";
import { ajouterJours, cleJour, depuisCle, joursEntre } from "@/lib/dates";
import { getDb } from "@/lib/db";
import { NOMS_JOURS_COURTS, estPrevu, serieActuelle } from "@/lib/habits";
import { useHabitLogs, useHabitudes, useObjectifs, useProgramme, useSeances, useXpEvents } from "@/lib/hooks";
import { quetesDuJour } from "@/lib/missions";
import type { Day } from "@/lib/schemas";
import { idXp, niveauDepuisXp, totaux } from "@/lib/xp";

/** Cartes « Mon Jour » de la phase 2 : séance, habitudes, quêtes, niveau, prochains événements. */
export function MonJourPhase2({ now, jour }: { now: Date; jour: Day | null }) {
  const prog = useProgramme();
  const workouts = useSeances();
  const habits = useHabitudes();
  const logs = useHabitLogs();
  const xp = useXpEvents();
  const goals = useObjectifs();
  const toast = useToast();
  const router = useRouter();
  if (!prog || !workouts || !habits || !logs || !xp || !goals) return <Chargement />;

  const k = cleJour(now);
  const seance = prog.p?.seances.find((s) => s.jour === now.getDay());
  const enCours = workouts.find((w) => w.statut === "en_cours");
  const faitesAujourdHui = workouts.filter((w) => w.date === k && w.statut === "terminee");
  const duJour = habits.filter((h) => h.actif && estPrevu(h, now));
  const quetes = quetesDuJour({ now, jour, habits, logs, programme: prog.p, workouts });
  const n = niveauDepuisXp(totaux(xp).total);
  const xpJour = xp.filter((e) => e.jour === k && e.statut === "acquis").reduce((t, e) => t + e.montant, 0);

  // Prochains événements (7 jours) : séances prévues et échéances d'objectifs.
  const evenements: { date: Date; texte: string }[] = [];
  for (let i = 1; i <= 7; i++) {
    const d = ajouterJours(now, i);
    const s = prog.p?.seances.find((x) => x.jour === d.getDay());
    if (s) evenements.push({ date: d, texte: `Séance : ${s.nom}` });
  }
  for (const g of goals.filter((g) => g.statut === "actif")) {
    const j = joursEntre(now, depuisCle(g.echeance));
    if (j >= 0 && j <= 30) evenements.push({ date: depuisCle(g.echeance), texte: `Échéance : ${g.titre}` });
  }
  evenements.sort((a, b) => a.date.getTime() - b.date.getTime());

  return (
    <>
      <div className="grid gap-4 lg:grid-cols-3 lg:gap-5">
        <Card titre="Ma séance du jour" action={<Link href="/sport/" className="inline-flex min-h-9 items-center text-sm text-primary-light hover:underline">Sport <ArrowRight className="ml-1 size-4" /></Link>}>
          {enCours ? (
            <div className="flex flex-col gap-3">
              <p className="text-sm">Séance en cours : <span className="font-medium">{enCours.nom}</span></p>
              <Link href="/sport/" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-medium text-white hover:bg-primary-light">
                <Play className="size-4" /> Reprendre
              </Link>
            </div>
          ) : faitesAujourdHui.length ? (
            <ul className="flex flex-col gap-1.5 text-sm">
              {faitesAujourdHui.map((w) => (
                <li key={w.id} className="flex items-center gap-2 text-success">
                  <Check className="size-4" /> {w.nom}
                </li>
              ))}
            </ul>
          ) : seance ? (
            <div className="flex flex-col gap-3">
              <p className="text-sm">
                <span className="font-medium">{seance.nom}</span>
                <span className="block text-xs text-muted">{seance.exercices.length} exercices</span>
              </p>
              <Bouton
                variante="primaire"
                onClick={async () => {
                  await demarrerSeance(getDb(), seance.id);
                  router.push("/sport/");
                }}
              >
                <Dumbbell className="size-4" /> Démarrer la séance
              </Bouton>
            </div>
          ) : (
            <p className="text-sm text-muted">{prog.p ? "Jour de repos. La récupération fait partie de la progression." : "Crée ton programme dans Sport & Physique."}</p>
          )}
        </Card>

        <Card titre={`Mes habitudes · ${duJour.filter((h) => logs.some((l) => l.habitId === h.id && l.date === k && l.statut === "fait")).length}/${duJour.length}`} action={<Link href="/habitudes/" className="inline-flex min-h-9 items-center text-sm text-primary-light hover:underline">Tout voir <ArrowRight className="ml-1 size-4" /></Link>}>
          {duJour.length === 0 ? (
            <p className="text-sm text-muted">{habits.length ? "Aucune habitude prévue aujourd'hui." : "Ajoute tes premières habitudes."}</p>
          ) : (
            <ul className="flex flex-col gap-1.5">
              {duJour.map((h) => {
                const st = logs.find((l) => l.habitId === h.id && l.date === k)?.statut ?? null;
                const serie = serieActuelle(h, logs, now);
                return (
                  <li key={h.id}>
                    <button
                      type="button"
                      aria-pressed={st === "fait"}
                      onClick={async () => {
                        await marquerHabitude(getDb(), h.id, k, st === "fait" ? null : "fait");
                        if (st !== "fait") toast(texteXp((await getDb().xpEvents.get(idXp("habitude", `${h.id}:${k}`)))?.montant ?? 0, h.nom));
                      }}
                      className="flex min-h-11 w-full items-center gap-3 rounded-xl bg-surface px-3 text-left hover:bg-card-hover"
                    >
                      <span className={cx("flex size-6 shrink-0 items-center justify-center rounded-md border", st === "fait" ? "border-success bg-success text-fond" : "border-line")}>
                        {st === "fait" && <Check className="size-4" />}
                      </span>
                      <span className={cx("flex-1 text-sm", st === "fait" && "text-muted line-through")}>{h.nom}</span>
                      {st === "repos" ? <Pastille>Repos</Pastille> : serie > 0 ? <span className="text-xs text-warning">{serie} j</span> : null}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        <Card titre="Missions du jour" action={<Link href="/challenges/" className="inline-flex min-h-9 items-center gap-1 text-sm text-primary-light hover:underline"><Sparkles className="size-4" /> Niv. {n.niveau}</Link>}>
          <ul className="flex flex-col gap-1.5 text-sm">
            {quetes.map((q) => (
              <li key={q.id} className={cx("flex items-center gap-2", q.faite && "text-muted")}>
                {q.faite ? <Check className="size-4 text-success" /> : <Circle className="size-4 text-subtle" />}
                <span className={cx(q.faite && "line-through")}>{q.libelle}</span>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-muted">
            Aujourd&apos;hui : <span className="text-primary-light">+{xpJour} XP</span> · {n.xpPourNiveauSuivant - n.xpDansNiveau} XP avant le niveau {n.niveau + 1}
          </p>
        </Card>
      </div>

      <Card titre="Prochains événements" action={<Link href="/planning/" className="inline-flex min-h-9 items-center text-sm text-primary-light hover:underline">Planning <ArrowRight className="ml-1 size-4" /></Link>}>
        {evenements.length === 0 ? (
          <p className="text-sm text-muted">Rien de prévu dans les prochains jours.</p>
        ) : (
          <ul className="grid gap-2 sm:grid-cols-2">
            {evenements.slice(0, 6).map((e) => (
              <li key={e.texte + e.date.toISOString()} className="flex items-center gap-3 rounded-xl bg-surface px-3 py-2 text-sm">
                <CalendarDays className="size-4 shrink-0 text-muted" />
                <span className="w-16 shrink-0 text-xs text-muted">
                  {NOMS_JOURS_COURTS[e.date.getDay()]} {e.date.getDate()}
                </span>
                <span className="truncate">{e.texte}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}
