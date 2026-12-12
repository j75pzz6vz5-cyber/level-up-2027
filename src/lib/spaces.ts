import {
  Bot,
  BarChart3,
  BookOpen,
  Briefcase,
  CalendarDays,
  Dumbbell,
  Heart,
  type LucideIcon,
  Repeat,
  Settings,
  Shirt,
  ShoppingBag,
  Sun,
  Target,
  Trophy,
  Wallet,
} from "lucide-react";

/** Les espaces de l'application (cahier des charges, section 4) + Bilans. */
export interface Espace {
  slug: string;
  href: string;
  nom: string;
  court: string;
  icone: LucideIcon;
  /** Phase où l'espace devient fonctionnel. */
  phase: number;
  /** L'espace a déjà sa vraie page. */
  pret: boolean;
  contenu: string[];
}

export const ESPACES: Espace[] = [
  { slug: "", href: "/", nom: "Mon Jour", court: "Mon Jour", icone: Sun, pret: true, phase: 1, contenu: [] },
  { slug: "objectifs", href: "/objectifs/", nom: "Objectifs", court: "Objectifs", icone: Target, pret: true, phase: 1, contenu: [] },
  {
    slug: "sport", href: "/sport/", nom: "Sport & Physique", court: "Sport", icone: Dumbbell, pret: true, phase: 2,
    contenu: ["Ton matériel (haltères, banc, chaise romaine, tapis)", "Bibliothèque d'exercices", "Générateur de programme", "Suivi des séances et programme trail 15 km"],
  },
  {
    slug: "business", href: "/business/", nom: "Business", court: "Business", icone: Briefcase, pret: true, phase: 5,
    contenu: ["Prospects et clients ClairetNet'Eco43", "Devis et prestations", "Chiffre d'affaires signé, facturé, encaissé"],
  },
  {
    slug: "finances", href: "/finances/", nom: "Finances", court: "Finances", icone: Wallet, pret: true, phase: 3,
    contenu: ["Revenus, dépenses et charges fixes", "Budgets avec alertes 70 / 90 / 100 %", "Objectifs d'épargne (prévu et réel)"],
  },
  {
    slug: "achats", href: "/achats/", nom: "Mes Achats", court: "Achats", icone: ShoppingBag, pret: true, phase: 3,
    contenu: ["Liste d'achats", "Planification sur plusieurs mois", "Lien avec ton épargne"],
  },
  {
    slug: "style", href: "/style/", nom: "Style & Dressing", court: "Style", icone: Shirt, pret: true, phase: 3,
    contenu: ["Ton dressing", "Vêtements manquants", "Tenues et inspirations", "Budget vestimentaire"],
  },
  {
    slug: "vie", href: "/vie/", nom: "Vie personnelle", court: "Vie perso", icone: Heart, pret: true, phase: 3,
    contenu: ["Voyages et expériences", "Liste de choses à faire", "Relations et souvenirs"],
  },
  {
    slug: "habitudes", href: "/habitudes/", nom: "Habitudes & Routines", court: "Habitudes", icone: Repeat, pret: true, phase: 2,
    contenu: ["Habitudes quotidiennes", "Séries (un jour de repos prévu n'est pas un échec)", "Routines du matin et du soir"],
  },
  {
    slug: "planning", href: "/planning/", nom: "Planning", court: "Planning", icone: CalendarDays, pret: true, phase: 2,
    contenu: ["Semaine et mois", "Séances, événements et échéances au même endroit"],
  },
  { slug: "bilans", href: "/bilans/", nom: "Bilans", court: "Bilans", icone: BarChart3, pret: true, phase: 7, contenu: [] },
  { slug: "journal", href: "/journal/", nom: "Journal", court: "Journal", icone: BookOpen, pret: true, phase: 1, contenu: [] },
  {
    slug: "challenges", href: "/challenges/", nom: "Challenges & XP", court: "XP", icone: Trophy, pret: true, phase: 2,
    contenu: ["Niveau général et niveaux par domaine", "Quêtes, missions et challenges", "Badges et historique des XP"],
  },
  {
    slug: "assistant", href: "/assistant/", nom: "Assistant", court: "Assistant", icone: Bot, pret: true, phase: 4,
    contenu: ["Commandes à la voix", "Suggestions basées sur tes vraies données", "Fonctionne sans abonnement"],
  },
  { slug: "parametres", href: "/parametres/", nom: "Paramètres", court: "Réglages", icone: Settings, pret: true, phase: 1, contenu: [] },
];

/** Espaces qui n'ont pas encore leur propre page (affichés « à venir »). */
export const ESPACES_A_VENIR = ESPACES.filter((e) => !e.pret);

/** Entrées de la barre du bas sur mobile (le reste est dans « Plus »). */
export const NAV_MOBILE = ["", "objectifs", "sport", "habitudes"];

export function espaceActif(pathname: string): Espace | undefined {
  const seg = pathname.replace(/^\/|\/$/g, "").split("/")[0] ?? "";
  return ESPACES.find((e) => e.slug === seg);
}
