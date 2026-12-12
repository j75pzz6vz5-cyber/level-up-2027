import { ajouterJours, cleJour, depuisCle, joursEntre } from "./dates";
import type { Contenu, Devis, LigneDevis, Prospect, StatutProspect, Transaction } from "./schemas";

/**
 * Business ClairetNet'Eco43 : calculs purs (CA, relances, brouillons).
 * Rien n'est jamais envoyé ni publié automatiquement. Ne remplace pas une comptabilité officielle.
 */

export const LIBELLE_STATUT: Record<StatutProspect, string> = {
  nouveau: "Nouveau",
  a_contacter: "À contacter",
  contacte: "Contacté",
  en_attente: "En attente",
  devis_a_faire: "Devis à réaliser",
  devis_envoye: "Devis envoyé",
  devis_accepte: "Devis accepté",
  devis_refuse: "Devis refusé",
  termine: "Prestation terminée",
  perdu: "Prospect perdu",
};

export const LIBELLE_SOURCE: Record<Prospect["source"], string> = {
  facebook: "Facebook",
  tiktok: "TikTok",
  bouche_a_oreille: "Bouche-à-oreille",
  telephone: "Téléphone",
  site: "Site / annonce",
  autre: "Autre",
};

/** Prospects encore « en cours » (ni gagnés terminés, ni perdus/refusés). */
export const STATUTS_ACTIFS: StatutProspect[] = ["nouveau", "a_contacter", "contacte", "en_attente", "devis_a_faire", "devis_envoye", "devis_accepte"];

export const totalDevis = (lignes: LigneDevis[]) => lignes.reduce((s, l) => s + Math.round(l.quantite * l.prixUnitaire), 0);

/** Numéro suivant « D-2027-001 ». */
export function prochainNumero(existants: Devis[], annee: number): string {
  const re = new RegExp(`^D-${annee}-(\\d+)$`);
  const max = Math.max(0, ...existants.map((d) => Number(d.numero.match(re)?.[1] ?? 0)));
  return `D-${annee}-${String(max + 1).padStart(3, "0")}`;
}

export interface ChiffreAffaires {
  signe: number;
  facture: number;
  encaisse: number;
  depenses: number;
  benefice: number;
}

/**
 * CA de l'année : signé (devis acceptés), facturé, encaissé (revenus PRO réellement reçus),
 * dépenses PRO, bénéfice estimé = encaissé − dépenses. Aucune donnée perso.
 */
export function chiffreAffaires(devis: Devis[], transactions: Transaction[], annee: number): ChiffreAffaires {
  const a = String(annee);
  const dansAnnee = (d: string | null) => !!d && d.startsWith(a);
  const signe = devis.filter((d) => d.statut === "accepte" && dansAnnee(d.accepteLe)).reduce((s, d) => s + totalDevis(d.lignes), 0);
  const facture = devis.filter((d) => dansAnnee(d.factureLe)).reduce((s, d) => s + totalDevis(d.lignes), 0);
  const pro = transactions.filter((t) => t.espace === "pro" && t.date.startsWith(a));
  const encaisse = pro.filter((t) => t.sens === "revenu").reduce((s, t) => s + t.montant, 0);
  const depenses = pro.filter((t) => t.sens === "depense").reduce((s, t) => s + t.montant, 0);
  return { signe, facture, encaisse, depenses, benefice: encaisse - depenses };
}

export interface AlerteBusiness {
  id: string;
  texte: string;
  lien: string;
  prospectId?: string;
  devisId?: string;
}

/** Ce qui mérite une action (assistant commercial), basé sur les vraies données. */
export function alertesBusiness(p: { prospects: Prospect[]; devis: Devis[]; contenus: Contenu[]; now: Date }): AlerteBusiness[] {
  const { prospects, devis, contenus, now } = p;
  const aujourdHui = cleJour(now);
  const r: AlerteBusiness[] = [];
  for (const x of prospects) {
    const age = joursEntre(new Date(x.createdAt), now);
    if ((x.statut === "nouveau" || x.statut === "a_contacter") && age >= 1) {
      r.push({ id: `contacter:${x.id}`, texte: `Répondre à ${x.nom}${x.prestation ? ` (${x.prestation})` : ""} : en attente depuis ${age} jour${age > 1 ? "s" : ""}.`, lien: "prospects", prospectId: x.id });
    } else if (x.relance && x.relance <= aujourdHui && STATUTS_ACTIFS.includes(x.statut)) {
      r.push({ id: `relance:${x.id}`, texte: `Relance prévue pour ${x.nom}.`, lien: "prospects", prospectId: x.id });
    } else if (x.statut === "devis_a_faire") {
      r.push({ id: `devis:${x.id}`, texte: `Préparer le devis de ${x.nom}.`, lien: "devis", prospectId: x.id });
    }
  }
  for (const d of devis) {
    if (d.statut === "envoye" && d.envoyeLe && joursEntre(depuisCle(d.envoyeLe), now) >= 7) {
      r.push({ id: `relancer-devis:${d.id}`, texte: `Relancer ${d.client} : devis ${d.numero} envoyé il y a ${joursEntre(depuisCle(d.envoyeLe), now)} jours.`, lien: "devis", devisId: d.id });
    }
    if (d.statut === "accepte" && d.factureLe && !d.encaisseLe && joursEntre(depuisCle(d.factureLe), now) >= 15) {
      r.push({ id: `paiement:${d.id}`, texte: `Paiement attendu pour la facture ${d.numero} (${d.client}).`, lien: "devis", devisId: d.id });
    }
  }
  const derniereAction = [
    ...prospects.flatMap((x) => [x.createdAt, ...x.historique.map((h) => h.date)]),
    ...devis.map((d) => d.updatedAt),
  ].sort().at(-1);
  if (!derniereAction || joursEntre(new Date(derniereAction), now) >= 7) {
    r.push({ id: "semaine-calme", texte: "Aucune action commerciale depuis 7 jours : contacte un prospect ou publie un contenu.", lien: "prospects" });
  }
  const dernierePub = contenus.map((c) => c.publieLe).filter(Boolean).sort().at(-1);
  if (!dernierePub || joursEntre(depuisCle(dernierePub), now) >= 7) {
    r.push({ id: "publier", texte: "Pas de publication depuis 7 jours : choisis une idée dans Contenus.", lien: "contenus" });
  }
  return r;
}

/** Brouillon de réponse à un prospect. Toujours modifiable, jamais envoyé par l'app. */
export function brouillonReponse(x: Prospect): string {
  const bonjour = x.nom && !/^(client|prospect)/i.test(x.nom) ? `Bonjour ${x.nom},` : "Bonjour,";
  const quoi = x.prestation ? `pour ${x.prestation.toLowerCase()}` : "pour votre demande";
  const manque: string[] = [];
  if (!x.commune) manque.push("la commune où se situe le chantier");
  manque.push("quelques photos de la surface à nettoyer");
  if (!/m2|m²|mètre/i.test(x.description)) manque.push("la surface approximative (en m²)");
  return [
    bonjour,
    "",
    `Merci pour votre message ${quoi}. Je suis Lucas, de ClairetNet'Eco43.`,
    `Pour vous faire un devis précis et gratuit, pourriez-vous m'envoyer ${liste(manque)} ?`,
    "",
    "Je vous réponds rapidement avec une proposition.",
    "Bonne journée,",
    "Lucas — ClairetNet'Eco43",
  ].join("\n");
}

/** Brouillon de relance d'un devis envoyé. */
export function brouillonRelance(d: Devis): string {
  return [
    `Bonjour ${d.client},`,
    "",
    `Je me permets de revenir vers vous au sujet du devis ${d.numero}.`,
    "Avez-vous eu le temps de le regarder ? Je reste disponible pour toute question ou pour l'ajuster.",
    "",
    "Bonne journée,",
    "Lucas — ClairetNet'Eco43",
  ].join("\n");
}

function liste(xs: string[]): string {
  if (xs.length <= 1) return xs.join("");
  return `${xs.slice(0, -1).join(", ")} et ${xs.at(-1)}`;
}

/** Devis en texte simple, à copier dans un message ou un e-mail. */
export function devisEnTexte(d: Devis, euros: (c: number) => string): string {
  const lignes = d.lignes.map((l) => `- ${l.libelle} : ${l.quantite} × ${euros(l.prixUnitaire)} = ${euros(Math.round(l.quantite * l.prixUnitaire))}`);
  return [
    `Devis ${d.numero} — ClairetNet'Eco43`,
    `Client : ${d.client}`,
    "",
    ...lignes,
    "",
    `Total : ${euros(totalDevis(d.lignes))}`,
    "TVA non applicable, art. 293 B du CGI (si micro-entreprise en franchise de TVA : à vérifier).",
  ].join("\n");
}

export const IDEES_CONTENU: { titre: string; accroche: string; plans: string }[] = [
  { titre: "Avant / après d'une terrasse", accroche: "Cette terrasse n'avait pas été nettoyée depuis 5 ans…", plans: "Plan large avant · gros plan de la saleté · passage du nettoyeur · plan large après" },
  { titre: "Vitres impeccables en 60 secondes", accroche: "La technique pour des vitres sans traces", plans: "Vitre sale · raclette en action · reflet net à la fin" },
  { titre: "Mon matériel", accroche: "Voici tout ce que j'emporte sur un chantier", plans: "Coffre ouvert · chaque outil en gros plan · moi qui ferme le coffre" },
  { titre: "Conseil d'entretien", accroche: "L'erreur que tout le monde fait avec sa terrasse", plans: "Face caméra ou voix off sur images de chantier" },
  { titre: "Une journée de chantier", accroche: "Une journée avec moi, de 8 h à 17 h", plans: "Réveil · route · arrivée · travail en accéléré · résultat" },
  { titre: "Satisfaisant : la mousse qui part", accroche: "Regarde jusqu'à la fin", plans: "Gros plan continu du nettoyage, sans coupe" },
  { titre: "Murets et façades", accroche: "On oublie toujours les murets…", plans: "Muret noirci · traitement · résultat" },
  { titre: "Avis client", accroche: "Ce que Mme X a pensé du résultat", plans: "Résultat + texte de l'avis à l'écran (avec son accord)" },
];

/** Date proposée pour la prochaine relance : dans 3 jours. */
export const relanceParDefaut = (now: Date) => cleJour(ajouterJours(now, 3));
