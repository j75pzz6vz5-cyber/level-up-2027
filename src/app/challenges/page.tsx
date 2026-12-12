"use client";

import { useState } from "react";
import { Award, Check, Lock } from "lucide-react";
import { useApp } from "@/components/app-provider";
import { Anneau, BarreProgression, Card, Chargement, EtatVide, Pastille, cx } from "@/components/ui";
import { calculerBadges } from "@/lib/badges";
import { dateCourte, depuisCle } from "@/lib/dates";
import { useHabitLogs, useHabitudes, useJours, useObjectifs, useProgramme, useSeances, useXpEvents } from "@/lib/hooks";
import { challengeMois, missionsSemaine, type Mission } from "@/lib/missions";
import { DOMAINES_XP } from "@/lib/schemas";
import { LIBELLE_DOMAINE, niveauDepuisXp, totaux } from "@/lib/xp";

export default function Challenges() {
  const { maintenant } = useApp();
  const xp = useXpEvents();
  const habits = useHabitudes();
  const logs = useHabitLogs();
  const prog = useProgramme();
  const workouts = useSeances();
  const goals = useObjectifs();
  const days = useJours();
  const [filtre, setFiltre] = useState<string>("tous");

  if (!maintenant || !xp || !habits || !logs || !prog || !workouts || !goals || !days) return <Chargement />;

  const t = totaux(xp);
  const n = niveauDepuisXp(t.total);
  const missions = missionsSemaine({ now: maintenant, habits, logs, programme: prog.p, workouts });
  const mois = challengeMois(maintenant, workouts);
  const badges = calculerBadges({ now: maintenant, workouts, habits, logs, goals, days, xp });
  const historique = [...xp].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).filter((e) => filtre === "tous" || e.domaine === filtre);

  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight lg:text-3xl">Challenges & XP</h1>
        <p className="text-sm text-muted">L&apos;XP vient uniquement d&apos;actions réellement enregistrées. Annuler une action retire son XP.</p>
      </header>

      <div className="grid gap-4 lg:grid-cols-3 lg:gap-5">
        <Card titre="Profil">
          <div className="flex items-center gap-5">
            <Anneau valeur={n.progression} taille={104} epaisseur={9}>
              <span className="text-[10px] text-muted">Niveau</span>
              <span className="text-3xl font-semibold" data-testid="niveau">{n.niveau}</span>
            </Anneau>
            <div>
              <p className="text-2xl font-semibold" data-testid="xp-total">{t.total} XP</p>
              <p className="text-sm text-muted">
                {n.xpPourNiveauSuivant - n.xpDansNiveau} XP avant le niveau {n.niveau + 1}
              </p>
            </div>
          </div>
        </Card>
        <Card titre="Niveaux par domaine" className="lg:col-span-2">
          <ul className="grid gap-3 sm:grid-cols-2">
            {DOMAINES_XP.map((d) => {
              const nd = niveauDepuisXp(t.parDomaine[d]);
              return (
                <li key={d}>
                  <div className="mb-1 flex justify-between text-xs">
                    <span className="text-muted">{LIBELLE_DOMAINE[d]}</span>
                    <span>
                      Niv. {nd.niveau} · {t.parDomaine[d]} XP
                    </span>
                  </div>
                  <BarreProgression valeur={nd.progression} label={LIBELLE_DOMAINE[d]} />
                </li>
              );
            })}
          </ul>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2 lg:gap-5">
        <Card titre="Missions de la semaine · +100 XP chacune">
          {missions.length ? <ListeMissions missions={missions} /> : <p className="text-sm text-muted">Crée un programme de sport ou des habitudes pour débloquer les missions.</p>}
        </Card>
        <Card titre="Challenge du mois · +150 XP">
          <ListeMissions missions={[mois]} />
        </Card>
      </div>

      <Card titre={`Badges · ${badges.filter((b) => b.obtenu).length}/${badges.length}`}>
        <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
          {badges.map((b) => (
            <li key={b.id} className={cx("flex flex-col gap-1 rounded-xl border p-3", b.obtenu ? "border-primary/40 bg-primary/10" : "border-line bg-surface")}>
              <span className={cx("flex items-center gap-1.5 text-sm font-medium", !b.obtenu && "text-muted")}>
                {b.obtenu ? <Award className="size-4 text-primary-light" /> : <Lock className="size-3.5 text-subtle" />} {b.nom}
              </span>
              <span className="text-xs text-muted">{b.condition}</span>
            </li>
          ))}
        </ul>
      </Card>

      <Card
        titre="Historique des XP"
        action={
          <select aria-label="Filtrer par domaine" value={filtre} onChange={(e) => setFiltre(e.target.value)} className="min-h-9 rounded-lg border border-line bg-surface px-2 text-sm">
            <option value="tous">Tous</option>
            {DOMAINES_XP.map((d) => <option key={d} value={d}>{LIBELLE_DOMAINE[d]}</option>)}
          </select>
        }
      >
        {historique.length === 0 ? (
          <EtatVide titre="Aucun XP pour l'instant" texte="Coche une habitude, termine une séance ou une étape d'objectif." />
        ) : (
          <ul className="flex flex-col gap-1.5">
            {historique.slice(0, 100).map((e) => (
              <li key={e.id} className={cx("flex items-center justify-between gap-3 rounded-xl bg-surface px-3 py-2 text-sm", e.statut === "annule" && "opacity-50")}>
                <span className="min-w-0">
                  <span className="block truncate">{e.libelle}</span>
                  <span className="text-xs text-muted">
                    {dateCourte(depuisCle(e.jour))} · {LIBELLE_DOMAINE[e.domaine]}
                    {e.plafonne && " · plafond du jour atteint"}
                  </span>
                </span>
                {e.statut === "annule" ? <Pastille>Annulé</Pastille> : <span className="shrink-0 font-medium text-primary-light">+{e.montant} XP</span>}
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

function ListeMissions({ missions }: { missions: Mission[] }) {
  return (
    <ul className="flex flex-col gap-3">
      {missions.map((m) => (
        <li key={m.id}>
          <div className="mb-1 flex items-center justify-between gap-2 text-sm">
            <span className="flex items-center gap-1.5">
              {m.reussie && <Check className="size-4 text-success" />}
              {m.libelle}
            </span>
            <span className="shrink-0 text-xs text-muted">
              {m.actuel}/{m.cible}
              {m.id === "habitudes" ? " %" : ""}
            </span>
          </div>
          <BarreProgression valeur={Math.min(1, m.actuel / m.cible)} label={m.libelle} />
        </li>
      ))}
    </ul>
  );
}
