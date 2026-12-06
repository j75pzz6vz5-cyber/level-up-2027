import { cleJour } from "./dates";
import { type LevelUpDB, REGLAGES, maintenantIso, nouvelId } from "./db";
import type { Domain, Goal } from "./schemas";

/**
 * Données préchargées au premier lancement : les 4 grands domaines de 2027
 * et leurs objectifs (cahier des charges, section 5). Tout reste modifiable.
 */
type ObjectifInitial = Pick<Goal, "titre" | "type"> &
  Partial<Pick<Goal, "unite" | "valeurDepart" | "valeurCible" | "valeurActuelle" | "importance" | "description">>;

export const DOMAINES_INITIAUX: { id: string; nom: string; description: string; objectifs: ObjectifInitial[] }[] = [
  {
    id: "sport",
    nom: "Physique et sport",
    description: "Un physique athlétique et une vraie condition physique.",
    objectifs: [
      {
        titre: "Atteindre 70 kg avec un physique athlétique",
        type: "quantitatif",
        unite: "kg",
        valeurCible: 70,
        importance: 3,
        description: "Renseigne ton poids de départ pour suivre ta progression.",
      },
      { titre: "Développer les bras, épaules, dos et pectoraux", type: "jalons", importance: 2 },
      { titre: "Améliorer la condition physique", type: "jalons", importance: 2 },
      {
        titre: "Réussir un trail de 15 km sans s'arrêter",
        type: "quantitatif",
        unite: "km",
        valeurDepart: 0,
        valeurCible: 15,
        valeurActuelle: 0,
        importance: 3,
        description: "Valeur actuelle : ta plus longue distance courue sans t'arrêter.",
      },
      { titre: "Pratiquer régulièrement différentes activités sportives", type: "jalons", importance: 1 },
    ],
  },
  {
    id: "business",
    nom: "Entrepreneuriat — ClairetNet'Eco43",
    description: "Lancer et développer ClairetNet'Eco43.",
    objectifs: [
      { titre: "Trouver les premiers clients", type: "jalons", importance: 3 },
      { titre: "Développer la visibilité", type: "jalons", importance: 2 },
      { titre: "Réaliser les premières prestations", type: "jalons", importance: 2 },
      {
        titre: "Déclarer les premiers 1 000 € de chiffre d'affaires en 2027",
        type: "quantitatif",
        unite: "€",
        valeurDepart: 0,
        valeurCible: 1000,
        valeurActuelle: 0,
        importance: 3,
      },
      { titre: "Améliorer la rentabilité", type: "jalons", importance: 1 },
      { titre: "Construire une clientèle régulière", type: "jalons", importance: 2 },
    ],
  },
  {
    id: "style",
    nom: "Style et image",
    description: "Un style sobre, élégant et cohérent.",
    objectifs: [
      { titre: "Constituer un dressing cohérent", type: "jalons", importance: 2 },
      { titre: "Identifier les vêtements manquants", type: "jalons", importance: 1 },
      { titre: "Planifier les achats", type: "jalons", importance: 1 },
      { titre: "Contrôler le budget vestimentaire", type: "jalons", importance: 2 },
      { titre: "Enregistrer mes tenues et inspirations", type: "jalons", importance: 1 },
    ],
  },
  {
    id: "vie",
    nom: "Vie personnelle et expériences",
    description: "Voyages, expériences, relations et souvenirs.",
    objectifs: [
      { titre: "Organiser des voyages", type: "jalons", importance: 2 },
      { titre: "Découvrir de nouvelles activités", type: "jalons", importance: 1 },
      { titre: "Réaliser des expériences", type: "jalons", importance: 1 },
      { titre: "Entretenir mes relations personnelles", type: "jalons", importance: 2 },
      { titre: "Construire une liste de choses à faire", type: "jalons", importance: 1 },
      { titre: "Conserver des souvenirs", type: "jalons", importance: 1 },
    ],
  },
];

/** Crée les données de départ une seule fois (sans effet si déjà fait). */
export async function initialiserDonnees(db: LevelUpDB, now = new Date(), annee = 2027): Promise<boolean> {
  return db.transaction("rw", db.settings, db.domains, db.goals, async () => {
    if (await db.settings.get(REGLAGES.initialiseLe)) return false;

    const t = maintenantIso(now);
    const aujourdHui = cleJour(now);
    const debutAnnee = `${annee}-01-01`;
    const dateDebut = aujourdHui < debutAnnee ? aujourdHui : debutAnnee;

    const domains: Domain[] = [];
    const goals: Goal[] = [];
    DOMAINES_INITIAUX.forEach((d, i) => {
      domains.push({ id: d.id, nom: d.nom, description: d.description, ordre: i, updatedAt: t });
      d.objectifs.forEach((o, j) => {
        goals.push({
          id: nouvelId(),
          domainId: d.id,
          titre: o.titre,
          description: o.description ?? "",
          type: o.type,
          unite: o.unite ?? "",
          valeurDepart: o.valeurDepart ?? null,
          valeurCible: o.valeurCible ?? null,
          valeurActuelle: o.valeurActuelle ?? null,
          dateDebut,
          echeance: `${annee}-12-31`,
          statut: "actif",
          importance: o.importance ?? 1,
          ordre: j,
          createdAt: t,
          updatedAt: t,
        });
      });
    });

    await db.domains.bulkPut(domains);
    await db.goals.bulkPut(goals);
    await db.settings.put({ key: REGLAGES.anneeCible, value: annee });
    await db.settings.put({ key: REGLAGES.initialiseLe, value: t });
    return true;
  });
}
