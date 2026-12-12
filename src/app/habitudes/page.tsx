"use client";

import { useCallback, useState } from "react";
import { Check, Flame, Moon, Pencil, Plus, Repeat, Trash2 } from "lucide-react";
import { useApp } from "@/components/app-provider";
import { Bouton, Card, Chargement, Champ, EtatVide, Panneau, Pastille, classeSaisie, cx } from "@/components/ui";
import { texteXp, useToast } from "@/components/xp-toast";
import { creerHabitude, marquerHabitude, modifierHabitude, supprimerHabitude } from "@/lib/actions-sport";
import { ajouterJours, cleJour } from "@/lib/dates";
import { getDb } from "@/lib/db";
import { NOMS_JOURS_COURTS, ORDRE_SEMAINE, estPrevu, libelleJours, meilleureSerie, serieActuelle } from "@/lib/habits";
import { useHabitLogs, useHabitudes } from "@/lib/hooks";
import { DOMAINES_XP, type DomaineXp, type Habit, type HabitLog } from "@/lib/schemas";
import { LIBELLE_DOMAINE, idXp } from "@/lib/xp";

const SUGGESTIONS: { nom: string; domaine: DomaineXp; jours: number[] }[] = [
  { nom: "Boire 2 L d'eau", domaine: "sport", jours: [0, 1, 2, 3, 4, 5, 6] },
  { nom: "Lire 20 minutes", domaine: "vie", jours: [0, 1, 2, 3, 4, 5, 6] },
  { nom: "30 min sur ClairetNet'Eco43", domaine: "business", jours: [1, 2, 3, 4, 5] },
  { nom: "Noter mes dépenses", domaine: "finances", jours: [0, 1, 2, 3, 4, 5, 6] },
  { nom: "Étirements 10 minutes", domaine: "sport", jours: [0, 1, 2, 3, 4, 5, 6] },
];

type Edition = { mode: "creer" } | { mode: "modifier"; habit: Habit } | null;

export default function Habitudes() {
  const { maintenant } = useApp();
  const habits = useHabitudes();
  const logs = useHabitLogs();
  const [edition, setEdition] = useState<Edition>(null);
  const fermer = useCallback(() => setEdition(null), []);
  const toast = useToast();

  if (!maintenant || !habits || !logs) return <Chargement />;
  const actives = habits.filter((h) => h.actif);
  const aujourdHui = cleJour(maintenant);
  const duJour = actives.filter((h) => estPrevu(h, maintenant));
  const faitesAujourdHui = duJour.filter((h) => logs.some((l) => l.habitId === h.id && l.date === aujourdHui && l.statut === "fait")).length;

  const marquer = async (h: Habit, date: string, statut: "fait" | "repos" | null) => {
    try {
      await marquerHabitude(getDb(), h.id, date, statut);
      if (statut === "fait") {
        const ev = await getDb().xpEvents.get(idXp("habitude", `${h.id}:${date}`));
        toast(texteXp(ev?.montant ?? 0, h.nom));
      }
    } catch (e) {
      toast(e instanceof Error ? e.message : "Impossible d'enregistrer.");
    }
  };

  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-semibold tracking-tight lg:text-3xl">Habitudes & Routines</h1>
          <p className="text-sm text-muted">Coche ce que tu as fait. Un jour de repos prévu ne casse jamais ta série.</p>
        </div>
        <Bouton variante="primaire" onClick={() => setEdition({ mode: "creer" })}>
          <Plus className="size-4" /> Nouvelle habitude
        </Bouton>
      </header>

      {actives.length === 0 ? (
        <Card titre="Pour démarrer">
          <EtatVide icone={<Repeat className="size-6" />} titre="Aucune habitude pour l'instant" texte="Ajoute-en une, ou choisis une suggestion :" />
          <div className="mt-3 flex flex-wrap gap-2">
            {SUGGESTIONS.map((s) => (
              <Bouton key={s.nom} onClick={() => creerHabitude(getDb(), s)}>
                <Plus className="size-4" /> {s.nom}
              </Bouton>
            ))}
          </div>
        </Card>
      ) : (
        <Card titre={`Aujourd'hui · ${faitesAujourdHui}/${duJour.length}`}>
          {duJour.length === 0 ? (
            <p className="text-sm text-muted">Aucune habitude prévue aujourd&apos;hui. Profite de ta journée.</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {duJour.map((h) => (
                <LigneHabitude key={h.id} h={h} logs={logs} now={maintenant} onMarquer={marquer} onModifier={() => setEdition({ mode: "modifier", habit: h })} />
              ))}
            </ul>
          )}
        </Card>
      )}

      {actives.length > 0 && (
        <Card titre="Les 7 derniers jours">
          <Grille habits={actives} logs={logs} now={maintenant} onMarquer={marquer} />
          <p className="mt-3 text-xs text-muted">Touche une case pour la changer : fait → repos → vide. Les cases grises sont des jours non prévus.</p>
        </Card>
      )}

      {actives.length > 0 && SUGGESTIONS.some((x) => !habits.some((h) => h.nom === x.nom)) && (
        <Card titre="Idées d'habitudes">
          <div className="flex flex-wrap gap-2">
            {SUGGESTIONS.filter((x) => !habits.some((h) => h.nom === x.nom)).map((x) => (
              <Bouton key={x.nom} variante="fantome" className="border border-dashed border-line" onClick={() => creerHabitude(getDb(), x)}>
                <Plus className="size-4" /> {x.nom}
              </Bouton>
            ))}
          </div>
        </Card>
      )}

      {habits.some((h) => !h.actif) && (
        <Card titre="En pause">
          <ul className="flex flex-col gap-2">
            {habits.filter((h) => !h.actif).map((h) => (
              <li key={h.id} className="flex items-center justify-between gap-3 rounded-xl bg-surface px-3 py-2">
                <span className="text-sm text-muted">{h.nom}</span>
                <Bouton variante="fantome" className="min-h-9" onClick={() => modifierHabitude(getDb(), h.id, { actif: true })}>Reprendre</Bouton>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <Panneau ouvert={!!edition} onFermer={fermer} titre={edition?.mode === "modifier" ? "Modifier l'habitude" : "Nouvelle habitude"}>
        {edition && <FormHabitude key={edition.mode === "modifier" ? edition.habit.id : "nouvelle"} habit={edition.mode === "modifier" ? edition.habit : undefined} onTermine={fermer} />}
      </Panneau>
    </div>
  );
}

function LigneHabitude({
  h,
  logs,
  now,
  onMarquer,
  onModifier,
}: {
  h: Habit;
  logs: HabitLog[];
  now: Date;
  onMarquer: (h: Habit, date: string, s: "fait" | "repos" | null) => void;
  onModifier: () => void;
}) {
  const k = cleJour(now);
  const st = logs.find((l) => l.habitId === h.id && l.date === k)?.statut ?? null;
  const serie = serieActuelle(h, logs, now);
  return (
    <li className="flex items-center gap-2 rounded-xl border border-line bg-surface p-2 pl-3">
      <button
        type="button"
        onClick={() => onMarquer(h, k, st === "fait" ? null : "fait")}
        aria-pressed={st === "fait"}
        aria-label={st === "fait" ? `Décocher ${h.nom}` : `Cocher ${h.nom}`}
        className="flex min-h-11 flex-1 items-center gap-3 text-left"
      >
        <span className={cx("flex size-7 shrink-0 items-center justify-center rounded-lg border", st === "fait" ? "border-success bg-success text-fond" : "border-line")}>
          {st === "fait" && <Check className="size-4" />}
        </span>
        <span className="min-w-0">
          <span className={cx("block text-sm font-medium", st === "fait" && "text-muted line-through")}>{h.nom}</span>
          <span className="flex items-center gap-2 text-xs text-muted">
            {serie > 0 && (
              <span className="inline-flex items-center gap-1 text-warning">
                <Flame className="size-3.5" /> {serie} j
              </span>
            )}
            {st === "repos" ? "Repos aujourd'hui" : LIBELLE_DOMAINE[h.domaine]}
          </span>
        </span>
      </button>
      <button
        type="button"
        onClick={() => onMarquer(h, k, st === "repos" ? null : "repos")}
        aria-pressed={st === "repos"}
        aria-label={`Jour de repos pour ${h.nom}`}
        className={cx("flex size-11 items-center justify-center rounded-xl", st === "repos" ? "bg-primary/15 text-primary-light" : "text-subtle hover:text-fg")}
      >
        <Moon className="size-4" />
      </button>
      <button type="button" onClick={onModifier} aria-label={`Modifier ${h.nom}`} className="flex size-11 items-center justify-center rounded-xl text-subtle hover:text-fg">
        <Pencil className="size-4" />
      </button>
    </li>
  );
}

function Grille({ habits, logs, now, onMarquer }: { habits: Habit[]; logs: HabitLog[]; now: Date; onMarquer: (h: Habit, d: string, s: "fait" | "repos" | null) => void }) {
  const jours = Array.from({ length: 7 }, (_, i) => ajouterJours(now, i - 6));
  return (
    <div className="-mx-1 overflow-x-auto px-1">
      <table className="w-full min-w-[340px] border-separate border-spacing-y-1.5 text-sm">
        <thead>
          <tr>
            <th className="w-full text-left text-xs font-normal text-muted" />
            {jours.map((d) => (
              <th key={d.toISOString()} className="px-0.5 text-center text-[11px] font-normal text-muted">
                {NOMS_JOURS_COURTS[d.getDay()].slice(0, 1)}
                <span className="block text-subtle">{d.getDate()}</span>
              </th>
            ))}
            <th className="pl-2 text-right text-[11px] font-normal text-muted">Record</th>
          </tr>
        </thead>
        <tbody>
          {habits.map((h) => (
            <tr key={h.id}>
              <td className="max-w-0 truncate pr-2 text-sm">{h.nom}</td>
              {jours.map((d) => {
                const k = cleJour(d);
                const st = logs.find((l) => l.habitId === h.id && l.date === k)?.statut ?? null;
                const prevu = estPrevu(h, d);
                const suivant = st === null ? "fait" : st === "fait" ? "repos" : null;
                return (
                  <td key={k} className="px-0.5 text-center">
                    <button
                      type="button"
                      onClick={() => onMarquer(h, k, suivant)}
                      aria-label={`${h.nom} le ${d.getDate()} : ${st ?? (prevu ? "non fait" : "non prévu")}`}
                      className={cx(
                        "inline-flex size-9 items-center justify-center rounded-lg border text-xs",
                        st === "fait" && "border-success bg-success/20 text-success",
                        st === "repos" && "border-primary/40 bg-primary/10 text-primary-light",
                        !st && prevu && "border-line bg-surface",
                        !st && !prevu && "border-transparent bg-line/40",
                      )}
                    >
                      {st === "fait" ? <Check className="size-4" /> : st === "repos" ? <Moon className="size-3.5" /> : ""}
                    </button>
                  </td>
                );
              })}
              <td className="pl-2 text-right text-xs text-muted">{meilleureSerie(h, logs, now)} j</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function FormHabitude({ habit, onTermine }: { habit?: Habit; onTermine: () => void }) {
  const [nom, setNom] = useState(habit?.nom ?? "");
  const [domaine, setDomaine] = useState<DomaineXp>(habit?.domaine ?? "habitudes");
  const [jours, setJours] = useState<number[]>(habit?.jours ?? [0, 1, 2, 3, 4, 5, 6]);
  const [erreur, setErreur] = useState<string | null>(null);
  const [confirmer, setConfirmer] = useState(false);

  const valider = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (habit) await modifierHabitude(getDb(), habit.id, { nom, domaine, jours });
      else await creerHabitude(getDb(), { nom, domaine, jours });
      onTermine();
    } catch {
      setErreur(!nom.trim() ? "Donne un nom à ton habitude." : "Choisis au moins un jour.");
    }
  };

  return (
    <form onSubmit={valider} className="flex flex-col gap-4">
      <Champ label="Nom">{(id) => <input id={id} className={classeSaisie} value={nom} onChange={(e) => setNom(e.target.value)} maxLength={80} placeholder="Ex. : Lire 20 minutes" />}</Champ>
      <Champ label="Domaine">
        {(id) => (
          <select id={id} className={classeSaisie} value={domaine} onChange={(e) => setDomaine(e.target.value as DomaineXp)}>
            {DOMAINES_XP.map((d) => (
              <option key={d} value={d}>{LIBELLE_DOMAINE[d]}</option>
            ))}
          </select>
        )}
      </Champ>
      <fieldset>
        <legend className="mb-1.5 text-sm font-medium">Jours prévus</legend>
        <div className="grid grid-cols-7 gap-1.5">
          {ORDRE_SEMAINE.map((j) => (
            <button
              key={j}
              type="button"
              aria-pressed={jours.includes(j)}
              onClick={() => setJours((l) => (l.includes(j) ? l.filter((x) => x !== j) : [...l, j]))}
              className={cx("min-h-11 rounded-xl border text-xs", jours.includes(j) ? "border-primary bg-primary/15 text-fg" : "border-line bg-card text-muted")}
            >
              {NOMS_JOURS_COURTS[j]}
            </button>
          ))}
        </div>
        <p className="mt-1.5 text-xs text-muted">{jours.length ? libelleJours(jours) : "Aucun jour choisi"}</p>
      </fieldset>
      {erreur && <p className="text-sm text-danger" role="alert">{erreur}</p>}
      <Bouton type="submit" variante="primaire">
        <Check className="size-4" /> {habit ? "Enregistrer" : "Créer l'habitude"}
      </Bouton>
      {habit && (
        <div className="grid gap-2 sm:grid-cols-2">
          <Bouton onClick={async () => { await modifierHabitude(getDb(), habit.id, { actif: false }); onTermine(); }}>Mettre en pause</Bouton>
          {confirmer ? (
            <Bouton variante="danger" onClick={async () => { await supprimerHabitude(getDb(), habit.id); onTermine(); }}>Confirmer la suppression</Bouton>
          ) : (
            <Bouton variante="fantome" className="text-danger" onClick={() => setConfirmer(true)}>
              <Trash2 className="size-4" /> Supprimer
            </Bouton>
          )}
        </div>
      )}
      {habit && <Pastille>L&apos;XP déjà gagnée est conservée</Pastille>}
    </form>
  );
}
