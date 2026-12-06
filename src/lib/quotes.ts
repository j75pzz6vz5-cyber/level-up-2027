import { numeroJour } from "./dates";
import type { CategorieCitation, Quote } from "./schemas";

/**
 * Bibliothèque de phrases du jour. Les phrases intégrées ont un id fixe « b-… »
 * (pour pouvoir les mettre en favori) ; tes propres phrases sont dans la base.
 * Certaines phrases contiennent des variables remplacées par ta progression réelle :
 * {jours} (jours restants ou avant l'année), {annee}, {progression} (% des objectifs).
 */
export interface Citation {
  id: string;
  texte: string;
  categorie: CategorieCitation;
  perso?: boolean;
  /** Phrase qui utilise ta progression réelle. */
  dynamique?: boolean;
}

export const LIBELLE_CATEGORIE: Record<CategorieCitation, string> = {
  discipline: "Discipline",
  ambition: "Ambition",
  reussite: "Réussite",
  argent: "Argent",
  sport: "Sport",
  confiance: "Confiance",
  entrepreneuriat: "Entrepreneuriat",
  motivation: "Motivation",
};

const B: [CategorieCitation, string][] = [
  ["discipline", "La discipline, c'est choisir ce que tu veux le plus plutôt que ce que tu veux maintenant."],
  ["discipline", "Tu n'as pas besoin d'envie. Tu as besoin d'un rendez-vous avec toi-même."],
  ["discipline", "Les petites actions répétées battent les grandes résolutions oubliées."],
  ["discipline", "Fais-le même quand personne ne regarde. Surtout quand personne ne regarde."],
  ["discipline", "Un jour moyen bien tenu vaut mieux qu'un jour parfait jamais commencé."],
  ["discipline", "La régularité transforme l'effort en habitude, et l'habitude en résultat."],
  ["ambition", "Vise plus haut que ce qui te paraît raisonnable, puis organise-toi pour y arriver."],
  ["ambition", "Ton niveau actuel n'est qu'un point de départ."],
  ["ambition", "Ne réduis pas tes objectifs. Augmente tes actions."],
  ["ambition", "Ce que tu construis cette année, tu en profiteras toute ta vie."],
  ["ambition", "Pense grand, commence petit, avance chaque jour."],
  ["ambition", "L'ambition sans plan reste un rêve. Avec un plan, c'est un projet."],
  ["reussite", "La réussite est une somme de journées bien menées."],
  ["reussite", "Célèbre les progrès, pas seulement les arrivées."],
  ["reussite", "Chaque étape cochée te rapproche de la personne que tu veux devenir."],
  ["reussite", "Le succès aime la préparation."],
  ["reussite", "Les résultats arrivent lentement, puis tout d'un coup."],
  ["reussite", "Mesure, ajuste, recommence. C'est tout le secret."],
  ["argent", "Chaque euro a un rôle. Donne-lui une mission."],
  ["argent", "Épargner d'abord, dépenser ensuite."],
  ["argent", "Un achat réfléchi vaut mieux que trois achats impulsifs."],
  ["argent", "Ta liberté se construit un virement à la fois."],
  ["argent", "Ce que tu ne mesures pas finit toujours par t'échapper."],
  ["argent", "Gagner plus aide. Dépenser mieux aide tout de suite."],
  ["sport", "Le corps suit là où la tête décide d'aller."],
  ["sport", "Une séance courte vaut toujours mieux qu'une séance sautée."],
  ["sport", "Chaque kilomètre couru aujourd'hui rend le prochain plus facile."],
  ["sport", "La progression aime la patience et la technique propre."],
  ["sport", "Le repos fait partie de l'entraînement."],
  ["sport", "Tu ne regretteras jamais une séance terminée."],
  ["confiance", "La confiance vient de la preuve. Accumule des preuves."],
  ["confiance", "Tiens les promesses que tu te fais à toi-même."],
  ["confiance", "Tu as déjà surmonté des jours difficiles. Celui-ci aussi."],
  ["confiance", "Ose demander, ose proposer, ose commencer."],
  ["confiance", "Ta valeur ne dépend pas d'une mauvaise journée."],
  ["confiance", "Agis comme la personne que tu veux devenir."],
  ["entrepreneuriat", "Un client satisfait est ta meilleure publicité."],
  ["entrepreneuriat", "Commence avant d'être prêt, améliore en avançant."],
  ["entrepreneuriat", "Chaque appel, chaque message, chaque devis compte."],
  ["entrepreneuriat", "Une entreprise se construit sur la confiance, une prestation après l'autre."],
  ["entrepreneuriat", "Le premier euro gagné par toi-même vaut plus que tous les plans."],
  ["entrepreneuriat", "Rends ton travail visible : on ne peut pas choisir ce qu'on ne voit pas."],
  ["motivation", "Commence. La motivation arrive souvent après le premier pas."],
  ["motivation", "Aujourd'hui est une page blanche. Écris-la bien."],
  ["motivation", "Fais aujourd'hui ce que ton toi de demain te remerciera d'avoir fait."],
  ["motivation", "Une seule bonne action maintenant peut changer toute ta journée."],
  ["motivation", "Progresser de 1 % par jour, c'est se transformer en un an."],
  ["motivation", "Le meilleur moment pour avancer, c'est maintenant."],
];

const DYNAMIQUES: [CategorieCitation, string][] = [
  ["motivation", "Plus que {jours} jours. Chacun d'eux compte."],
  ["reussite", "Tes objectifs sont avancés à {progression}. Continue d'empiler les victoires."],
  ["ambition", "{annee} se prépare maintenant : {jours} jours pour faire la différence."],
  ["discipline", "{progression} de tes objectifs déjà parcourus. La régularité paie."],
];

export const CITATIONS_INTEGREES: Citation[] = [
  ...B.map(([categorie, texte], i) => ({ id: `b-${i + 1}`, texte, categorie })),
  ...DYNAMIQUES.map(([categorie, texte], i) => ({ id: `d-${i + 1}`, texte, categorie, dynamique: true })),
];

export function citationsDepuisPerso(quotes: Quote[]): Citation[] {
  return quotes.map((q) => ({ id: q.id, texte: q.texte, categorie: q.categorie, perso: true }));
}

export interface ContexteCitation {
  jours: number;
  annee: number;
  /** Progression moyenne des objectifs (0 à 1), null si inconnue. */
  progression: number | null;
}

/** Une citation dynamique n'est utilisable que si les données nécessaires existent. */
function utilisable(c: Citation, ctx: ContexteCitation): boolean {
  if (!c.dynamique) return true;
  if (c.texte.includes("{progression}") && (ctx.progression === null || ctx.progression <= 0)) return false;
  if (c.texte.includes("{jours}") && ctx.jours <= 0) return false;
  return true;
}

export function remplirCitation(texte: string, ctx: ContexteCitation): string {
  return texte
    .replaceAll("{jours}", String(ctx.jours))
    .replaceAll("{annee}", String(ctx.annee))
    .replaceAll("{progression}", ctx.progression === null ? "—" : `${Math.round(ctx.progression * 100)} %`);
}

function pgcd(a: number, b: number): number {
  return b === 0 ? a : pgcd(b, a % b);
}

/**
 * Phrase du jour : déterministe (la même toute la journée, sur tous les appareils)
 * et différente d'un jour à l'autre. On parcourt la liste avec un pas premier avec
 * sa taille : aucune phrase ne revient avant d'avoir vu toutes les autres.
 */
export function citationDuJour(date: Date, toutes: Citation[], ctx: ContexteCitation): Citation | null {
  const liste = toutes.filter((c) => utilisable(c, ctx));
  const n = liste.length;
  if (n === 0) return null;
  let pas = Math.max(1, Math.floor(n * 0.618));
  while (pgcd(pas, n) !== 1) pas++;
  const idx = (((numeroJour(date) * pas) % n) + n) % n;
  return liste[idx];
}
