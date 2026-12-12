import { EXERCICES, type Exercice, type Groupe, alternative, estFaisable, exerciceParId } from "./exercices";
import type { ExercicePrevu, ParamsProgramme, SeanceProgramme, Serie } from "./schemas";

/**
 * Générateur de programme de musculation (local, sans IA).
 * - 1 à 3 séances : full body ; 4 : haut / bas ; 5-6 : push / pull / jambes.
 * - N'utilise QUE le matériel actif (+ poids du corps).
 * - Respecte la durée max : échauffement 8 min + séries × (45 s + repos).
 */

const SPLITS: Record<string, { nom: string; groupes: Groupe[] }[]> = {
  full: [{ nom: "Full body", groupes: ["jambes", "pectoraux", "dos", "epaules", "biceps", "triceps", "abdominaux"] }],
  hautbas: [
    { nom: "Haut du corps", groupes: ["pectoraux", "dos", "epaules", "biceps", "triceps"] },
    { nom: "Bas du corps et gainage", groupes: ["jambes", "jambes", "jambes", "abdominaux", "abdominaux"] },
  ],
  ppl: [
    { nom: "Poussée (pecs, épaules, triceps)", groupes: ["pectoraux", "pectoraux", "epaules", "epaules", "triceps"] },
    { nom: "Tirage (dos, biceps)", groupes: ["dos", "dos", "dos", "biceps", "biceps", "abdominaux"] },
    { nom: "Jambes et gainage", groupes: ["jambes", "jambes", "jambes", "jambes", "abdominaux"] },
  ],
};

function choisirSplit(n: number) {
  if (n <= 3) return SPLITS.full;
  if (n === 4) return SPLITS.hautbas;
  return SPLITS.ppl;
}

export function dosage(p: ParamsProgramme, e: Exercice): Omit<ExercicePrevu, "exerciceId"> {
  const series = p.niveau === "debutant" ? 3 : p.niveau === "intermediaire" ? (e.base ? 4 : 3) : 4;
  if (e.isometrique) return { series, reps: p.niveau === "debutant" ? "20-30 s" : "30-45 s", repos: 60 };
  if (p.objectif === "force") return { series, reps: e.base ? "5-6" : "8-10", repos: e.base ? 150 : 90 };
  if (p.objectif === "tonification") return { series, reps: "12-15", repos: 60 };
  return { series, reps: e.base ? "8-12" : "10-15", repos: e.base ? 90 : 75 };
}

export const ECHAUFFEMENT_MIN = 8;
export function dureeEstimee(exos: ExercicePrevu[]): number {
  const s = exos.reduce((t, x) => t + x.series * (45 + x.repos), 0);
  return Math.round(ECHAUFFEMENT_MIN + s / 60);
}

/** Choisit, pour une liste de groupes, des exercices faisables et variés. */
function remplir(groupes: Groupe[], actifs: Set<string>, p: ParamsProgramme, decalage: number): ExercicePrevu[] {
  const pris = new Set<string>();
  const res: ExercicePrevu[] = [];
  for (const g of groupes) {
    let options = EXERCICES.filter((e) => e.groupe === g && estFaisable(e, actifs) && !pris.has(e.id) && e.difficulte <= (p.niveau === "debutant" ? 2 : 3));
    // Avec du matériel disponible, on le privilégie (le poids du corps reste pour les abdos ou à défaut).
    const avecMateriel = options.filter((e) => e.materiel.length > 0);
    if (g !== "abdominaux" && avecMateriel.length) options = avecMateriel;
    // Les exercices polyarticulaires et avec matériel d'abord (plus efficaces), rotation selon la séance.
    options.sort((a, b) => Number(b.base) - Number(a.base) || b.materiel.length - a.materiel.length);
    if (!options.length) continue;
    const e = options[(decalage + res.filter((x) => exerciceParId.get(x.exerciceId)?.groupe === g).length) % options.length];
    pris.add(e.id);
    res.push({ exerciceId: e.id, ...dosage(p, e) });
  }
  // Exercices de base en premier.
  return res.sort((a, b) => Number(exerciceParId.get(b.exerciceId)!.base) - Number(exerciceParId.get(a.exerciceId)!.base));
}

function ajusterDuree(exos: ExercicePrevu[], dureeMax: number): ExercicePrevu[] {
  const l = exos.map((x) => ({ ...x }));
  // 1) retirer les exercices d'isolement en trop, en partant de la fin ;
  while (dureeEstimee(l) > dureeMax && l.length > 3) l.pop();
  // 2) puis une série en moins par exercice.
  for (let i = l.length - 1; dureeEstimee(l) > dureeMax && i >= 0; i--) if (l[i].series > 2) l[i].series--;
  return l;
}

export function genererProgramme(p: ParamsProgramme, actifs: Set<string>, nouvelId: () => string): SeanceProgramme[] {
  const jours = [...p.jours].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7)); // lundi d'abord
  const split = choisirSplit(jours.length);
  return jours.map((jour, i) => {
    const modele = split[i % split.length];
    const tour = Math.floor(i / split.length);
    const suffixe = split.length === 1 ? ` ${String.fromCharCode(65 + (i % 26))}` : tour > 0 ? " (bis)" : "";
    const exos = ajusterDuree(remplir(modele.groupes, actifs, p, i), p.dureeMax);
    return { id: nouvelId(), nom: modele.nom + suffixe, jour, exercices: exos };
  });
}

/**
 * Après un changement de matériel : remplace chaque exercice devenu impossible
 * par une alternative compatible (mêmes muscles), sinon le retire. Renvoie les changements.
 */
export function adapterAuMateriel(seances: SeanceProgramme[], actifs: Set<string>): { seances: SeanceProgramme[]; changements: string[] } {
  const changements: string[] = [];
  const res = seances.map((s) => {
    const presents = new Set(s.exercices.map((x) => x.exerciceId));
    const exercices: ExercicePrevu[] = [];
    for (const x of s.exercices) {
      const e = exerciceParId.get(x.exerciceId);
      if (!e) continue;
      if (estFaisable(e, actifs)) {
        exercices.push(x);
        continue;
      }
      const alt = alternative(e, actifs, presents);
      if (alt) {
        presents.add(alt.id);
        exercices.push({ ...x, exerciceId: alt.id });
        changements.push(`${s.nom} : « ${e.nom} » remplacé par « ${alt.nom} »`);
      } else {
        changements.push(`${s.nom} : « ${e.nom} » retiré (aucune alternative possible)`);
      }
    }
    return { ...s, exercices };
  });
  return { seances: res, changements };
}

export function exercicesImpossibles(seances: SeanceProgramme[], actifs: Set<string>): string[] {
  return seances.flatMap((s) => s.exercices.filter((x) => !estFaisable(exerciceParId.get(x.exerciceId)!, actifs)).map((x) => x.exerciceId));
}

/** Borne haute de la cible de répétitions (« 8-12 » → 12). null si en secondes. */
export function repsCible(cible: string): number | null {
  if (cible.includes("s")) return null;
  const n = cible.split("-").map(Number).filter(Number.isFinite);
  return n.length ? Math.max(...n) : null;
}

export type ConseilProgression = { type: "augmenter"; texte: string } | { type: "maintenir"; texte: string } | { type: "alleger"; texte: string };

/**
 * Progression prudente : propose (n'applique jamais) une hausse seulement si
 * toutes les séries sont réussies au haut de la fourchette, RPE ≤ 8, sans fatigue ni douleur.
 */
export function conseilProgression(cible: string, series: Serie[], fatigue: boolean, douleur: boolean, historiqueRpeEleve = 0): ConseilProgression {
  if (douleur) return { type: "alleger", texte: "Douleur signalée : remplace cet exercice par une variante douce et demande conseil à un professionnel de santé si elle persiste." };
  const faites = series.filter((s) => s.fait);
  if (!faites.length) return { type: "maintenir", texte: "Pas de série validée : garde la même charge." };
  const rpeMax = Math.max(...faites.map((s) => s.rpe ?? 0));
  if (fatigue || rpeMax >= 9) {
    return historiqueRpeEleve >= 1
      ? { type: "alleger", texte: "Deuxième séance très difficile : allège un peu la charge la prochaine fois." }
      : { type: "maintenir", texte: "Séance difficile : garde la même charge la prochaine fois." };
  }
  const haut = repsCible(cible);
  const toutes = faites.length === series.length && (haut === null || faites.every((s) => (s.reps ?? 0) >= haut));
  if (!toutes) return { type: "maintenir", texte: "Continue à cette charge jusqu'à réussir toutes les séries en haut de la fourchette." };
  const charge = Math.max(...faites.map((s) => s.charge ?? 0));
  if (charge > 0) return { type: "augmenter", texte: `Toutes les séries réussies : tu peux essayer ${Math.round((charge * 1.05) * 2) / 2} kg la prochaine fois (≈ +5 %).` };
  return { type: "augmenter", texte: "Toutes les séries réussies : ajoute 1 répétition par série la prochaine fois." };
}
