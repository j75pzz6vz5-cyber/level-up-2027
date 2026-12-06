"use client";

import { useCallback, useState } from "react";
import { Check, ChevronRight, Plus, Trash2 } from "lucide-react";
import { useAnneeCible, useApp } from "@/components/app-provider";
import { BarreProgression, Bouton, Card, Chargement, Champ, Panneau, Pastille, classeSaisie, cx } from "@/components/ui";
import {
  type ChampsObjectif,
  ajouterEtape,
  basculerEtape,
  creerObjectif,
  modifierObjectif,
  renommerEtape,
  supprimerEtape,
  supprimerObjectif,
} from "@/lib/actions";
import { cleJour, dateCourte, depuisCle } from "@/lib/dates";
import { getDb } from "@/lib/db";
import { type EtatObjectif, LIBELLE_ETAT, etatObjectif, progressionMoyenne, progressionObjectif, rythmeHebdo } from "@/lib/goals";
import { useDomaines, useEtapes, useObjectifs } from "@/lib/hooks";
import type { Goal, Step } from "@/lib/schemas";

const TON_ETAT: Record<EtatObjectif, "neutre" | "succes" | "attention" | "danger" | "info"> = {
  atteint: "succes",
  a_completer: "neutre",
  echeance_depassee: "danger",
  en_avance: "succes",
  en_retard: "attention",
  dans_les_temps: "info",
  en_pause: "neutre",
  abandonne: "neutre",
};

type Edition = { mode: "modifier"; id: string } | { mode: "creer"; domainId: string } | null;

export default function Objectifs() {
  const { maintenant } = useApp();
  const domaines = useDomaines();
  const goals = useObjectifs();
  const steps = useEtapes();
  const [edition, setEdition] = useState<Edition>(null);
  const [filtre, setFiltre] = useState<string>("tous");
  const fermer = useCallback(() => setEdition(null), []);

  if (!maintenant || !domaines || !goals || !steps) return <Chargement />;

  const visibles = filtre === "tous" ? domaines : domaines.filter((d) => d.id === filtre);
  const enEdition = edition?.mode === "modifier" ? goals.find((g) => g.id === edition.id) : undefined;

  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight lg:text-3xl">Objectifs</h1>
        <p className="text-sm text-muted">Tes 4 grands domaines pour 2027. Touche un objectif pour le modifier ou le découper en étapes.</p>
      </header>

      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0" role="tablist" aria-label="Filtrer par domaine">
        {[{ id: "tous", nom: "Tous" }, ...domaines].map((d) => (
          <button
            key={d.id}
            type="button"
            role="tab"
            aria-selected={filtre === d.id}
            onClick={() => setFiltre(d.id)}
            className={cx(
              "min-h-10 shrink-0 rounded-full border px-4 text-sm whitespace-nowrap transition-colors",
              filtre === d.id ? "border-primary bg-primary/15 text-fg" : "border-line bg-card text-muted hover:text-fg",
            )}
          >
            {d.nom.split(" — ")[0]}
          </button>
        ))}
      </div>

      {visibles.map((d) => {
        const liste = goals.filter((g) => g.domainId === d.id);
        const p = progressionMoyenne(liste, steps);
        return (
          <Card
            key={d.id}
            titre={d.nom}
            action={
              <Bouton variante="fantome" className="min-h-9 px-2" onClick={() => setEdition({ mode: "creer", domainId: d.id })}>
                <Plus className="size-4" /> Ajouter
              </Bouton>
            }
          >
            <div className="mb-4 flex items-center gap-3">
              <BarreProgression valeur={p} label={`Progression ${d.nom}`} />
              <span className="w-12 shrink-0 text-right text-sm font-medium">{p === null ? "—" : `${Math.round(p * 100)} %`}</span>
            </div>
            {liste.length === 0 ? (
              <p className="text-sm text-muted">Aucun objectif dans ce domaine.</p>
            ) : (
              <ul className="flex flex-col gap-2">
                {liste.map((g) => (
                  <LigneObjectif key={g.id} goal={g} steps={steps.get(g.id) ?? []} now={maintenant} onOuvrir={() => setEdition({ mode: "modifier", id: g.id })} />
                ))}
              </ul>
            )}
          </Card>
        );
      })}

      <Panneau ouvert={!!edition} onFermer={fermer} titre={edition?.mode === "creer" ? "Nouvel objectif" : "Objectif"}>
        {edition?.mode === "creer" && <FormObjectif key="nouveau" domainId={edition.domainId} onTermine={fermer} />}
        {enEdition && (
          <div className="flex flex-col gap-6">
            <Etapes goal={enEdition} steps={steps.get(enEdition.id) ?? []} />
            <FormObjectif key={enEdition.id} goal={enEdition} domainId={enEdition.domainId} onTermine={fermer} />
          </div>
        )}
      </Panneau>
    </div>
  );
}

function LigneObjectif({ goal, steps, now, onOuvrir }: { goal: Goal; steps: Step[]; now: Date; onOuvrir: () => void }) {
  const p = progressionObjectif(goal, steps);
  const e = etatObjectif(goal, steps, now);
  const detail =
    goal.type === "quantitatif"
      ? goal.valeurDepart === null
        ? `Objectif : ${goal.valeurCible ?? "?"} ${goal.unite}`
        : `${goal.valeurActuelle ?? goal.valeurDepart} / ${goal.valeurCible ?? "?"} ${goal.unite}`
      : steps.length
        ? `${steps.filter((s) => s.fait).length} / ${steps.length} étapes`
        : "Aucune étape";
  return (
    <li>
      <button
        type="button"
        onClick={onOuvrir}
        className={cx(
          "flex w-full items-center gap-3 rounded-xl border border-line bg-surface p-3 text-left transition-colors hover:bg-card-hover",
          (goal.statut === "abandonne" || goal.statut === "en_pause") && "opacity-60",
        )}
      >
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="text-sm font-medium">{goal.titre}</span>
            {goal.importance === 3 && <Pastille ton="info">Majeur</Pastille>}
          </div>
          <div className="mt-2 flex items-center gap-3">
            <BarreProgression valeur={p} className="max-w-48" label={goal.titre} />
            <span className="text-xs text-muted">{p === null ? "—" : `${Math.round(p * 100)} %`}</span>
          </div>
          <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-muted">
            <span>{detail}</span>
            <span aria-hidden>·</span>
            <span>Échéance {dateCourte(depuisCle(goal.echeance))}</span>
            <Pastille ton={TON_ETAT[e]}>{LIBELLE_ETAT[e]}</Pastille>
          </div>
        </div>
        <ChevronRight className="size-5 shrink-0 text-subtle" />
      </button>
    </li>
  );
}

function nombreOuNull(v: string): number | null {
  if (v.trim() === "") return null;
  const n = Number(v.replace(",", "."));
  return Number.isFinite(n) ? n : null;
}

function FormObjectif({ goal, domainId, onTermine }: { goal?: Goal; domainId: string; onTermine: () => void }) {
  const annee = useAnneeCible();
  const aujourdHui = cleJour(new Date());
  const [v, setV] = useState({
    titre: goal?.titre ?? "",
    description: goal?.description ?? "",
    type: goal?.type ?? ("jalons" as Goal["type"]),
    unite: goal?.unite ?? "",
    valeurDepart: goal?.valeurDepart?.toString() ?? "",
    valeurCible: goal?.valeurCible?.toString() ?? "",
    valeurActuelle: goal?.valeurActuelle?.toString() ?? "",
    dateDebut: goal?.dateDebut ?? aujourdHui,
    echeance: goal?.echeance ?? `${annee}-12-31`,
    statut: goal?.statut ?? ("actif" as Goal["statut"]),
    importance: goal?.importance ?? 1,
  });
  const [erreur, setErreur] = useState<string | null>(null);
  const [confirmer, setConfirmer] = useState(false);
  const set = <K extends keyof typeof v>(k: K, x: (typeof v)[K]) => setV((o) => ({ ...o, [k]: x }));

  const valider = async (e: React.FormEvent) => {
    e.preventDefault();
    setErreur(null);
    const champs: ChampsObjectif = {
      domainId,
      titre: v.titre,
      description: v.description,
      type: v.type,
      unite: v.unite.trim(),
      valeurDepart: nombreOuNull(v.valeurDepart),
      valeurCible: nombreOuNull(v.valeurCible),
      valeurActuelle: nombreOuNull(v.valeurActuelle),
      dateDebut: v.dateDebut,
      echeance: v.echeance,
      statut: v.statut,
      importance: v.importance,
    };
    try {
      if (goal) await modifierObjectif(getDb(), goal.id, champs);
      else await creerObjectif(getDb(), champs);
      onTermine();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "";
      setErreur(msg.startsWith("[") ? "Vérifie les champs : le titre est obligatoire et les dates doivent être valides." : msg || "Impossible d'enregistrer.");
    }
  };

  const supprimer = async () => {
    if (!goal) return;
    await supprimerObjectif(getDb(), goal.id);
    onTermine();
  };

  return (
    <form onSubmit={valider} className="flex flex-col gap-4">
      {goal && <h3 className="text-sm font-semibold tracking-wide text-muted uppercase">Détails</h3>}
      <Champ label="Titre">{(id) => <input id={id} className={classeSaisie} value={v.titre} onChange={(e) => set("titre", e.target.value)} maxLength={140} required />}</Champ>
      <Champ label="Description">{(id) => <textarea id={id} className={cx(classeSaisie, "min-h-16")} value={v.description} onChange={(e) => set("description", e.target.value)} maxLength={1000} />}</Champ>

      <fieldset>
        <legend className="mb-1.5 text-sm font-medium">Comment mesurer la progression ?</legend>
        <div className="grid grid-cols-2 gap-2">
          {(
            [
              ["jalons", "Par étapes", "Cocher des étapes"],
              ["quantitatif", "Par valeur", "kg, km, €…"],
            ] as const
          ).map(([t, l, a]) => (
            <button
              key={t}
              type="button"
              aria-pressed={v.type === t}
              onClick={() => set("type", t)}
              className={cx("min-h-14 rounded-xl border px-3 text-left", v.type === t ? "border-primary bg-primary/10" : "border-line bg-card")}
            >
              <span className="block text-sm font-medium">{l}</span>
              <span className="block text-xs text-muted">{a}</span>
            </button>
          ))}
        </div>
      </fieldset>

      {v.type === "quantitatif" && (
        <div className="grid grid-cols-2 gap-3">
          <Champ label="Départ">{(id) => <input id={id} inputMode="decimal" className={classeSaisie} value={v.valeurDepart} onChange={(e) => set("valeurDepart", e.target.value)} />}</Champ>
          <Champ label="Cible">{(id) => <input id={id} inputMode="decimal" className={classeSaisie} value={v.valeurCible} onChange={(e) => set("valeurCible", e.target.value)} />}</Champ>
          <Champ label="Actuel">{(id) => <input id={id} inputMode="decimal" className={classeSaisie} value={v.valeurActuelle} onChange={(e) => set("valeurActuelle", e.target.value)} />}</Champ>
          <Champ label="Unité">{(id) => <input id={id} className={classeSaisie} value={v.unite} onChange={(e) => set("unite", e.target.value)} maxLength={20} placeholder="kg, km, €" />}</Champ>
        </div>
      )}
      {goal && v.type === "quantitatif" && (() => {
        const r = rythmeHebdo({ ...goal, valeurDepart: nombreOuNull(v.valeurDepart), valeurCible: nombreOuNull(v.valeurCible), valeurActuelle: nombreOuNull(v.valeurActuelle), echeance: v.echeance }, new Date());
        return r !== null ? (
          <p className="rounded-xl bg-card px-3 py-2 text-xs text-muted">
            Rythme nécessaire : {new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 }).format(r)} {v.unite} par semaine.
          </p>
        ) : null;
      })()}

      <div className="grid grid-cols-2 gap-3">
        <Champ label="Début">{(id) => <input id={id} type="date" className={classeSaisie} value={v.dateDebut} onChange={(e) => set("dateDebut", e.target.value)} required />}</Champ>
        <Champ label="Échéance">{(id) => <input id={id} type="date" className={classeSaisie} value={v.echeance} onChange={(e) => set("echeance", e.target.value)} required />}</Champ>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Champ label="Statut">
          {(id) => (
            <select id={id} className={classeSaisie} value={v.statut} onChange={(e) => set("statut", e.target.value as Goal["statut"])}>
              <option value="actif">Actif</option>
              <option value="atteint">Atteint</option>
              <option value="en_pause">En pause</option>
              <option value="abandonne">Abandonné</option>
            </select>
          )}
        </Champ>
        <Champ label="Importance">
          {(id) => (
            <select id={id} className={classeSaisie} value={v.importance} onChange={(e) => set("importance", Number(e.target.value))}>
              <option value={1}>Normale</option>
              <option value={2}>Importante</option>
              <option value={3}>Majeure</option>
            </select>
          )}
        </Champ>
      </div>

      {erreur && <p className="text-sm text-danger" role="alert">{erreur}</p>}
      <Bouton type="submit" variante="primaire">
        <Check className="size-4" /> {goal ? "Enregistrer" : "Créer l'objectif"}
      </Bouton>
      {goal &&
        (confirmer ? (
          <div className="flex flex-col gap-2 rounded-xl border border-danger/40 bg-danger/10 p-3">
            <p className="text-sm">Supprimer « {goal.titre} » et ses étapes ? C&apos;est définitif.</p>
            <div className="grid grid-cols-2 gap-2">
              <Bouton onClick={() => setConfirmer(false)}>Annuler</Bouton>
              <Bouton variante="danger" onClick={supprimer}>Supprimer</Bouton>
            </div>
          </div>
        ) : (
          <Bouton variante="fantome" className="text-danger" onClick={() => setConfirmer(true)}>
            <Trash2 className="size-4" /> Supprimer l&apos;objectif
          </Bouton>
        ))}
    </form>
  );
}

function Etapes({ goal, steps }: { goal: Goal; steps: Step[] }) {
  const [nouvelle, setNouvelle] = useState("");
  const ajouter = async (e: React.FormEvent) => {
    e.preventDefault();
    const titre = nouvelle.trim();
    if (!titre) return;
    setNouvelle(""); // vidé tout de suite : on peut enchaîner la saisie sans rien perdre
    await ajouterEtape(getDb(), goal.id, titre);
  };
  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-baseline justify-between">
        <h3 className="text-sm font-semibold tracking-wide text-muted uppercase">Étapes</h3>
        {steps.length > 0 && <span className="text-xs text-muted">{steps.filter((s) => s.fait).length} / {steps.length}</span>}
      </div>
      {goal.type === "quantitatif" && <p className="text-xs text-muted">Pour cet objectif, la progression vient des valeurs ; les étapes servent de repères.</p>}
      <ul className="flex flex-col gap-1.5">
        {steps.map((s) => (
          <li key={s.id} className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => basculerEtape(getDb(), s.id)}
              aria-pressed={s.fait}
              aria-label={s.fait ? `Décocher ${s.titre}` : `Cocher ${s.titre}`}
              className="flex size-11 shrink-0 items-center justify-center"
            >
              <span className={cx("flex size-6 items-center justify-center rounded-md border", s.fait ? "border-success bg-success text-fond" : "border-line")}>
                {s.fait && <Check className="size-4" />}
              </span>
            </button>
            <input
              defaultValue={s.titre}
              aria-label="Titre de l'étape"
              onBlur={(e) => e.target.value.trim() && e.target.value !== s.titre && renommerEtape(getDb(), s.id, e.target.value)}
              className={cx("min-h-11 flex-1 rounded-lg bg-transparent px-2 text-sm focus:bg-card focus:outline-none", s.fait && "text-muted line-through")}
            />
            <button type="button" onClick={() => supprimerEtape(getDb(), s.id)} aria-label={`Supprimer ${s.titre}`} className="flex size-11 shrink-0 items-center justify-center text-subtle hover:text-danger">
              <Trash2 className="size-4" />
            </button>
          </li>
        ))}
      </ul>
      <form onSubmit={ajouter} className="flex gap-2">
        <input className={classeSaisie} placeholder="Nouvelle étape" value={nouvelle} onChange={(e) => setNouvelle(e.target.value)} maxLength={140} aria-label="Nouvelle étape" />
        <Bouton type="submit" variante="secondaire" aria-label="Ajouter l'étape" disabled={!nouvelle.trim()}>
          <Plus className="size-4" />
        </Bouton>
      </form>
    </section>
  );
}
