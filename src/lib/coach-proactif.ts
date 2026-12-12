import { LIBELLE_ACTIVITE } from "./actions-sport";
import { alertesBusiness } from "./business";
import { ajouterJours, cleJour, depuisCle, joursEntre } from "./dates";
import { LIBELLE_CATEGORIE, cleMoisDe, euros, libelleMois, versesDuMois } from "./finances";
import { tauxReussite } from "./habits";
import { lundi } from "./missions";
import type {
  Achat, Alerte, Budget, Contenu, Day, Devis, Epargne, Goal, Habit, HabitLog, Prospect, ReponseCoach, Transaction, Versement,
  VieItem, Workout, XpEvent,
} from "./schemas";
import { relationsAContacter } from "./vie";

/**
 * Coach proactif : propositions basées sur les VRAIES données, jamais appliquées seules.
 * Chaque proposition a un identifiant stable pour mémoriser la réponse de Lucas :
 * « Oui, bonne idée », « Pas cette semaine », « Rappelle-moi plus tard », « Je ne souhaite plus… ».
 */

export interface Proposition {
  id: string;
  texte: string;
  /** Pourquoi le coach le propose (données réelles). */
  raison: string;
  lien: string;
  /** Plus petit = plus important. */
  priorite: number;
  /** Libellé du « jamais » adapté (ex. « Je ne souhaite plus faire de paddle »). */
  jamais: string;
}

export interface DonneesCoach {
  now: Date;
  workouts: Workout[];
  goals: Goal[];
  alertes: Alerte[];
  budgets: Budget[];
  epargnes: Epargne[];
  versements: Versement[];
  achats: Achat[];
  vie: VieItem[];
  prospects: Prospect[];
  devis: Devis[];
  contenus: Contenu[];
}

export function propositions(d: DonneesCoach): Proposition[] {
  const { now } = d;
  const out: Proposition[] = [];
  const fini = d.workouts.filter((w) => w.statut === "terminee");

  // Activités pratiquées puis délaissées (≥ 14 jours).
  const dernieres = new Map<string, string>();
  for (const w of fini) if (w.type === "activite" && w.activite && (dernieres.get(w.activite) ?? "") < w.date) dernieres.set(w.activite, w.date);
  for (const [act, date] of dernieres) {
    const j = joursEntre(depuisCle(date), now);
    if (j >= 14) {
      const nom = LIBELLE_ACTIVITE[act as keyof typeof LIBELLE_ACTIVITE].toLowerCase();
      out.push({ id: `activite:${act}`, texte: `Une séance de ${nom} cette semaine ?`, raison: `Dernière fois il y a ${j} jours.`, lien: "/sport/", priorite: 5, jamais: `Je ne souhaite plus faire de ${nom}` });
    }
  }

  // Course : objectif trail actif et pas de course depuis 7 jours.
  const trail = d.goals.find((g) => g.domainId === "sport" && /15\s*km/i.test(g.titre) && g.statut === "actif");
  if (trail) {
    const derniere = fini.filter((w) => w.type === "course").map((w) => w.date).sort().at(-1);
    const j = derniere ? joursEntre(depuisCle(derniere), now) : null;
    if (j === null || j >= 7) {
      out.push({
        id: "course",
        texte: "Une sortie course cette semaine pour avancer vers tes 15 km ?",
        raison: j === null ? "Aucune course enregistrée pour l'instant." : `Dernière course il y a ${j} jours.`,
        lien: "/sport/",
        priorite: 4,
        jamais: "Je ne souhaite plus de rappels course",
      });
    }
  }

  // Budgets : alertes non vues.
  for (const a of d.alertes.filter((x) => !x.vue && x.mois === cleMoisDe(now))) {
    const b = d.budgets.find((x) => x.id === a.budgetId);
    if (!b) continue;
    out.push({
      id: `budget:${a.id}`,
      texte: `Budget ${LIBELLE_CATEGORIE[b.categorie]} ${b.espace === "pro" ? "(pro) " : ""}: ${a.seuil === 100 ? "atteint" : `${a.seuil} % utilisés`}.`,
      raison: "Seuil franchi ce mois-ci.",
      lien: "/finances/",
      priorite: a.seuil === 100 ? 1 : 2,
      jamais: "Ne plus me le signaler",
    });
  }

  // Épargne du mois en retard (à partir du 20).
  if (now.getDate() >= 20) {
    for (const e of d.epargnes.filter((x) => x.statut === "actif" && x.epargneMensuellePrevue > 0)) {
      const verse = versesDuMois(d.versements, cleMoisDe(now), e.id);
      if (verse < e.epargneMensuellePrevue) {
        out.push({
          id: `epargne:${e.id}:${cleMoisDe(now)}`,
          texte: `Il manque ${euros(e.epargneMensuellePrevue - verse, true)} pour ton épargne « ${e.nom} » ce mois-ci.`,
          raison: `Prévu ${euros(e.epargneMensuellePrevue, true)}, versé ${euros(verse, true)}.`,
          lien: "/finances/",
          priorite: 3,
          jamais: "Ne plus me rappeler cette épargne",
        });
      }
    }
  }

  // Achats planifiés ce mois-ci.
  for (const a of d.achats.filter((x) => x.statut === "planifie" && x.moisPrevu === cleMoisDe(now))) {
    out.push({ id: `achat:${a.id}`, texte: `Tu avais prévu d'acheter « ${a.nom} » en ${libelleMois(a.moisPrevu!).toLowerCase()}.`, raison: `Prix estimé ${euros(a.prix, true)}.`, lien: "/achats/", priorite: 6, jamais: "Ne plus me le rappeler" });
  }

  // Relations.
  for (const { item, jours } of relationsAContacter(d.vie, now).slice(0, 2)) {
    out.push({ id: `relation:${item.id}`, texte: `Prendre des nouvelles de ${item.titre} ?`, raison: jours === null ? "Pas encore de contact noté." : `Dernier contact il y a ${jours} jours.`, lien: "/vie/", priorite: 5, jamais: "Ne plus me le rappeler" });
  }

  // Business : les 2 actions les plus utiles.
  for (const a of alertesBusiness({ prospects: d.prospects, devis: d.devis, contenus: d.contenus, now }).slice(0, 2)) {
    out.push({ id: `business:${a.id}`, texte: a.texte, raison: "D'après ton suivi ClairetNet'Eco43.", lien: "/business/", priorite: 3, jamais: "Ne plus me le signaler" });
  }

  return out.sort((a, b) => a.priorite - b.priorite);
}

/** Retire ce que Lucas a écarté (et ce qu'il a déjà accepté aujourd'hui). */
export function filtrer(ps: Proposition[], reponses: ReponseCoach[], now: Date, max = 4): Proposition[] {
  const k = cleJour(now);
  return ps
    .filter((p) => {
      const r = reponses.find((x) => x.id === p.id);
      if (!r) return true;
      if (r.reponse === "jamais") return false;
      return r.jusquau !== null && r.jusquau < k;
    })
    .slice(0, max);
}

/** Jusqu'à quand masquer une proposition selon la réponse. */
export function masquerJusquau(reponse: ReponseCoach["reponse"], now: Date): string | null {
  switch (reponse) {
    case "oui":
      return cleJour(now); // acceptée : on n'en reparle pas aujourd'hui
    case "plus_tard":
      return cleJour(ajouterJours(now, 2));
    case "pas_cette_semaine":
      return cleJour(ajouterJours(lundi(now), 6)); // jusqu'à dimanche
    case "jamais":
      return null;
  }
}

// ── Bilans ──────────────────────────────────────────────────────────────────

export interface Bilan {
  debut: string;
  fin: string;
  seances: number;
  kmCourus: number;
  activites: number;
  tauxHabitudes: number | null;
  xp: number;
  prioritesFaites: number;
  prioritesTotal: number;
  humeurMoyenne: number | null;
  depensesPerso: number;
  revenusPerso: number;
  epargneVersee: number;
  caEncaisse: number;
  objectifsAtteints: number;
}

export interface DonneesBilan {
  workouts: Workout[];
  habits: Habit[];
  logs: HabitLog[];
  xp: XpEvent[];
  days: Day[];
  transactions: Transaction[];
  versements: Versement[];
  goals: Goal[];
  devis: Devis[];
}

/** Bilan chiffré entre deux dates incluses (AAAA-MM-JJ). Uniquement des données enregistrées. */
export function bilan(d: DonneesBilan, debut: string, fin: string): Bilan {
  const dans = (x: string) => x >= debut && x <= fin;
  const ws = d.workouts.filter((w) => w.statut === "terminee" && dans(w.date));
  const taux = d.habits
    .filter((h) => h.actif)
    .map((h) => tauxReussite(h, d.logs, depuisCle(debut), depuisCle(fin)))
    .filter((x): x is number => x !== null);
  const jours = d.days.filter((j) => dans(j.date));
  const humeurs = jours.map((j) => j.soir?.humeur).filter((x): x is number => typeof x === "number");
  const perso = d.transactions.filter((t) => t.espace === "perso" && dans(t.date));
  const pro = d.transactions.filter((t) => t.espace === "pro" && t.sens === "revenu" && dans(t.date));
  return {
    debut,
    fin,
    seances: ws.filter((w) => w.type === "muscu").length,
    kmCourus: Math.round(ws.filter((w) => w.type === "course").reduce((s, w) => s + (w.distanceKm ?? 0), 0) * 10) / 10,
    activites: ws.filter((w) => w.type === "activite").length,
    tauxHabitudes: taux.length ? taux.reduce((s, x) => s + x, 0) / taux.length : null,
    xp: d.xp.filter((e) => e.statut === "acquis" && dans(e.jour)).reduce((s, e) => s + e.montant, 0),
    prioritesFaites: jours.reduce((s, j) => s + j.priorites.filter((p) => p.fait).length, 0),
    prioritesTotal: jours.reduce((s, j) => s + j.priorites.length, 0),
    humeurMoyenne: humeurs.length ? Math.round((humeurs.reduce((s, x) => s + x, 0) / humeurs.length) * 10) / 10 : null,
    depensesPerso: perso.filter((t) => t.sens === "depense").reduce((s, t) => s + t.montant, 0),
    revenusPerso: perso.filter((t) => t.sens === "revenu").reduce((s, t) => s + t.montant, 0),
    epargneVersee: d.versements.filter((v) => dans(v.date)).reduce((s, v) => s + v.montant, 0),
    caEncaisse: pro.reduce((s, t) => s + t.montant, 0),
    objectifsAtteints: d.goals.filter((g) => g.statut === "atteint" && dans(g.updatedAt.slice(0, 10))).length,
  };
}

/** Périodes prêtes à l'emploi. */
export function periode(type: "semaine" | "mois" | "annee", now: Date, decalage = 0): { debut: string; fin: string; titre: string } {
  if (type === "semaine") {
    const l = ajouterJours(lundi(now), 7 * decalage);
    return { debut: cleJour(l), fin: cleJour(ajouterJours(l, 6)), titre: `Semaine du ${l.toLocaleDateString("fr-FR", { day: "numeric", month: "long" })}` };
  }
  if (type === "mois") {
    const m = new Date(now.getFullYear(), now.getMonth() + decalage, 1);
    const fin = new Date(m.getFullYear(), m.getMonth() + 1, 0);
    return { debut: cleJour(m), fin: cleJour(fin), titre: libelleMois(cleMoisDe(m)) };
  }
  const a = now.getFullYear() + decalage;
  return { debut: `${a}-01-01`, fin: `${a}-12-31`, titre: `Année ${a}` };
}

/** Points forts / à améliorer, en phrases simples, à partir du bilan (et du précédent pour comparer). */
export function lecture(b: Bilan, avant: Bilan | null): { forts: string[]; ameliorer: string[] } {
  const forts: string[] = [];
  const ameliorer: string[] = [];
  const total = b.seances + b.activites + (b.kmCourus > 0 ? 1 : 0);
  if (avant && b.seances + b.activites > avant.seances + avant.activites) forts.push("Plus de sport que la période précédente.");
  if (total === 0) ameliorer.push("Aucune séance ni activité enregistrée.");
  if (b.tauxHabitudes !== null && b.tauxHabitudes >= 0.8) forts.push(`Habitudes tenues à ${Math.round(b.tauxHabitudes * 100)} %.`);
  if (b.tauxHabitudes !== null && b.tauxHabitudes < 0.5) ameliorer.push(`Habitudes tenues à ${Math.round(b.tauxHabitudes * 100)} % seulement : garde-en moins mais tiens-les.`);
  if (b.prioritesTotal > 0 && b.prioritesFaites / b.prioritesTotal >= 0.7) forts.push(`${b.prioritesFaites} priorités sur ${b.prioritesTotal} accomplies.`);
  if (b.epargneVersee > 0) forts.push(`${euros(b.epargneVersee, true)} mis de côté.`);
  if (b.caEncaisse > 0) forts.push(`${euros(b.caEncaisse, true)} encaissés pour ClairetNet'Eco43.`);
  if (avant && b.depensesPerso > avant.depensesPerso * 1.2 && avant.depensesPerso > 0) ameliorer.push("Dépenses perso en hausse de plus de 20 %.");
  if (b.xp === 0) ameliorer.push("Aucune XP gagnée : une petite action suffit pour relancer.");
  return { forts, ameliorer };
}
