import { ajouterJours, cleJour } from "./dates";
import { LIBELLE_CATEGORIE, euros, suggererCategorie } from "./finances";
import type { Categorie, Epargne, EspaceFinance, Habit, Transaction, Workout } from "./schemas";

/**
 * Assistant local : comprend des phrases simples en français, SANS IA externe
 * et sans internet. Il propose une action, l'utilisateur confirme, puis l'action
 * passe par les mêmes fonctions que l'interface. Il ne dit « c'est fait » qu'après réussite.
 */

export type Sujet = "disponible" | "niveau" | "budget" | "epargne" | "jours" | "seances";

export type Intention =
  | { type: "operation"; sens: "depense" | "revenu"; montant: number; libelle: string; categorie: Categorie; espace: EspaceFinance; date: string; sur: boolean }
  | { type: "versement"; montant: number; epargneId: string; epargneNom: string; date: string }
  | { type: "course"; distanceKm: number; dureeMin: number; date: string }
  | { type: "activite"; activite: NonNullable<Workout["activite"]>; dureeMin: number; distanceKm: number | null; date: string }
  | { type: "habitude"; habitId: string; nom: string; date: string }
  | { type: "note"; texte: string }
  | { type: "achat"; nom: string; prix: number }
  | { type: "priorite"; texte: string }
  | { type: "prospect"; nom: string; prestation: string }
  | { type: "question"; sujet: Sujet; categorie?: Categorie }
  | { type: "incomplet"; message: string }
  | { type: "inconnu" };

export interface Contexte {
  now: Date;
  habits: Habit[];
  epargnes: Epargne[];
  historique: Transaction[];
}

export const EXEMPLES = [
  "J'ai dépensé 45 € d'essence",
  "J'ai reçu 1 800 € de salaire",
  "J'ai mis 200 € de côté pour New York",
  "J'ai couru 5 km en 32 minutes",
  "J'ai fait 1 h de paddle",
  "Coche lire 20 minutes",
  "Note : bonne journée, client rappelé",
  "Ajoute une veste à 120 € à mes achats",
  "Priorité : appeler le comptable",
  "Nouveau client pour une terrasse",
  "Combien il me reste ce mois-ci ?",
  "Quel est mon niveau ?",
];

const norm = (s: string) =>
  s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[’']/g, " ").replace(/\s+/g, " ").trim();

/** Montant en centimes trouvé dans la phrase (« 45 € », « 12,50 euros », « 1 800 € »). */
export function trouverMontant(t: string, seulementAvecDevise = false): number | null {
  const re = /(\d{1,3}(?:[   ]\d{3})+|\d+)(?:[.,](\d{1,2}))?\s*(€|euros?|eur\b|balles)?/gi;
  let premier: number | null = null;
  for (const m of t.matchAll(re)) {
    const entier = Number(m[1].replace(/[   ]/g, ""));
    const dec = m[2] ? Number(m[2].padEnd(2, "0")) : 0;
    const v = entier * 100 + dec;
    if (m[3]) return v;
    // un nombre suivi de km / min / h n'est pas un montant
    const apres = t.slice((m.index ?? 0) + m[0].length).trimStart().toLowerCase();
    if (/^(km|kilo|min|minute|h\b|heure|fois|jours?|kg|s[ée]ries?|reps?)/.test(apres)) continue;
    premier ??= v;
  }
  return seulementAvecDevise ? null : premier;
}

export function trouverDistance(t: string): number | null {
  const m = t.match(/(\d+(?:[.,]\d+)?)\s*(?:km|kilom)/i);
  return m ? Number(m[1].replace(",", ".")) : null;
}

export function trouverDuree(t: string): number | null {
  const h = t.match(/(\d+(?:[.,]\d+)?)\s*(?:h|heures?)(?![a-z])\s*(\d{1,2})?/i);
  if (h) return Math.round(Number(h[1].replace(",", ".")) * 60 + (h[2] ? Number(h[2]) : 0));
  const m = t.match(/(\d+)\s*(?:min|minutes?|mn)\b/i);
  if (m) return Number(m[1]);
  if (/demi[- ]heure/i.test(t)) return 30;
  return null;
}

function trouverDate(t: string, now: Date): string {
  const n = norm(t);
  if (/\bavant hier\b|\bavant-hier\b/.test(n)) return cleJour(ajouterJours(now, -2));
  if (/\bhier\b/.test(n)) return cleJour(ajouterJours(now, -1));
  return cleJour(now);
}

const ACTIVITES: [RegExp, NonNullable<Workout["activite"]>][] = [
  [/paddle/, "paddle"],
  [/natation|nage|nager|piscine/, "natation"],
  [/velo|vtt|cyclisme/, "velo"],
  [/randonnee|rando\b/, "randonnee"],
  [/marche\b|marcher|balade/, "marche"],
  [/foot|basket|hand|rugby|volley|tennis|padel|badminton/, "sport_collectif"],
];

/** Mots porteurs de sens d'un nom (≥ 4 lettres), pour reconnaître une habitude ou une épargne. */
const motsCles = (s: string) => norm(s).split(/[^a-z0-9]+/).filter((w) => w.length >= 4 && !["pour", "avec", "dans", "mon", "minutes"].includes(w));

function meilleurNom<T>(texte: string, items: T[], nom: (x: T) => string): T | null {
  const n = norm(texte);
  let best: T | null = null;
  let score = 0;
  for (const it of items) {
    const mots = motsCles(nom(it));
    const s = mots.filter((w) => n.includes(w)).length / Math.max(1, mots.length);
    if (s > score) {
      score = s;
      best = it;
    }
  }
  return score >= 0.5 ? best : null;
}

/** Libellé court : ce qui suit « chez », sinon la catégorie. */
function libelleDepuis(t: string, categorie: Categorie): string {
  const chez = t.match(/chez\s+([\p{L}0-9' -]{2,30})/iu);
  if (chez) return chez[1].trim().replace(/\s+(hier|aujourd.hui|ce matin|ce soir)$/i, "");
  return LIBELLE_CATEGORIE[categorie];
}

export function comprendre(texte: string, c: Contexte): Intention {
  const t = texte.trim();
  const n = norm(t);
  if (!n) return { type: "inconnu" };
  const date = trouverDate(t, c.now);

  // Questions (lecture seule)
  if (/\?$/.test(t) || /^(combien|quel|quelle|ou en|est ce|c est quoi|reste)/.test(n)) {
    if (/niveau|\bxp\b/.test(n)) return { type: "question", sujet: "niveau" };
    if (/budget/.test(n)) {
      const s = suggererCategorie(t, null, []);
      return { type: "question", sujet: "budget", categorie: s.categorie === "autres" ? undefined : s.categorie };
    }
    if (/epargn|cote|objectif/.test(n)) return { type: "question", sujet: "epargne" };
    if (/jour.*(reste|restant)|reste.*jour/.test(n)) return { type: "question", sujet: "jours" };
    if (/seance|sport|entrainement/.test(n)) return { type: "question", sujet: "seances" };
    if (/reste|disponible|argent|depense/.test(n)) return { type: "question", sujet: "disponible" };
  }

  // Note de journal
  const note = t.match(/^(?:ajoute\s+(?:une\s+)?)?(?:note|journal)\s*[:,-]?\s*(.+)$/i);
  if (note && note[1].trim()) return { type: "note", texte: note[1].trim() };

  // Priorité du jour
  const prio = t.match(/^(?:ajoute\s+(?:une\s+)?)?priorit[ée](?:\s+du jour)?\s*[:,-]?\s*(.+)$/i);
  if (prio && prio[1].trim()) return { type: "priorite", texte: prio[1].trim().slice(0, 140) };

  // Nouveau prospect (business)
  if (/(nouveau client|nouveau prospect|nouvelle demande|trouve un client|demande de devis)/.test(n)) {
    const pour = t.match(/pour\s+(?:une?\s+|des\s+|le\s+|la\s+|l['’])?(.+?)(?:\s+(?:a|à|sur)\s+([\p{L}' -]+))?$/iu);
    const prestation = pour ? pour[1].trim() : "";
    const nom = t.match(/(?:client|prospect|demande)\s+(?:de\s+)?((?:M\.|Mme|Mr|Monsieur|Madame)\s+[\p{L}-]+)/iu)?.[1] ?? "Nouveau client";
    return { type: "prospect", nom, prestation: prestation.charAt(0).toUpperCase() + prestation.slice(1) };
  }

  // Liste d'achats
  if (/(liste d achat|mes achats|je veux (m )?acheter|j aimerais (m )?acheter|a acheter)/.test(n)) {
    const prix = trouverMontant(t);
    const nom = t
      .replace(/^(ajoute|mets|note)\s+/i, "")
      .replace(/(je veux|j'aimerais|j’aimerais)\s+(m['’])?acheter\s+/i, "")
      .replace(/\s*(à|a|dans|sur)\s+(ma\s+)?(liste d['’]achats?|mes achats).*$/i, "")
      .replace(/\s*(à|a|pour|vers|environ)?\s*\d[\d\s.,]*\s*(€|euros?)?/gi, "")
      .replace(/^(un|une|des|le|la|les)\s+/i, "")
      .trim();
    if (!nom) return { type: "incomplet", message: "Quel article veux-tu ajouter ?" };
    if (!prix) return { type: "incomplet", message: `À combien estimes-tu « ${nom} » ? (ex. « Ajoute ${nom} à 50 € à mes achats »)` };
    return { type: "achat", nom: nom.charAt(0).toUpperCase() + nom.slice(1), prix };
  }

  // Épargne
  if (/(mis .{0,25}(de|a) cote|epargne|economise|verse|versement)/.test(n) && !/depense/.test(n)) {
    const montant = trouverMontant(t);
    const actives = c.epargnes.filter((e) => e.statut === "actif");
    const e = meilleurNom(t, actives, (x) => x.nom) ?? (actives.length === 1 ? actives[0] : null);
    if (!montant) return { type: "incomplet", message: "Quel montant as-tu mis de côté ?" };
    if (!e) {
      return {
        type: "incomplet",
        message: actives.length ? `Pour quel objectif ? (${actives.map((x) => x.nom).join(", ")})` : "Crée d'abord un objectif d'épargne dans Finances.",
      };
    }
    return { type: "versement", montant, epargneId: e.id, epargneNom: e.nom, date };
  }

  // Revenu
  if (/(j ai recu|j ai touche|j ai encaisse|j ai gagne|salaire|paye recue|virement recu|recu \d)/.test(n)) {
    const montant = trouverMontant(t);
    if (!montant) return { type: "incomplet", message: "Quel montant as-tu reçu ?" };
    const pro = /\b(pro|entreprise|clairetnet|client|facture|prestation)\b/.test(n);
    const categorie: Categorie = pro ? "revenus_pro" : /salaire|paye/.test(n) ? "salaire" : "autres_revenus";
    return { type: "operation", sens: "revenu", montant, libelle: pro ? "Revenu pro" : LIBELLE_CATEGORIE[categorie], categorie, espace: pro ? "pro" : "perso", date, sur: true };
  }

  // Dépense
  if (/(depense|j ai paye|j ai achete|ca m a coute|j ai mis \d+.*(essence|gasoil)|plein|facture|claque)/.test(n)) {
    const montant = trouverMontant(t);
    if (!montant) return { type: "incomplet", message: "Quel montant as-tu dépensé ?" };
    const pro = /\b(pro|entreprise|clairetnet|pour le boulot)\b/.test(n);
    const s = suggererCategorie(t.replace(/plein/i, "essence"), montant, c.historique);
    let categorie = s.categorie;
    if (pro && categorie === "autres") categorie = "produits_pro";
    return { type: "operation", sens: "depense", montant, libelle: libelleDepuis(t, categorie), categorie, espace: pro ? "pro" : "perso", date, sur: s.confiance !== "faible" };
  }

  // Course
  if (/(couru|course a pied|footing|jogging|\brun\b|je suis alle courir)/.test(n)) {
    const d = trouverDistance(t);
    const m = trouverDuree(t);
    if (!d) return { type: "incomplet", message: "Combien de kilomètres as-tu couru ?" };
    if (!m) return { type: "incomplet", message: `En combien de temps as-tu couru ${d} km ?` };
    return { type: "course", distanceKm: d, dureeMin: m, date };
  }

  // Activité
  for (const [re, activite] of ACTIVITES) {
    if (re.test(n) && /(fait|j ai|ce matin|ce soir|seance|\d)/.test(n)) {
      const m = trouverDuree(t);
      if (!m) return { type: "incomplet", message: "Combien de temps a duré l'activité ?" };
      return { type: "activite", activite, dureeMin: m, distanceKm: trouverDistance(t), date };
    }
  }

  // Habitude
  if (/(coche|valide|j ai fait|fait|termine)/.test(n)) {
    const h = meilleurNom(t, c.habits.filter((x) => x.actif), (x) => x.nom);
    if (h) return { type: "habitude", habitId: h.id, nom: h.nom, date };
  }

  return { type: "inconnu" };
}

/** Phrase de confirmation, AVANT d'agir. */
export function decrire(i: Intention, now: Date): string {
  const jourTexte = (date: string) => (date === cleJour(now) ? " aujourd'hui" : ` le ${date.split("-").reverse().join("/")}`);
  switch (i.type) {
    case "operation":
      return `Enregistrer ${i.sens === "depense" ? "une dépense" : "un revenu"} de ${euros(i.montant)} (${LIBELLE_CATEGORIE[i.categorie]}, ${i.espace === "pro" ? "pro" : "perso"})${jourTexte(i.date)}.`;
    case "versement":
      return `Enregistrer un versement réel de ${euros(i.montant)} pour « ${i.epargneNom} »${jourTexte(i.date)}.`;
    case "course":
      return `Enregistrer une course de ${String(i.distanceKm).replace(".", ",")} km en ${i.dureeMin} min${jourTexte(i.date)}.`;
    case "activite":
      return `Enregistrer ${i.dureeMin} min de ${LIBELLE_ACT[i.activite]}${jourTexte(i.date)}.`;
    case "habitude":
      return `Cocher l'habitude « ${i.nom} »${jourTexte(i.date)}.`;
    case "note":
      return `Ajouter au journal : « ${i.texte} ».`;
    case "achat":
      return `Ajouter « ${i.nom} » (${euros(i.prix)}) à Mes Achats.`;
    case "priorite":
      return `Ajouter la priorité du jour : « ${i.texte} ».`;
    case "prospect":
      return `Créer le prospect « ${i.nom} »${i.prestation ? ` pour ${i.prestation.toLowerCase()}` : ""} dans Business.`;
    default:
      return "";
  }
}

const LIBELLE_ACT: Record<NonNullable<Workout["activite"]>, string> = {
  paddle: "paddle", natation: "natation", velo: "vélo", marche: "marche", randonnee: "randonnée", sport_collectif: "sport collectif", autre: "activité",
};
