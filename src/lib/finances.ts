import { cleJour, depuisCle } from "./dates";
import type {
  Achat, Budget, Categorie, ChargeFixe, Epargne, EspaceFinance, Transaction, Versement,
} from "./schemas";

/**
 * Calculs financiers (fonctions pures, testées).
 * Règles : montants en CENTIMES entiers ; perso et pro jamais additionnés ;
 * une épargne prévue n'est jamais comptée comme un versement réel.
 */

// ── Montants ────────────────────────────────────────────────────────────────

/** « 12 », « 12,5 », « 1 234,56 € », « 12.50 » → centimes. null si invalide. */
export function parseMontant(texte: string): number | null {
  const t = texte.replace(/[\s  €]/g, "").replace(",", ".");
  if (!/^\d+(\.\d{0,2})?$/.test(t)) return null;
  return Math.round(Number.parseFloat(t) * 100);
}

const formatEur = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" });
const formatEurRond = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });

/** 123456 → « 1 234,56 € ». */
export function euros(centimes: number, rond = false): string {
  return (rond ? formatEurRond : formatEur).format(centimes / 100);
}

/** Centimes → texte pour un champ de saisie (« 12,5 » → « 12,50 »). */
export function versSaisie(centimes: number | null): string {
  if (centimes === null) return "";
  return (centimes / 100).toFixed(2).replace(".", ",").replace(/,00$/, "");
}

// ── Mois ────────────────────────────────────────────────────────────────────

/** « AAAA-MM » du mois local. */
export const cleMoisDe = (d: Date) => cleJour(d).slice(0, 7);

export function ajouterMois(cleMois: string, n: number): string {
  const [a, m] = cleMois.split("-").map(Number);
  const d = new Date(a, m - 1 + n, 1);
  return cleMoisDe(d);
}

/** Ajoute n mois à une date en restant dans le mois visé (31 janv. + 1 mois → 28/29 févr.). */
export function ajouterMoisDate(d: Date, n: number): Date {
  const cible = new Date(d.getFullYear(), d.getMonth() + n, 1);
  const dernier = new Date(cible.getFullYear(), cible.getMonth() + 1, 0).getDate();
  return new Date(cible.getFullYear(), cible.getMonth(), Math.min(d.getDate(), dernier));
}

export const joursDansMois = (cleMois: string) => {
  const [a, m] = cleMois.split("-").map(Number);
  return new Date(a, m, 0).getDate();
};

const formatMois = new Intl.DateTimeFormat("fr-FR", { month: "long", year: "numeric" });
export function libelleMois(cleMois: string): string {
  const [a, m] = cleMois.split("-").map(Number);
  const t = formatMois.format(new Date(a, m - 1, 1));
  return t.charAt(0).toUpperCase() + t.slice(1);
}

/** Nombre de mois entiers entre deux mois (b - a). */
export function moisEntre(a: string, b: string): number {
  const [ya, ma] = a.split("-").map(Number);
  const [yb, mb] = b.split("-").map(Number);
  return (yb - ya) * 12 + (mb - ma);
}

// ── Catégories ──────────────────────────────────────────────────────────────

export const LIBELLE_CATEGORIE: Record<Categorie, string> = {
  essence: "Essence", alimentation: "Alimentation", restaurants: "Restaurants", shopping: "Shopping",
  vetements: "Vêtements", logement: "Logement", assurance: "Assurance", transport: "Transport", sante: "Santé",
  loisirs: "Loisirs", voyages: "Voyages", abonnements: "Abonnements", materiel_pro: "Matériel pro",
  produits_pro: "Produits pro", autres: "Autres", salaire: "Salaire", revenus_pro: "Revenus pro",
  autres_revenus: "Autres revenus", exceptionnel: "Exceptionnel",
};

const MOTS_CLES: [RegExp, Categorie][] = [
  [/essence|carburant|gazole|diesel|sp95|sp98|station/i, "essence"],
  [/restau|mcdo|burger|kebab|pizza|sushi|uber ?eats|deliveroo|caf[eé]/i, "restaurants"],
  [/courses|supermarch|leclerc|carrefour|lidl|aldi|auchan|super u|march[eé]/i, "alimentation"],
  [/loyer|[eé]lectricit|edf|engie|eau\b/i, "logement"],
  [/assurance|mutuelle|maaf|macif|axa|matmut/i, "assurance"],
  [/netflix|spotify|abonnement|disney|amazon prime|deezer|salle de sport|basic.?fit/i, "abonnements"],
  [/train|sncf|bus|p[eé]age|parking|m[eé]tro|uber\b/i, "transport"],
  [/pharmacie|m[eé]decin|docteur|dentiste|kin[eé]/i, "sante"],
  [/v[eê]tement|zara|h&m|nike|adidas|chaussure|jean|veste/i, "vetements"],
  [/cin[eé]|concert|bowling|loisir|jeu/i, "loisirs"],
  [/h[oô]tel|airbnb|vol\b|avion|booking|voyage/i, "voyages"],
  [/salaire|paie/i, "salaire"],
];

export type Confiance = "elevee" | "moyenne" | "faible";

const normaliser = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/\s+/g, " ").trim();

/**
 * Propose une catégorie. On regarde d'abord les corrections passées pour un libellé
 * ET un montant proches (jamais le seul nom du commerçant), puis des mots-clés.
 */
export function suggererCategorie(
  libelle: string,
  montant: number | null,
  historique: Pick<Transaction, "libelle" | "montant" | "categorie" | "sens">[],
): { categorie: Categorie; confiance: Confiance } {
  const lib = normaliser(libelle);
  const memes = historique.filter((t) => t.sens === "depense" && normaliser(t.libelle) === lib);
  if (memes.length && montant !== null) {
    const proches = memes.filter((t) => Math.abs(t.montant - montant) <= Math.max(500, montant * 0.25));
    const cats = new Set(proches.map((t) => t.categorie));
    if (proches.length >= 2 && cats.size === 1) return { categorie: proches[0].categorie, confiance: "elevee" };
    if (proches.length) return { categorie: plusFrequente(proches.map((t) => t.categorie)), confiance: "moyenne" };
  }
  for (const [re, cat] of MOTS_CLES) if (re.test(lib)) return { categorie: cat, confiance: memes.length ? "faible" : "moyenne" };
  if (memes.length) return { categorie: plusFrequente(memes.map((t) => t.categorie)), confiance: "faible" };
  return { categorie: "autres", confiance: "faible" };
}

function plusFrequente<T>(xs: T[]): T {
  const n = new Map<T, number>();
  for (const x of xs) n.set(x, (n.get(x) ?? 0) + 1);
  return [...n.entries()].sort((a, b) => b[1] - a[1])[0][0];
}

/** Doublon probable : même espace, même sens, même montant, à un jour près. */
export function doublonProbable(
  t: Pick<Transaction, "espace" | "sens" | "montant" | "date">,
  existantes: Transaction[],
): Transaction | null {
  const j = depuisCle(t.date).getTime();
  return (
    existantes.find(
      (x) => x.espace === t.espace && x.sens === t.sens && x.montant === t.montant && Math.abs(depuisCle(x.date).getTime() - j) <= 86_400_000 * 1.5,
    ) ?? null
  );
}

// ── Mois : totaux, charges, disponible ──────────────────────────────────────

export interface TotauxMois {
  revenus: number;
  depenses: number;
  solde: number;
  parCategorie: Partial<Record<Categorie, number>>;
}

export function totauxMois(transactions: Transaction[], espace: EspaceFinance, mois: string): TotauxMois {
  const r: TotauxMois = { revenus: 0, depenses: 0, solde: 0, parCategorie: {} };
  for (const t of transactions) {
    if (t.espace !== espace || !t.date.startsWith(mois)) continue;
    if (t.sens === "revenu") r.revenus += t.montant;
    else {
      r.depenses += t.montant;
      r.parCategorie[t.categorie] = (r.parCategorie[t.categorie] ?? 0) + t.montant;
    }
  }
  r.solde = r.revenus - r.depenses;
  return r;
}

export interface ChargeDuMois {
  charge: ChargeFixe;
  payee: boolean;
  transactionId: string | null;
}

export function chargesDuMois(charges: ChargeFixe[], transactions: Transaction[], espace: EspaceFinance, mois: string): ChargeDuMois[] {
  return charges
    .filter((c) => c.actif && c.espace === espace)
    .sort((a, b) => a.jourDuMois - b.jourDuMois)
    .map((c) => {
      const t = transactions.find((x) => x.chargeId === c.id && x.date.startsWith(mois));
      return { charge: c, payee: !!t, transactionId: t?.id ?? null };
    });
}

/** Versements réels d'un mois (toutes épargnes ou une seule). */
export function versesDuMois(versements: Versement[], mois: string, epargneId?: string): number {
  return versements.filter((v) => v.date.startsWith(mois) && (!epargneId || v.epargneId === epargneId)).reduce((s, v) => s + v.montant, 0);
}

/**
 * Argent disponible = revenus − dépenses − charges fixes pas encore payées − épargne du mois
 * (le plus grand entre l'épargne prévue et l'épargne réellement versée). Perso seulement pour l'épargne.
 */
export function argentDisponible(p: {
  transactions: Transaction[];
  charges: ChargeFixe[];
  epargnes: Epargne[];
  versements: Versement[];
  espace: EspaceFinance;
  mois: string;
}): { disponible: number; chargesRestantes: number; epargneMois: number; totaux: TotauxMois } {
  const totaux = totauxMois(p.transactions, p.espace, p.mois);
  const chargesRestantes = chargesDuMois(p.charges, p.transactions, p.espace, p.mois)
    .filter((c) => !c.payee)
    .reduce((s, c) => s + c.charge.montant, 0);
  let epargneMois = 0;
  if (p.espace === "perso") {
    for (const e of p.epargnes.filter((x) => x.statut === "actif")) {
      epargneMois += Math.max(e.epargneMensuellePrevue, versesDuMois(p.versements, p.mois, e.id));
    }
  }
  return { disponible: totaux.revenus - totaux.depenses - chargesRestantes - epargneMois, chargesRestantes, epargneMois, totaux };
}

// ── Budgets ─────────────────────────────────────────────────────────────────

export const SEUILS = [70, 90, 100] as const;
export type Seuil = (typeof SEUILS)[number];

export interface EtatBudget {
  depense: number;
  restant: number;
  /** 0 à 1+ */
  part: number;
  prevision: number;
  seuil: Seuil | 0;
}

export function etatBudget(b: Budget, transactions: Transaction[], mois: string, now: Date): EtatBudget {
  const depense = transactions
    .filter((t) => t.espace === b.espace && t.sens === "depense" && t.categorie === b.categorie && t.date.startsWith(mois))
    .reduce((s, t) => s + t.montant, 0);
  const part = depense / b.plafond;
  const total = joursDansMois(mois);
  const ecoules = cleMoisDe(now) === mois ? now.getDate() : cleMoisDe(now) > mois ? total : 0;
  const prevision = ecoules > 0 ? Math.round((depense / ecoules) * total) : depense;
  const seuil = ([...SEUILS].reverse().find((s) => part * 100 >= s) ?? 0) as Seuil | 0;
  return { depense, restant: b.plafond - depense, part, prevision, seuil };
}

export const seuilsAtteints = (part: number): Seuil[] => SEUILS.filter((s) => part * 100 >= s);

// ── Épargne ─────────────────────────────────────────────────────────────────

export type StatutEpargne = "atteint" | "en_retard" | "dans_les_temps" | "effort" | "sans_date" | "sans_rythme";

export interface CalculEpargne {
  epargne: number;
  restant: number;
  pct: number;
  moisNecessaires: number | null;
  datePrevue: Date | null;
  mensuelNecessaire: number | null;
  statut: StatutEpargne;
  /** Effort supplémentaire par mois pour tenir la date (0 si dans les temps). */
  ecart: number;
  /** Date limite passée : proposition (jamais appliquée seule). */
  proposition: string | null;
}

export function calculEpargne(e: Epargne, versements: Versement[], now: Date): CalculEpargne {
  const epargne = e.montantInitial + versements.filter((v) => v.epargneId === e.id).reduce((s, v) => s + v.montant, 0);
  const restant = Math.max(0, e.budgetTotal - epargne);
  const pct = Math.min(100, Math.max(0, (epargne / e.budgetTotal) * 100));
  const prevu = e.epargneMensuellePrevue;
  const moisNecessaires = restant === 0 ? 0 : prevu > 0 ? Math.ceil(restant / prevu) : null;
  const datePrevue = moisNecessaires === null ? null : ajouterMoisDate(now, moisNecessaires);
  const base = { epargne, restant, pct, moisNecessaires, datePrevue, proposition: null as string | null };
  if (restant === 0) return { ...base, mensuelNecessaire: 0, statut: "atteint", ecart: 0 };

  if (!e.dateLimite) {
    return { ...base, mensuelNecessaire: null, statut: prevu > 0 ? "sans_date" : "sans_rythme", ecart: 0 };
  }
  const aujourdHui = cleJour(now);
  if (e.dateLimite < aujourdHui) {
    const proposition = datePrevue
      ? `Nouvelle date possible au rythme actuel : ${datePrevue.toLocaleDateString("fr-FR", { month: "long", year: "numeric" })}.`
      : "Fixe une épargne mensuelle pour estimer une nouvelle date.";
    return { ...base, mensuelNecessaire: restant, statut: "en_retard", ecart: Math.max(0, restant - prevu), proposition };
  }
  const limite = depuisCle(e.dateLimite);
  let mois = moisEntre(cleMoisDe(now), cleMoisDe(limite));
  if (limite.getDate() < now.getDate()) mois -= 1;
  mois = Math.max(1, mois);
  const mensuelNecessaire = Math.ceil(restant / mois);
  const ecart = Math.max(0, mensuelNecessaire - prevu);
  return { ...base, mensuelNecessaire, statut: ecart === 0 ? "dans_les_temps" : "effort", ecart };
}

// ── Arbitrage des achats ────────────────────────────────────────────────────

/** Marge mensuelle moyenne (perso) sur les 3 derniers mois complets, épargne prévue déduite. null si aucune donnée. */
export function margeMensuelle(p: {
  transactions: Transaction[];
  charges: ChargeFixe[];
  epargnes: Epargne[];
  versements: Versement[];
  now: Date;
}): number | null {
  const courant = cleMoisDe(p.now);
  const mois = [1, 2, 3].map((i) => ajouterMois(courant, -i)).filter((m) => p.transactions.some((t) => t.espace === "perso" && t.date.startsWith(m)));
  if (!mois.length) {
    // Pas d'historique : on se base sur le mois en cours s'il a des revenus.
    const d = argentDisponible({ ...p, espace: "perso", mois: courant });
    return d.totaux.revenus > 0 ? d.disponible : null;
  }
  const marges = mois.map((m) => argentDisponible({ ...p, espace: "perso", mois: m }).disponible);
  return Math.round(marges.reduce((s, x) => s + x, 0) / marges.length);
}

export interface Proposition {
  achatId: string;
  mois: string | null;
  explication: string;
}

/** Part de la marge gardée pour les imprévus. */
export const MARGE_IMPREVUS = 0.2;

/**
 * Propose un mois pour chaque article (par priorité puis ancienneté). Les articles
 * plus prioritaires passent d'abord ; la marge se cumule de mois en mois.
 * Rien n'est appliqué : l'utilisateur accepte, refuse ou change la date.
 */
export function proposerAchats(achats: Achat[], marge: number | null, now: Date): Proposition[] {
  const aPlacer = achats
    .filter((a) => a.statut === "envie" || a.statut === "planifie")
    .sort((a, b) => a.priorite - b.priorite || a.createdAt.localeCompare(b.createdAt));
  const courant = cleMoisDe(now);
  if (marge === null || marge <= 0) {
    const raison =
      marge === null
        ? "Je n'ai pas encore assez de données : note tes revenus et tes dépenses de ce mois pour que je calcule ta marge."
        : `Ta marge mensuelle est de ${euros(marge, true)} après charges et épargne : aucun achat ne peut être planifié sans toucher à l'essentiel.`;
    return aPlacer.map((a) => ({ achatId: a.id, mois: null, explication: raison }));
  }
  const utilisable = Math.floor(marge * (1 - MARGE_IMPREVUS));
  let cumul = 0;
  return aPlacer.map((a) => {
    cumul += a.prix;
    let k = Math.max(1, Math.ceil(cumul / utilisable));
    if (a.dateSouhaitee) k = Math.max(k, moisEntre(courant, a.dateSouhaitee));
    if (k > 24) {
      return { achatId: a.id, mois: null, explication: `Avec ${euros(utilisable, true)}/mois utilisables, il faudrait plus de 2 ans : baisse le prix, la priorité des autres articles, ou augmente ta marge.` };
    }
    const mois = ajouterMois(courant, k);
    const avant = cumul - a.prix;
    const explication =
      `Ta marge moyenne est d'environ ${euros(marge, true)}/mois après charges et épargne. J'en garde ${Math.round(MARGE_IMPREVUS * 100)} % pour les imprévus, ` +
      `soit ${euros(utilisable, true)}/mois. ` +
      (avant > 0 ? `Les articles plus prioritaires prennent déjà ${euros(avant, true)}. ` : "") +
      `${a.nom} (${euros(a.prix, true)}) est donc finançable en ${libelleMois(mois).toLowerCase()}` +
      (a.dateSouhaitee && moisEntre(courant, a.dateSouhaitee) === k ? ", la date que tu souhaitais." : ".");
    return { achatId: a.id, mois, explication };
  });
}
