"use client";

import Link from "next/link";
import { useCallback, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Check,
  Heart,
  Info,
  Lightbulb,
  Moon,
  Pencil,
  Sunrise,
} from "lucide-react";
import { useAnneeCible, useApp } from "@/components/app-provider";
import { Anneau, BarreProgression, Bouton, Card, Chargement, EtatVide, Panneau, Pastille, cx } from "@/components/ui";
import { BilanSoirForm } from "@/components/bilan-soir";
import { basculerFavori, basculerPriorite, demarrerJournee } from "@/lib/actions";
import { alertes, suggestions, type Message } from "@/lib/coach";
import { ajouterJours, cleJour, dateLongue } from "@/lib/dates";
import { REGLAGES, getDb } from "@/lib/db";
import { progressionMoyenne } from "@/lib/goals";
import { useCitationsPerso, useDomaines, useEtapes, useFavoris, useJour, useObjectifs, useReglage } from "@/lib/hooks";
import { CITATIONS_INTEGREES, LIBELLE_CATEGORIE, citationDuJour, citationsDepuisPerso, remplirCitation } from "@/lib/quotes";
import { compteurAnnee } from "@/lib/year";

export default function MonJour() {
  const { maintenant } = useApp();
  const annee = useAnneeCible();
  const goals = useObjectifs();
  const steps = useEtapes();
  const domaines = useDomaines();
  const aujourdHui = maintenant ? cleJour(maintenant) : null;
  const hier = maintenant ? cleJour(ajouterJours(maintenant, -1)) : null;
  const jour = useJour(aujourdHui);
  const jourHier = useJour(hier);
  const dernierExport = useReglage<string>(REGLAGES.dernierExport);
  const initialiseLe = useReglage<string>(REGLAGES.initialiseLe);
  const [matin, setMatin] = useState(false);
  const [soir, setSoir] = useState(false);
  const fermerMatin = useCallback(() => setMatin(false), []);
  const fermerSoir = useCallback(() => setSoir(false), []);

  if (!maintenant || !goals || !steps || !domaines || jour === undefined || !dernierExport || !initialiseLe) {
    return <Chargement />;
  }

  const c = compteurAnnee(maintenant, annee);
  const progression = progressionMoyenne(goals, steps);
  const entree = { now: maintenant, goals, steps, jour, dernierExport: dernierExport.valeur, initialiseLe: initialiseLe.valeur };
  const listeAlertes = alertes(entree);
  const listeSuggestions = suggestions(entree);

  return (
    <div className="flex flex-col gap-4 lg:gap-5">
      <header className="flex flex-col gap-1">
        <p className="text-sm text-muted">{dateLongue(maintenant)}</p>
        <h1 className="text-2xl font-semibold tracking-tight lg:text-3xl">Mon Jour</h1>
      </header>

      <div className="grid gap-4 lg:grid-cols-3 lg:gap-5">
        <CarteCompteur compteur={c} />
        <CitationDuJour
          now={maintenant}
          ctx={{ jours: c.jours, annee, progression }}
          className="lg:col-span-2"
        />
      </div>

      {!jour?.demarreLe && (
        <section className="flex flex-col items-start gap-3 rounded-2xl border border-primary/30 bg-gradient-to-br from-primary/15 to-card p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-semibold">Prêt pour aujourd&apos;hui ?</p>
            <p className="text-sm text-muted">Choisis tes 3 priorités pour donner une direction à ta journée.</p>
          </div>
          <Bouton variante="primaire" onClick={() => setMatin(true)}>
            <Sunrise className="size-4" /> Commencer ma journée
          </Bouton>
        </section>
      )}

      <div className="grid gap-4 lg:grid-cols-3 lg:gap-5">
        <Card
          titre="Mes 3 priorités"
          className="lg:col-span-2"
          action={
            jour?.demarreLe ? (
              <Bouton variante="fantome" className="min-h-9 px-2" onClick={() => setMatin(true)} aria-label="Modifier mes priorités">
                <Pencil className="size-4" />
              </Bouton>
            ) : null
          }
        >
          {jour?.priorites.length ? (
            <ul className="flex flex-col gap-2">
              {jour.priorites.map((p, i) => (
                <li key={p.id}>
                  <button
                    type="button"
                    onClick={() => basculerPriorite(getDb(), jour.date, p.id)}
                    className="flex min-h-12 w-full items-center gap-3 rounded-xl border border-line bg-surface px-3 text-left transition-colors hover:bg-card-hover"
                    aria-pressed={p.fait}
                  >
                    <span
                      className={cx(
                        "flex size-6 shrink-0 items-center justify-center rounded-full border text-xs",
                        p.fait ? "border-success bg-success text-fond" : "border-line text-muted",
                      )}
                    >
                      {p.fait ? <Check className="size-4" /> : i + 1}
                    </span>
                    <span className={cx("text-sm", p.fait && "text-muted line-through")}>{p.texte}</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <EtatVide titre="Aucune priorité pour aujourd'hui" texte="Clique sur « Commencer ma journée » pour les choisir." />
          )}
        </Card>

        <CarteProgression progression={progression} goals={goals} steps={steps} domaines={domaines} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2 lg:gap-5">
        <Card titre="Alertes">
          <ListeMessages messages={listeAlertes} vide="Aucune alerte. Tout est sous contrôle." />
        </Card>
        <Card titre="Suggestions">
          <ListeMessages messages={listeSuggestions} vide="Rien à te suggérer pour l'instant." />
        </Card>
      </div>

      <Card titre="Rituel du soir">
        {jour?.soir ? (
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-muted">
              Bilan enregistré{jour.soir.humeur ? ` · humeur ${jour.soir.humeur}/5` : ""}. Retrouve-le dans ton{" "}
              <Link href="/journal/" className="text-primary-light underline-offset-2 hover:underline">
                journal
              </Link>
              .
            </p>
            <Bouton onClick={() => setSoir(true)}>
              <Pencil className="size-4" /> Modifier mon bilan
            </Bouton>
          </div>
        ) : (
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-muted">Ce que tu as accompli, ton humeur, ce que tu veux améliorer demain.</p>
            <Bouton onClick={() => setSoir(true)}>
              <Moon className="size-4" /> Faire mon bilan du soir
            </Bouton>
          </div>
        )}
      </Card>

      <Card titre="Bientôt dans Mon Jour">
        <ul className="grid gap-2 text-sm sm:grid-cols-2">
          {[
            ["Mes séances sportives", 2],
            ["Mes habitudes", 2],
            ["Missions quotidiennes et XP", 2],
            ["Prochains événements", 2],
          ].map(([t, p]) => (
            <li key={t} className="flex items-center justify-between rounded-xl border border-dashed border-line px-3 py-2.5 text-muted">
              {t} <Pastille>Phase {p}</Pastille>
            </li>
          ))}
        </ul>
      </Card>

      <PanneauMatin
        ouvert={matin}
        onFermer={fermerMatin}
        actuelles={jour?.priorites.map((p) => p.texte) ?? []}
        reportees={jourHier?.priorites.filter((p) => !p.fait).map((p) => p.texte) ?? []}
        ameliorer={jourHier?.soir?.ameliorer ?? ""}
      />
      <Panneau ouvert={soir} onFermer={fermerSoir} titre="Rituel du soir">
        <BilanSoirForm jour={jour} date={aujourdHui!} onTermine={fermerSoir} />
      </Panneau>
    </div>
  );
}

function CarteCompteur({ compteur: c }: { compteur: ReturnType<typeof compteurAnnee> }) {
  const titre =
    c.phase === "avant" ? `Avant ${c.annee}` : c.phase === "pendant" ? `Année ${c.annee}` : `${c.annee} terminée`;
  return (
    <Card titre={titre}>
      <div className="flex items-center gap-5">
        <Anneau valeur={c.progression} taille={104} epaisseur={9}>
          <span className="text-xl font-semibold">{Math.round(c.progression * 100)}%</span>
          <span className="text-[10px] text-muted">de l&apos;année</span>
        </Anneau>
        <div>
          {c.phase !== "apres" ? (
            <>
              <p className="text-4xl font-semibold tracking-tight" data-testid="compteur-jours">
                {c.jours}
              </p>
              <p className="text-sm text-muted">
                {c.phase === "avant"
                  ? `jour${c.jours > 1 ? "s" : ""} avant le 1er janvier ${c.annee}`
                  : `jour${c.jours > 1 ? "s" : ""} restant${c.jours > 1 ? "s" : ""} jusqu'au 31 décembre`}
              </p>
              {c.jourDeLAnnee && <p className="mt-1 text-xs text-subtle">Jour {c.jourDeLAnnee} sur {c.totalJours}</p>}
            </>
          ) : (
            <>
              <p className="text-base font-semibold">Bravo pour cette année.</p>
              <Link href="/parametres/" className="text-sm text-primary-light hover:underline">
                Préparer une nouvelle année →
              </Link>
            </>
          )}
        </div>
      </div>
    </Card>
  );
}

function CitationDuJour({
  now,
  ctx,
  className,
}: {
  now: Date;
  ctx: { jours: number; annee: number; progression: number | null };
  className?: string;
}) {
  const perso = useCitationsPerso();
  const favoris = useFavoris();
  if (!perso || !favoris) return <Card className={className}><Chargement /></Card>;
  const c = citationDuJour(now, [...CITATIONS_INTEGREES, ...citationsDepuisPerso(perso)], ctx);
  if (!c) return null;
  const fav = favoris.has(c.id);
  return (
    <Card
      className={cx("flex flex-col", className)}
      titre="Phrase du jour"
      action={
        <button
          type="button"
          onClick={() => basculerFavori(getDb(), c.id)}
          aria-pressed={fav}
          aria-label={fav ? "Retirer des favoris" : "Ajouter aux favoris"}
          className="inline-flex size-11 items-center justify-center rounded-xl text-muted hover:bg-card-hover"
        >
          <Heart className={cx("size-5", fav && "fill-danger text-danger")} />
        </button>
      }
    >
      <blockquote className="flex-1 text-lg leading-snug font-medium text-fg lg:text-xl">
        « {remplirCitation(c.texte, ctx)} »
      </blockquote>
      <div className="mt-3 flex items-center gap-2">
        <Pastille ton="info">{LIBELLE_CATEGORIE[c.categorie]}</Pastille>
        {c.perso && <Pastille>Ta phrase</Pastille>}
      </div>
    </Card>
  );
}

function CarteProgression({
  progression,
  goals,
  steps,
  domaines,
}: {
  progression: number | null;
  goals: Parameters<typeof progressionMoyenne>[0];
  steps: Parameters<typeof progressionMoyenne>[1];
  domaines: { id: string; nom: string }[];
}) {
  return (
    <Card titre="Progression générale" action={<Link href="/objectifs/" className="inline-flex min-h-9 items-center text-sm text-primary-light hover:underline">Objectifs <ArrowRight className="ml-1 size-4" /></Link>}>
      <p className="mb-1 text-3xl font-semibold" data-testid="progression-generale">
        {progression === null ? "—" : `${Math.round(progression * 100)} %`}
      </p>
      <p className="mb-4 text-xs text-muted">Moyenne de tes objectifs actifs mesurables</p>
      <ul className="flex flex-col gap-3">
        {domaines.map((d) => {
          const p = progressionMoyenne(goals.filter((g) => g.domainId === d.id), steps);
          return (
            <li key={d.id}>
              <div className="mb-1 flex justify-between gap-2 text-xs">
                <span className="truncate text-muted">{d.nom}</span>
                <span className="text-fg">{p === null ? "—" : `${Math.round(p * 100)} %`}</span>
              </div>
              <BarreProgression valeur={p} label={d.nom} />
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

function ListeMessages({ messages, vide }: { messages: Message[]; vide: string }) {
  if (!messages.length) return <p className="text-sm text-muted">{vide}</p>;
  return (
    <ul className="flex flex-col gap-2">
      {messages.map((m) => {
        const Icone = m.ton === "info" ? Lightbulb : m.ton === "attention" ? Info : AlertTriangle;
        const contenu = (
          <>
            <Icone
              className={cx(
                "mt-0.5 size-4 shrink-0",
                m.ton === "danger" && "text-danger",
                m.ton === "attention" && "text-warning",
                m.ton === "info" && "text-primary-light",
              )}
            />
            <span className="text-sm">{m.texte}</span>
          </>
        );
        return (
          <li key={m.id}>
            {m.lien ? (
              <Link href={m.lien} className="flex min-h-11 items-start gap-3 rounded-xl bg-surface px-3 py-2.5 hover:bg-card-hover">
                {contenu}
              </Link>
            ) : (
              <div className="flex min-h-11 items-start gap-3 rounded-xl bg-surface px-3 py-2.5">{contenu}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

function PanneauMatin({
  ouvert,
  onFermer,
  actuelles,
  reportees,
  ameliorer,
}: {
  ouvert: boolean;
  onFermer: () => void;
  actuelles: string[];
  reportees: string[];
  ameliorer: string;
}) {
  return (
    <Panneau ouvert={ouvert} onFermer={onFermer} titre="Commencer ma journée">
      {ouvert && <FormMatin initiales={actuelles.length ? actuelles : reportees} ameliorer={ameliorer} reporte={!actuelles.length && reportees.length > 0} onTermine={onFermer} />}
    </Panneau>
  );
}

function FormMatin({
  initiales,
  ameliorer,
  reporte,
  onTermine,
}: {
  initiales: string[];
  ameliorer: string;
  reporte: boolean;
  onTermine: () => void;
}) {
  const [valeurs, setValeurs] = useState<string[]>([0, 1, 2].map((i) => initiales[i] ?? ""));
  const [erreur, setErreur] = useState<string | null>(null);
  const valider = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await demarrerJournee(getDb(), valeurs);
      onTermine();
    } catch {
      setErreur("Impossible d'enregistrer. Réessaie.");
    }
  };
  return (
    <form onSubmit={valider} className="flex flex-col gap-4">
      {ameliorer && (
        <div className="rounded-xl border border-line bg-card p-3 text-sm">
          <p className="text-xs text-muted">Hier soir, tu voulais améliorer :</p>
          <p className="mt-1">{ameliorer}</p>
        </div>
      )}
      {reporte && <p className="text-xs text-muted">Les priorités non terminées hier sont reprises. Modifie-les si besoin.</p>}
      {valeurs.map((v, i) => (
        <div key={i} className="flex items-center gap-3">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/15 text-sm font-semibold text-primary-light">
            {i + 1}
          </span>
          <input
            className="min-h-11 w-full rounded-xl border border-line bg-card px-3 text-base text-fg placeholder:text-subtle focus:border-primary focus:outline-none sm:text-sm"
            placeholder={["La chose la plus importante", "Deuxième priorité", "Troisième priorité"][i]}
            value={v}
            maxLength={140}
            aria-label={`Priorité ${i + 1}`}
            onChange={(e) => setValeurs((l) => l.map((x, j) => (j === i ? e.target.value : x)))}
          />
        </div>
      ))}
      {erreur && <p className="text-sm text-danger">{erreur}</p>}
      <Bouton type="submit" variante="primaire" disabled={!valeurs.some((v) => v.trim())}>
        <Sunrise className="size-4" /> C&apos;est parti
      </Bouton>
    </form>
  );
}
