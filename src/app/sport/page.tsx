"use client";

import { useState } from "react";
import { AlertTriangle, Dumbbell, Footprints, Play, Plus, RotateCcw, Trash2, Waves, X } from "lucide-react";
import { useApp } from "@/components/app-provider";
import { Bouton, Card, Chargement, Champ, EtatVide, Panneau, Pastille, classeSaisie, cx } from "@/components/ui";
import { texteXp, useToast } from "@/components/xp-toast";
import { SeanceEnCours } from "@/components/sport/seance-en-cours";
import {
  LIBELLE_ACTIVITE,
  ajouterEquipement,
  annulerSeance,
  basculerEquipement,
  creerProgramme,
  demarrerSeance,
  effacerRemplacements,
  enregistrerActivite,
  enregistrerCourse,
  modifierPoidsEquipement,
  nomExercice,
  supprimerEquipement,
} from "@/lib/actions-sport";
import { allure, planTrail } from "@/lib/course";
import { cleJour, dateCourte, depuisCle } from "@/lib/dates";
import { getDb } from "@/lib/db";
import { EXERCICES, GROUPES, LIBELLE_GROUPE, estFaisable, exerciceParId } from "@/lib/exercices";
import { NOMS_JOURS_COURTS, ORDRE_SEMAINE } from "@/lib/habits";
import { useMateriel, useObjectifs, useProgramme, useSeances } from "@/lib/hooks";
import { conseilProgression, dureeEstimee } from "@/lib/programme";
import { ACTIVITES, NIVEAUX, OBJECTIFS_MUSCU, type ParamsProgramme, type Workout } from "@/lib/schemas";

const ONGLETS = [
  ["programme", "Programme"],
  ["course", "Course & activités"],
  ["historique", "Historique"],
  ["materiel", "Mon matériel"],
  ["exercices", "Exercices"],
] as const;
type Onglet = (typeof ONGLETS)[number][0];

export default function Sport() {
  const [onglet, setOnglet] = useState<Onglet>("programme");
  const seances = useSeances();
  const enCours = seances?.find((w) => w.statut === "en_cours");

  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight lg:text-3xl">Sport & Physique</h1>
        <p className="text-sm text-muted">Ton programme utilise uniquement le matériel que tu as activé.</p>
      </header>
      {enCours ? (
        <SeanceEnCours w={enCours} />
      ) : (
        <>
          <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0" role="tablist" aria-label="Sections du sport">
            {ONGLETS.map(([id, nom]) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={onglet === id}
                onClick={() => setOnglet(id)}
                className={cx("min-h-10 shrink-0 rounded-full border px-4 text-sm whitespace-nowrap", onglet === id ? "border-primary bg-primary/15 text-fg" : "border-line bg-card text-muted hover:text-fg")}
              >
                {nom}
              </button>
            ))}
          </div>
          {onglet === "programme" && <OngletProgramme />}
          {onglet === "course" && <OngletCourse />}
          {onglet === "historique" && <OngletHistorique />}
          {onglet === "materiel" && <OngletMateriel />}
          {onglet === "exercices" && <OngletExercices />}
        </>
      )}
    </div>
  );
}

// ── Programme ────────────────────────────────────────────────────────────────

const LIBELLE_NIVEAU = { debutant: "Débutant", intermediaire: "Intermédiaire", avance: "Avancé" };
const LIBELLE_OBJ = { muscle: "Prendre du muscle", force: "Gagner en force", tonification: "Me tonifier" };

function OngletProgramme() {
  const { maintenant } = useApp();
  const prog = useProgramme();
  const seances = useSeances();
  const [gen, setGen] = useState(false);
  const toast = useToast();
  if (!prog || !maintenant || !seances) return <Chargement />;
  const p = prog.p;

  if (!p) {
    return (
      <Card titre="Ton programme">
        <EtatVide icone={<Dumbbell className="size-6" />} titre="Pas encore de programme" texte="Indique ton niveau, ton objectif et tes jours disponibles : le programme est créé avec ton matériel." action={<Bouton variante="primaire" onClick={() => setGen(true)}>Créer mon programme</Bouton>} />
        <Panneau ouvert={gen} onFermer={() => setGen(false)} titre="Créer mon programme">
          {gen && <FormProgramme onTermine={() => setGen(false)} />}
        </Panneau>
      </Card>
    );
  }

  const aujourdHui = maintenant.getDay();
  const k = cleJour(maintenant);
  const ordre = [...p.seances].sort((a, b) => ((a.jour + 6) % 7) - ((b.jour + 6) % 7));

  return (
    <div className="flex flex-col gap-4">
      {p.remplacements.length > 0 && (
        <div className="flex flex-col gap-2 rounded-2xl border border-warning/40 bg-warning/10 p-4 text-sm">
          <p className="flex items-center gap-2 font-medium text-warning">
            <AlertTriangle className="size-4" /> Programme adapté à ton matériel
          </p>
          <ul className="flex flex-col gap-1 text-muted">
            {p.remplacements.slice(0, 6).map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ul>
          <Bouton variante="fantome" className="self-start" onClick={() => effacerRemplacements(getDb())}>
            J&apos;ai compris
          </Bouton>
        </div>
      )}
      <Card
        titre={`${LIBELLE_NIVEAU[p.params.niveau]} · ${LIBELLE_OBJ[p.params.objectif]} · ${p.seances.length} séance${p.seances.length > 1 ? "s" : ""}/sem.`}
        action={
          <Bouton variante="fantome" className="min-h-9" onClick={() => setGen(true)}>
            <RotateCcw className="size-4" /> Refaire
          </Bouton>
        }
      >
        <ul className="flex flex-col gap-3">
          {ordre.map((s) => {
            const faite = seances.some((w) => w.seanceProgrammeId === s.id && w.date === k && w.statut === "terminee");
            return (
              <li key={s.id} className={cx("rounded-xl border bg-surface p-3", s.jour === aujourdHui ? "border-primary/50" : "border-line")}>
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-medium">
                      {NOMS_JOURS_COURTS[s.jour]} · {s.nom}
                    </p>
                    <p className="text-xs text-muted">≈ {dureeEstimee(s.exercices)} min · {s.exercices.length} exercices</p>
                  </div>
                  {faite ? (
                    <Pastille ton="succes">Faite aujourd&apos;hui</Pastille>
                  ) : (
                    <Bouton
                      variante={s.jour === aujourdHui ? "primaire" : "secondaire"}
                      className="min-h-10"
                      onClick={async () => {
                        try {
                          await demarrerSeance(getDb(), s.id);
                        } catch (e) {
                          toast(e instanceof Error ? e.message : "Impossible de démarrer.");
                        }
                      }}
                    >
                      <Play className="size-4" /> Démarrer
                    </Bouton>
                  )}
                </div>
                <ol className="flex flex-col gap-1 text-sm">
                  {s.exercices.map((x) => (
                    <li key={x.exerciceId} className="flex justify-between gap-3 text-muted">
                      <span className="text-fg">{nomExercice(x.exerciceId)}</span>
                      <span className="shrink-0 text-xs">
                        {x.series} × {x.reps} · repos {x.repos} s
                      </span>
                    </li>
                  ))}
                </ol>
              </li>
            );
          })}
        </ul>
      </Card>
      <Conseils seances={seances} />
      <Panneau ouvert={gen} onFermer={() => setGen(false)} titre="Refaire mon programme">
        {gen && <FormProgramme initial={p.params} onTermine={() => setGen(false)} />}
      </Panneau>
    </div>
  );
}

function Conseils({ seances }: { seances: Workout[] }) {
  const derniere = seances.find((w) => w.type === "muscu" && w.statut === "terminee");
  if (!derniere) return null;
  return (
    <Card titre={`Conseils après ta séance du ${dateCourte(depuisCle(derniere.date))}`}>
      <ul className="flex flex-col gap-2 text-sm">
        {derniere.exercices.map((x) => {
          const c = conseilProgression(x.cible, x.series, derniere.fatigue, derniere.douleur);
          return (
            <li key={x.exerciceId} className="flex flex-col gap-0.5 rounded-xl bg-surface px-3 py-2">
              <span className="font-medium">{nomExercice(x.exerciceId)}</span>
              <span className={cx("text-xs", c.type === "augmenter" ? "text-success" : c.type === "alleger" ? "text-warning" : "text-muted")}>{c.texte}</span>
            </li>
          );
        })}
      </ul>
      <p className="mt-2 text-xs text-subtle">Ce sont des propositions : rien n&apos;est changé sans ton accord.</p>
    </Card>
  );
}

function FormProgramme({ initial, onTermine }: { initial?: ParamsProgramme; onTermine: () => void }) {
  const [v, setV] = useState<ParamsProgramme>(initial ?? { niveau: "debutant", objectif: "muscle", jours: [1, 3, 5], dureeMax: 50 });
  const [erreur, setErreur] = useState<string | null>(null);
  const valider = async (e: React.FormEvent) => {
    e.preventDefault();
    if (v.jours.length === 7) return setErreur("Garde au moins un jour de repos dans la semaine.");
    try {
      await creerProgramme(getDb(), v);
      onTermine();
    } catch {
      setErreur("Choisis entre 1 et 6 jours.");
    }
  };
  return (
    <form onSubmit={valider} className="flex flex-col gap-4">
      <Champ label="Niveau">
        {(id) => (
          <select id={id} className={classeSaisie} value={v.niveau} onChange={(e) => setV({ ...v, niveau: e.target.value as ParamsProgramme["niveau"] })}>
            {NIVEAUX.map((n) => <option key={n} value={n}>{LIBELLE_NIVEAU[n]}</option>)}
          </select>
        )}
      </Champ>
      <Champ label="Objectif">
        {(id) => (
          <select id={id} className={classeSaisie} value={v.objectif} onChange={(e) => setV({ ...v, objectif: e.target.value as ParamsProgramme["objectif"] })}>
            {OBJECTIFS_MUSCU.map((n) => <option key={n} value={n}>{LIBELLE_OBJ[n]}</option>)}
          </select>
        )}
      </Champ>
      <fieldset>
        <legend className="mb-1.5 text-sm font-medium">Jours de séance</legend>
        <div className="grid grid-cols-7 gap-1.5">
          {ORDRE_SEMAINE.map((j) => (
            <button key={j} type="button" aria-pressed={v.jours.includes(j)} onClick={() => setV({ ...v, jours: v.jours.includes(j) ? v.jours.filter((x) => x !== j) : [...v.jours, j] })} className={cx("min-h-11 rounded-xl border text-xs", v.jours.includes(j) ? "border-primary bg-primary/15 text-fg" : "border-line bg-card text-muted")}>
              {NOMS_JOURS_COURTS[j]}
            </button>
          ))}
        </div>
        <p className="mt-1.5 text-xs text-muted">
          {v.jours.length <= 3 ? "Full body" : v.jours.length === 4 ? "Haut du corps / bas du corps" : "Poussée / tirage / jambes"} · évite deux jours d&apos;affilée sur le même groupe si tu peux.
        </p>
      </fieldset>
      <Champ label={`Durée max par séance : ${v.dureeMax} min`}>
        {(id) => <input id={id} type="range" min={20} max={90} step={5} value={v.dureeMax} onChange={(e) => setV({ ...v, dureeMax: Number(e.target.value) })} className="min-h-11 accent-[var(--color-primary)]" />}
      </Champ>
      {erreur && <p className="text-sm text-danger">{erreur}</p>}
      <Bouton type="submit" variante="primaire" disabled={!v.jours.length}>Créer le programme</Bouton>
    </form>
  );
}

// ── Course & activités ───────────────────────────────────────────────────────

function OngletCourse() {
  const { maintenant } = useApp();
  const seances = useSeances();
  const goals = useObjectifs();
  const [form, setForm] = useState<"course" | "activite" | null>(null);
  if (!maintenant || !seances || !goals) return <Chargement />;
  const courses = seances.filter((w) => w.type === "course" && w.statut === "terminee");
  const record = Math.max(0, ...courses.filter((c) => c.sansArret).map((c) => c.distanceKm ?? 0));
  const plan = planTrail(record);
  const prochaine = plan[0];

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-2 sm:grid-cols-2">
        <Bouton variante="primaire" onClick={() => setForm("course")}>
          <Footprints className="size-4" /> Enregistrer une course
        </Bouton>
        <Bouton onClick={() => setForm("activite")}>
          <Waves className="size-4" /> Autre activité (paddle, vélo…)
        </Bouton>
      </div>
      <Card titre="Objectif trail 15 km">
        <div className="mb-3 flex items-end gap-2">
          <span className="text-3xl font-semibold">{record}</span>
          <span className="pb-1 text-sm text-muted">km courus sans t&apos;arrêter (record)</span>
        </div>
        {record >= 15 ? (
          <p className="text-sm text-success">Objectif atteint. Bravo !</p>
        ) : (
          <>
            <p className="mb-3 text-sm text-muted">
              Programme progressif : environ <span className="text-fg">{plan.length} semaines</span> pour atteindre 15 km, sans jamais augmenter de plus de 10 % par semaine.
            </p>
            <div className="rounded-xl bg-surface p-3 text-sm">
              <p className="font-medium">Cette semaine</p>
              <p className="text-muted">
                Sortie longue : <span className="text-fg">{prochaine.sortieLongueKm} km</span> · volume total ≈ {prochaine.volumeKm} km
              </p>
              <p className="mt-1 text-xs text-muted">{prochaine.conseil}</p>
            </div>
            <details className="mt-3">
              <summary className="min-h-11 cursor-pointer py-2 text-sm text-primary-light">Voir tout le plan</summary>
              <ol className="mt-2 grid gap-1 text-xs sm:grid-cols-2">
                {plan.map((s) => (
                  <li key={s.numero} className="flex justify-between rounded-lg bg-surface px-3 py-1.5">
                    <span>Semaine {s.numero}{s.allegee ? " (légère)" : ""}</span>
                    <span className="text-muted">{s.sortieLongueKm} km</span>
                  </li>
                ))}
              </ol>
            </details>
          </>
        )}
      </Card>
      <Panneau ouvert={form !== null} onFermer={() => setForm(null)} titre={form === "course" ? "Nouvelle course" : "Nouvelle activité"}>
        {form === "course" && <FormCourse onTermine={() => setForm(null)} />}
        {form === "activite" && <FormActivite onTermine={() => setForm(null)} />}
      </Panneau>
    </div>
  );
}

function nombre(v: string): number | null {
  if (v.trim() === "") return null;
  const n = Number(v.replace(",", "."));
  return Number.isFinite(n) && n >= 0 ? n : null;
}

function FormCourse({ onTermine }: { onTermine: () => void }) {
  const [v, setV] = useState({ date: cleJour(new Date()), distance: "", duree: "", sansArret: true, fatigue: false, douleur: false, commentaire: "" });
  const [erreur, setErreur] = useState<string | null>(null);
  const toast = useToast();
  const d = nombre(v.distance);
  const t = nombre(v.duree);
  const valider = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!d || !t) return setErreur("Indique la distance et la durée.");
    try {
      const r = await enregistrerCourse(getDb(), { date: v.date, distanceKm: d, dureeMin: t, sansArret: v.sansArret, fatigue: v.fatigue, douleur: v.douleur, commentaire: v.commentaire });
      toast(texteXp(r.xp, "Course enregistrée"));
      onTermine();
    } catch (err) {
      setErreur(err instanceof Error ? err.message : "Impossible d'enregistrer.");
    }
  };
  return (
    <form onSubmit={valider} className="flex flex-col gap-4">
      <Champ label="Date">{(id) => <input id={id} type="date" className={classeSaisie} value={v.date} max={cleJour(new Date())} onChange={(e) => setV({ ...v, date: e.target.value })} />}</Champ>
      <div className="grid grid-cols-2 gap-3">
        <Champ label="Distance (km)">{(id) => <input id={id} inputMode="decimal" className={classeSaisie} value={v.distance} onChange={(e) => setV({ ...v, distance: e.target.value })} />}</Champ>
        <Champ label="Durée (min)">{(id) => <input id={id} inputMode="numeric" className={classeSaisie} value={v.duree} onChange={(e) => setV({ ...v, duree: e.target.value })} />}</Champ>
      </div>
      {d && t ? <p className="text-sm text-muted">Allure : <span className="text-fg">{allure(t, d)}</span></p> : null}
      <div className="grid grid-cols-3 gap-2">
        {(
          [
            ["sansArret", "Sans m'arrêter"],
            ["fatigue", "Fatigué"],
            ["douleur", "Douleur"],
          ] as const
        ).map(([k, l]) => (
          <button key={k} type="button" aria-pressed={v[k]} onClick={() => setV({ ...v, [k]: !v[k] })} className={cx("min-h-12 rounded-xl border text-xs", v[k] ? "border-primary bg-primary/15 text-fg" : "border-line bg-card text-muted")}>
            {l}
          </button>
        ))}
      </div>
      <Champ label="Commentaire (facultatif)">{(id) => <textarea id={id} className={cx(classeSaisie, "min-h-16")} value={v.commentaire} onChange={(e) => setV({ ...v, commentaire: e.target.value })} maxLength={1000} />}</Champ>
      {erreur && <p className="text-sm text-danger">{erreur}</p>}
      <Bouton type="submit" variante="primaire">Enregistrer</Bouton>
    </form>
  );
}

function FormActivite({ onTermine }: { onTermine: () => void }) {
  const [v, setV] = useState({ date: cleJour(new Date()), activite: "paddle" as (typeof ACTIVITES)[number], duree: "", distance: "", commentaire: "" });
  const [erreur, setErreur] = useState<string | null>(null);
  const toast = useToast();
  const valider = async (e: React.FormEvent) => {
    e.preventDefault();
    const t = nombre(v.duree);
    if (!t) return setErreur("Indique la durée.");
    try {
      const r = await enregistrerActivite(getDb(), { date: v.date, activite: v.activite, dureeMin: t, distanceKm: nombre(v.distance), commentaire: v.commentaire });
      toast(texteXp(r.xp, `${LIBELLE_ACTIVITE[v.activite]} enregistré`));
      onTermine();
    } catch (err) {
      setErreur(err instanceof Error ? err.message : "Impossible d'enregistrer.");
    }
  };
  return (
    <form onSubmit={valider} className="flex flex-col gap-4">
      <Champ label="Activité">
        {(id) => (
          <select id={id} className={classeSaisie} value={v.activite} onChange={(e) => setV({ ...v, activite: e.target.value as typeof v.activite })}>
            {ACTIVITES.map((a) => <option key={a} value={a}>{LIBELLE_ACTIVITE[a]}</option>)}
          </select>
        )}
      </Champ>
      <Champ label="Date">{(id) => <input id={id} type="date" className={classeSaisie} value={v.date} max={cleJour(new Date())} onChange={(e) => setV({ ...v, date: e.target.value })} />}</Champ>
      <div className="grid grid-cols-2 gap-3">
        <Champ label="Durée (min)">{(id) => <input id={id} inputMode="numeric" className={classeSaisie} value={v.duree} onChange={(e) => setV({ ...v, duree: e.target.value })} />}</Champ>
        <Champ label="Distance (km, facultatif)">{(id) => <input id={id} inputMode="decimal" className={classeSaisie} value={v.distance} onChange={(e) => setV({ ...v, distance: e.target.value })} />}</Champ>
      </div>
      <Champ label="Commentaire (facultatif)">{(id) => <textarea id={id} className={cx(classeSaisie, "min-h-16")} value={v.commentaire} onChange={(e) => setV({ ...v, commentaire: e.target.value })} maxLength={1000} />}</Champ>
      {erreur && <p className="text-sm text-danger">{erreur}</p>}
      <Bouton type="submit" variante="primaire">Enregistrer</Bouton>
    </form>
  );
}

// ── Historique ───────────────────────────────────────────────────────────────

function OngletHistorique() {
  const seances = useSeances();
  const [annuler, setAnnuler] = useState<string | null>(null);
  const toast = useToast();
  if (!seances) return <Chargement />;
  const liste = seances.filter((w) => w.statut !== "en_cours");
  if (!liste.length) return <EtatVide titre="Aucune séance enregistrée" texte="Tes séances, courses et activités apparaîtront ici." />;
  return (
    <Card titre={`${liste.filter((w) => w.statut === "terminee").length} séances terminées`}>
      <ul className="flex flex-col gap-2">
        {liste.map((w) => {
          const series = w.exercices.reduce((t, x) => t + x.series.filter((s) => s.fait).length, 0);
          const detail =
            w.type === "course"
              ? `${w.distanceKm} km · ${w.dureeMin} min · ${allure(w.dureeMin ?? 0, w.distanceKm ?? 0) ?? ""}${w.sansArret ? " · sans arrêt" : ""}`
              : w.type === "activite"
                ? `${w.dureeMin} min${w.distanceKm ? ` · ${w.distanceKm} km` : ""}`
                : `${series} séries validées${w.dureeMin ? ` · ${w.dureeMin} min` : ""}`;
          return (
            <li key={w.id} className={cx("flex items-center gap-3 rounded-xl bg-surface px-3 py-2", w.statut === "annulee" && "opacity-50")}>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium">
                  {w.nom} {w.statut === "annulee" && <Pastille>Annulée</Pastille>}
                </p>
                <p className="text-xs text-muted">
                  {dateCourte(depuisCle(w.date))} · {detail}
                </p>
              </div>
              {w.statut === "terminee" &&
                (annuler === w.id ? (
                  <Bouton variante="danger" className="min-h-10 text-xs" onClick={async () => { await annulerSeance(getDb(), w.id); setAnnuler(null); toast("Séance annulée · XP retirée"); }}>
                    Confirmer
                  </Bouton>
                ) : (
                  <button type="button" onClick={() => setAnnuler(w.id)} aria-label={`Annuler ${w.nom}`} className="flex size-11 items-center justify-center rounded-xl text-subtle hover:text-danger">
                    <X className="size-4" />
                  </button>
                ))}
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

// ── Matériel ─────────────────────────────────────────────────────────────────

function OngletMateriel() {
  const materiel = useMateriel();
  const toast = useToast();
  const [ajout, setAjout] = useState(false);
  const [nom, setNom] = useState("");
  if (!materiel) return <Chargement />;
  return (
    <div className="flex flex-col gap-4">
      <Card titre="Mon équipement">
        <ul className="flex flex-col gap-2">
          {materiel.map((e) => (
            <li key={e.id} className="flex flex-col gap-2 rounded-xl border border-line bg-surface p-3">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-medium">{e.nom}</p>
                  <p className="text-xs text-muted">{e.actif ? "Disponible" : "Non disponible"}{e.type ? ` · ${e.type}` : ""}</p>
                </div>
                <div className="flex items-center gap-1">
                  {!e.predefini && (
                    <button type="button" aria-label={`Supprimer ${e.nom}`} onClick={() => supprimerEquipement(getDb(), e.id)} className="flex size-11 items-center justify-center text-subtle hover:text-danger">
                      <Trash2 className="size-4" />
                    </button>
                  )}
                  <button
                    type="button"
                    role="switch"
                    aria-checked={e.actif}
                    aria-label={`${e.nom} disponible`}
                    onClick={async () => {
                      const ch = await basculerEquipement(getDb(), e.id);
                      if (ch.length) toast(`Programme adapté : ${ch.length} exercice${ch.length > 1 ? "s" : ""} remplacé${ch.length > 1 ? "s" : ""}`);
                    }}
                    className={cx("relative h-7 w-12 rounded-full transition-colors", e.actif ? "bg-primary" : "bg-line")}
                  >
                    <span className={cx("absolute top-1 size-5 rounded-full bg-fg transition-all", e.actif ? "left-6" : "left-1")} />
                  </button>
                </div>
              </div>
              {e.id === "halteres" && e.actif && (
                <PoidsHalteres poids={e.poids} onChange={(p) => modifierPoidsEquipement(getDb(), e.id, p)} />
              )}
            </li>
          ))}
        </ul>
        {ajout ? (
          <form
            className="mt-3 flex gap-2"
            onSubmit={async (ev) => {
              ev.preventDefault();
              if (!nom.trim()) return;
              await ajouterEquipement(getDb(), { nom, type: "", poids: [], description: "" });
              setNom("");
              setAjout(false);
            }}
          >
            <input className={classeSaisie} value={nom} onChange={(ev) => setNom(ev.target.value)} placeholder="Ex. : kettlebell 12 kg" aria-label="Nom de l'équipement" maxLength={60} autoFocus />
            <Bouton type="submit" variante="primaire">Ajouter</Bouton>
          </form>
        ) : (
          <Bouton variante="fantome" className="mt-2" onClick={() => setAjout(true)}>
            <Plus className="size-4" /> Ajouter un équipement
          </Bouton>
        )}
        <p className="mt-2 text-xs text-muted">Un nouvel équipement est noté, mais la bibliothèque d&apos;exercices ne l&apos;utilise pas encore.</p>
      </Card>
    </div>
  );
}

function PoidsHalteres({ poids, onChange }: { poids: number[]; onChange: (p: number[]) => void }) {
  const [v, setV] = useState(poids.join(", "));
  return (
    <form
      className="flex flex-col gap-1"
      onSubmit={(e) => {
        e.preventDefault();
        onChange(v.split(/[;,\s]+/).map((x) => Number(x.replace(",", "."))).filter((x) => Number.isFinite(x) && x > 0));
      }}
    >
      <label className="text-xs text-muted" htmlFor="poids-halteres">Poids disponibles (kg)</label>
      <div className="flex gap-2">
        <input id="poids-halteres" className={classeSaisie} value={v} onChange={(e) => setV(e.target.value)} />
        <Bouton type="submit">OK</Bouton>
      </div>
    </form>
  );
}

// ── Exercices ────────────────────────────────────────────────────────────────

function OngletExercices() {
  const materiel = useMateriel();
  const [ouvert, setOuvert] = useState<string | null>(null);
  if (!materiel) return <Chargement />;
  const actifs = new Set(materiel.filter((e) => e.actif).map((e) => e.id));
  const nomMat = new Map(materiel.map((e) => [e.id, e.nom]));
  const ex = ouvert ? exerciceParId.get(ouvert) : null;
  return (
    <div className="flex flex-col gap-4">
      {GROUPES.map((g) => (
        <Card key={g} titre={LIBELLE_GROUPE[g]}>
          <ul className="grid gap-2 sm:grid-cols-2">
            {EXERCICES.filter((e) => e.groupe === g).map((e) => {
              const ok = estFaisable(e, actifs);
              return (
                <li key={e.id}>
                  <button type="button" onClick={() => setOuvert(e.id)} className={cx("flex min-h-12 w-full items-center justify-between gap-2 rounded-xl bg-surface px-3 py-2 text-left hover:bg-card-hover", !ok && "opacity-50")}>
                    <span className="text-sm">{e.nom}</span>
                    <span className="shrink-0 text-[11px] text-muted">{e.materiel.length ? e.materiel.map((m) => nomMat.get(m) ?? m).join(" + ") : "Sans matériel"}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </Card>
      ))}
      <Panneau ouvert={!!ex} onFermer={() => setOuvert(null)} titre={ex?.nom ?? ""}>
        {ex && (
          <div className="flex flex-col gap-3 text-sm">
            <div className="flex flex-wrap gap-2">
              <Pastille ton="info">{LIBELLE_GROUPE[ex.groupe]}</Pastille>
              {ex.secondaires.map((s) => <Pastille key={s}>{s}</Pastille>)}
            </div>
            <p className="text-muted">Matériel : {ex.materiel.length ? ex.materiel.map((m) => nomMat.get(m) ?? m).join(", ") : "aucun (poids du corps)"}</p>
            <p>{ex.technique}</p>
            {ex.variantes && <p className="text-muted">Variantes : {ex.variantes}</p>}
            {!estFaisable(ex, actifs) && <p className="text-warning">Pas faisable avec ton matériel actuel : le programme utilisera une alternative.</p>}
            <p className="text-xs text-subtle">Illustrations et démonstrations : à venir.</p>
          </div>
        )}
      </Panneau>
    </div>
  );
}
