"use client";

import { useState } from "react";
import { Check, ChevronDown, Info, Plus, X } from "lucide-react";
import { Bouton, Card, Champ, Panneau, Pastille, classeSaisie, cx } from "@/components/ui";
import { texteXp, useToast } from "@/components/xp-toast";
import { ajouterSerie, annulerSeance, majSerie, nomExercice, terminerSeance } from "@/lib/actions-sport";
import { getDb } from "@/lib/db";
import { LIBELLE_GROUPE, exerciceParId } from "@/lib/exercices";
import type { Serie, Workout } from "@/lib/schemas";

/** Interface d'entraînement : gros boutons, saisie à une main, série par série. */
export function SeanceEnCours({ w }: { w: Workout }) {
  const [fin, setFin] = useState(false);
  const [annuler, setAnnuler] = useState(false);
  const total = w.exercices.reduce((t, x) => t + x.series.length, 0);
  const faites = w.exercices.reduce((t, x) => t + x.series.filter((s) => s.fait).length, 0);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">{w.nom}</h2>
          <p className="text-sm text-muted">
            {faites}/{total} séries validées
          </p>
        </div>
        <Pastille ton="info">En cours</Pastille>
      </div>
      {w.exercices.map((x, i) => (
        <Exercice key={`${x.exerciceId}-${i}`} w={w} index={i} />
      ))}
      <div className="grid gap-2 sm:grid-cols-2">
        <Bouton variante="primaire" onClick={() => setFin(true)} disabled={faites === 0}>
          <Check className="size-4" /> Terminer la séance
        </Bouton>
        {annuler ? (
          <Bouton variante="danger" onClick={() => annulerSeance(getDb(), w.id)}>Confirmer l&apos;abandon (0 XP)</Bouton>
        ) : (
          <Bouton variante="fantome" onClick={() => setAnnuler(true)}>
            <X className="size-4" /> Abandonner
          </Bouton>
        )}
      </div>
      {faites === 0 && <p className="text-xs text-muted">Valide au moins une série pour pouvoir terminer.</p>}
      <Panneau ouvert={fin} onFermer={() => setFin(false)} titre="Fin de séance">
        {fin && <FinSeance w={w} onTermine={() => setFin(false)} />}
      </Panneau>
    </div>
  );
}

function Exercice({ w, index }: { w: Workout; index: number }) {
  const x = w.exercices[index];
  const e = exerciceParId.get(x.exerciceId);
  const [aide, setAide] = useState(false);
  const toutes = x.series.every((s) => s.fait);
  return (
    <Card className={cx(toutes && "border-success/40")}>
      <div className="mb-3 flex items-start justify-between gap-3">
        <div>
          <p className="font-medium">{nomExercice(x.exerciceId)}</p>
          <p className="text-xs text-muted">
            {e ? LIBELLE_GROUPE[e.groupe] : ""} · objectif {x.cible} {x.cible.includes("s") ? "" : "répétitions"}
          </p>
        </div>
        <button type="button" onClick={() => setAide(!aide)} aria-expanded={aide} aria-label="Voir la technique" className="flex size-11 shrink-0 items-center justify-center rounded-xl text-muted hover:bg-card-hover">
          {aide ? <ChevronDown className="size-4" /> : <Info className="size-4" />}
        </button>
      </div>
      {aide && e && <p className="mb-3 rounded-xl bg-surface p-3 text-sm text-muted">{e.technique}</p>}
      <ul className="flex flex-col gap-2">
        {x.series.map((s, j) => (
          <LigneSerie key={j} w={w} ex={index} index={j} s={s} sansCharge={!!e && e.materiel.length === 0} />
        ))}
      </ul>
      {x.series.length < 10 && (
        <Bouton variante="fantome" className="mt-2 min-h-9" onClick={() => ajouterSerie(getDb(), w.id, index)}>
          <Plus className="size-4" /> Ajouter une série
        </Bouton>
      )}
    </Card>
  );
}

function nombre(v: string): number | null {
  if (v.trim() === "") return null;
  const n = Number(v.replace(",", "."));
  return Number.isFinite(n) && n >= 0 ? n : null;
}

function LigneSerie({ w, ex, index, s, sansCharge }: { w: Workout; ex: number; index: number; s: Serie; sansCharge: boolean }) {
  const maj = (champs: Partial<Serie>) => majSerie(getDb(), w.id, ex, index, champs);
  const entree = "min-h-11 w-full rounded-lg border border-line bg-card px-2 text-center text-base text-fg focus:border-primary focus:outline-none sm:text-sm";
  return (
    <li className={cx("grid grid-cols-[28px_1fr_1fr_1fr_48px] items-center gap-2", s.fait && "opacity-70")}>
      <span className="text-center text-xs text-muted">{index + 1}</span>
      <input
        aria-label={`Série ${index + 1} : charge (kg)`}
        inputMode="decimal"
        placeholder={sansCharge ? "—" : "kg"}
        defaultValue={s.charge ?? ""}
        disabled={s.fait}
        onBlur={(e) => maj({ charge: nombre(e.target.value) })}
        className={entree}
      />
      <input
        aria-label={`Série ${index + 1} : répétitions`}
        inputMode="numeric"
        placeholder="reps"
        defaultValue={s.reps ?? ""}
        disabled={s.fait}
        onBlur={(e) => maj({ reps: nombre(e.target.value) === null ? null : Math.round(nombre(e.target.value)!) })}
        className={entree}
      />
      <select
        aria-label={`Série ${index + 1} : difficulté ressentie`}
        value={s.rpe ?? ""}
        disabled={s.fait}
        onChange={(e) => maj({ rpe: e.target.value ? Number(e.target.value) : null })}
        className={entree}
      >
        <option value="">RPE</option>
        {[5, 6, 7, 8, 9, 10].map((r) => (
          <option key={r} value={r}>{r}</option>
        ))}
      </select>
      <button
        type="button"
        aria-pressed={s.fait}
        aria-label={s.fait ? `Rouvrir la série ${index + 1}` : `Valider la série ${index + 1}`}
        onClick={(e) => {
          // Enregistre les champs encore en cours de saisie avant de valider.
          const ligne = (e.currentTarget.closest("li") as HTMLLIElement).querySelectorAll("input");
          const [c, r] = Array.from(ligne).map((i) => (i as HTMLInputElement).value);
          maj(s.fait ? { fait: false } : { charge: nombre(c), reps: nombre(r) === null ? null : Math.round(nombre(r)!), fait: true });
        }}
        className={cx("flex size-12 items-center justify-center rounded-xl border", s.fait ? "border-success bg-success text-fond" : "border-primary/50 bg-primary/10 text-primary-light")}
      >
        <Check className="size-5" />
      </button>
    </li>
  );
}

function FinSeance({ w, onTermine }: { w: Workout; onTermine: () => void }) {
  const [duree, setDuree] = useState(() => String(Math.max(1, Math.min(240, Math.round((Date.now() - new Date(w.createdAt).getTime()) / 60000)))));
  const [fatigue, setFatigue] = useState(false);
  const [douleur, setDouleur] = useState(false);
  const [commentaire, setCommentaire] = useState("");
  const [erreur, setErreur] = useState<string | null>(null);
  const toast = useToast();
  const valider = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const r = await terminerSeance(getDb(), w.id, { dureeMin: nombre(duree), fatigue, douleur, commentaire });
      toast(texteXp(r.xp, "Séance terminée"));
      onTermine();
    } catch (err) {
      setErreur(err instanceof Error ? err.message : "Impossible d'enregistrer.");
    }
  };
  return (
    <form onSubmit={valider} className="flex flex-col gap-4">
      <Champ label="Durée (minutes)">{(id) => <input id={id} className={classeSaisie} inputMode="numeric" value={duree} onChange={(e) => setDuree(e.target.value)} />}</Champ>
      <div className="grid grid-cols-2 gap-2">
        <button type="button" aria-pressed={fatigue} onClick={() => setFatigue(!fatigue)} className={cx("min-h-12 rounded-xl border text-sm", fatigue ? "border-warning bg-warning/10 text-warning" : "border-line bg-card text-muted")}>
          Je suis fatigué
        </button>
        <button type="button" aria-pressed={douleur} onClick={() => setDouleur(!douleur)} className={cx("min-h-12 rounded-xl border text-sm", douleur ? "border-danger bg-danger/10 text-danger" : "border-line bg-card text-muted")}>
          J&apos;ai une douleur
        </button>
      </div>
      {douleur && <p className="text-xs text-danger">Si la douleur persiste, consulte un professionnel de santé. Le coach te proposera des alternatives plus douces.</p>}
      <Champ label="Commentaire (facultatif)">{(id) => <textarea id={id} className={cx(classeSaisie, "min-h-16")} value={commentaire} onChange={(e) => setCommentaire(e.target.value)} maxLength={1000} />}</Champ>
      {erreur && <p className="text-sm text-danger">{erreur}</p>}
      <Bouton type="submit" variante="primaire">
        <Check className="size-4" /> Enregistrer la séance
      </Bouton>
    </form>
  );
}
