import { demarrerJournee, lireJour } from "./actions";
import { ajouterNoteJournal, enregistrerActivite, enregistrerCourse, marquerHabitude } from "./actions-sport";
import { enregistrerProspect } from "./actions-business";
import { ajouterTransaction, enregistrerAchat, enregistrerVersement } from "./actions-vie";
import type { Intention, Sujet } from "./assistant";
import { cleJour } from "./dates";
import { type LevelUpDB, REGLAGES, lireReglage, nouvelId } from "./db";
import { LIBELLE_CATEGORIE, argentDisponible, calculEpargne, cleMoisDe, etatBudget, euros } from "./finances";
import { type Categorie, CommandeSchema, type Commande } from "./schemas";
import { idXp, niveauDepuisXp, totaux } from "./xp";
import { compteurAnnee, libelleCompteur } from "./year";

/**
 * Exécution des commandes de l'assistant : passe par les actions habituelles.
 * Le message de réussite n'est produit QU'APRÈS l'enregistrement réel.
 */
export async function executer(db: LevelUpDB, i: Intention, now = new Date()): Promise<{ message: string; xp: number }> {
  switch (i.type) {
    case "operation": {
      const r = await ajouterTransaction(db, { espace: i.espace, sens: i.sens, montant: i.montant, date: i.date, categorie: i.categorie, libelle: i.libelle, moyen: "autre" }, { forcer: true }, now);
      if (!r.ok) throw new Error("Opération non enregistrée.");
      const alerte = r.alertes.at(-1);
      return { message: `C'est noté : ${i.sens === "depense" ? "dépense" : "revenu"} de ${euros(i.montant)}.${alerte ? ` Attention, budget ${LIBELLE_CATEGORIE[i.categorie]} à ${alerte.seuil} %.` : ""}`, xp: 0 };
    }
    case "versement": {
      const r = await enregistrerVersement(db, { epargneId: i.epargneId, date: i.date, montant: i.montant }, null, now);
      return { message: `Versement de ${euros(i.montant)} enregistré pour « ${i.epargneNom} ».`, xp: r.xp };
    }
    case "course": {
      const r = await enregistrerCourse(db, { date: i.date, distanceKm: i.distanceKm, dureeMin: i.dureeMin, sansArret: true, fatigue: false, douleur: false, commentaire: "Via l'assistant" }, now);
      return { message: `Course de ${String(i.distanceKm).replace(".", ",")} km enregistrée.`, xp: r.xp };
    }
    case "activite": {
      const r = await enregistrerActivite(db, { date: i.date, activite: i.activite, dureeMin: i.dureeMin, distanceKm: i.distanceKm, commentaire: "Via l'assistant" }, now);
      return { message: "Activité enregistrée.", xp: r.xp };
    }
    case "habitude": {
      await marquerHabitude(db, i.habitId, i.date, "fait", now);
      const ev = await db.xpEvents.get(idXp("habitude", `${i.habitId}:${i.date}`));
      return { message: `Habitude « ${i.nom} » cochée.`, xp: ev?.statut === "acquis" ? ev.montant : 0 };
    }
    case "note":
      await ajouterNoteJournal(db, i.texte, now);
      return { message: "Note ajoutée à ton journal.", xp: 0 };
    case "achat":
      await enregistrerAchat(db, { nom: i.nom, prix: i.prix, priorite: 2 }, null, now);
      return { message: `« ${i.nom} » ajouté à Mes Achats.`, xp: 0 };
    case "priorite": {
      const jour = await lireJour(db, cleJour(now), now);
      if (jour.priorites.length >= 3) throw new Error("Tu as déjà 3 priorités aujourd'hui. Termine-en une ou modifie-les dans Mon Jour.");
      await demarrerJournee(db, [...jour.priorites.map((p) => p.texte), i.texte], now);
      return { message: "Priorité ajoutée à ta journée.", xp: 0 };
    }
    case "prospect":
      await enregistrerProspect(db, { nom: i.nom, prestation: i.prestation, source: "autre", statut: "a_contacter" }, null, now);
      return { message: "Prospect ajouté dans Business. Une réponse toute prête t'y attend.", xp: 0 };
    default:
      throw new Error("Rien à exécuter.");
  }
}

/** Réponses aux questions, calculées sur les vraies données (rien n'est modifié). */
export async function repondre(db: LevelUpDB, sujet: Sujet, categorie: Categorie | undefined, now = new Date()): Promise<string> {
  const mois = cleMoisDe(now);
  switch (sujet) {
    case "niveau": {
      const n = niveauDepuisXp(totaux(await db.xpEvents.toArray()).total);
      return `Tu es niveau ${n.niveau} avec ${n.xpTotal} XP. Encore ${n.xpPourNiveauSuivant - n.xpDansNiveau} XP pour le niveau ${n.niveau + 1}.`;
    }
    case "jours": {
      const annee = await lireReglage(db, REGLAGES.anneeCible, 2027);
      return libelleCompteur(compteurAnnee(now, annee)) + ".";
    }
    case "seances": {
      const debut = cleJour(new Date(now.getFullYear(), now.getMonth(), 1));
      const ws = (await db.workouts.where("date").aboveOrEqual(debut).toArray()).filter((w) => w.statut === "terminee");
      return ws.length ? `Ce mois-ci : ${ws.length} séance${ws.length > 1 ? "s" : ""} ou activité${ws.length > 1 ? "s" : ""} terminée${ws.length > 1 ? "s" : ""}.` : "Aucune séance terminée ce mois-ci pour l'instant.";
    }
    case "epargne": {
      const [eps, vs] = await Promise.all([db.epargnes.toArray(), db.versements.toArray()]);
      const actifs = eps.filter((e) => e.statut !== "archive");
      if (!actifs.length) return "Tu n'as pas encore d'objectif d'épargne. Crée-en un dans Finances.";
      return actifs
        .map((e) => {
          const c = calculEpargne(e, vs, now);
          return c.restant === 0 ? `${e.nom} : atteint !` : `${e.nom} : ${euros(c.epargne, true)} épargnés, reste ${euros(c.restant, true)}${c.moisNecessaires ? ` (${c.moisNecessaires} mois au rythme prévu)` : ""}.`;
        })
        .join(" ");
    }
    case "budget": {
      const [bs, ts] = await Promise.all([db.budgets.where("espace").equals("perso").toArray(), db.transactions.toArray()]);
      const choisis = categorie ? bs.filter((b) => b.categorie === categorie) : bs;
      if (!choisis.length) return categorie ? `Pas de budget ${LIBELLE_CATEGORIE[categorie]} défini. Ajoute-le dans Finances.` : "Aucun budget défini pour l'instant.";
      return choisis
        .map((b) => {
          const e = etatBudget(b, ts, mois, now);
          return `${LIBELLE_CATEGORIE[b.categorie]} : ${euros(e.depense, true)} sur ${euros(b.plafond, true)} (${Math.round(e.part * 100)} %).`;
        })
        .join(" ");
    }
    case "disponible": {
      const [transactions, charges, epargnes, versements] = await Promise.all([db.transactions.toArray(), db.charges.toArray(), db.epargnes.toArray(), db.versements.toArray()]);
      const d = argentDisponible({ transactions, charges, epargnes, versements, espace: "perso", mois });
      if (d.totaux.revenus === 0 && d.totaux.depenses === 0) return "Je n'ai encore aucune opération ce mois-ci : ajoute tes revenus et dépenses dans Finances.";
      return `Ce mois-ci (perso) : ${euros(d.totaux.revenus)} de revenus, ${euros(d.totaux.depenses)} de dépenses. Il te reste environ ${euros(d.disponible)} après charges à venir et épargne prévue.`;
    }
  }
}

/** Garde une trace de chaque échange (historique visible dans l'assistant). */
export async function journaliser(db: LevelUpDB, texte: string, reponse: string, statut: Commande["statut"], now = new Date()) {
  // Horodatage strictement croissant : l'historique garde l'ordre des échanges.
  const dernier = await db.commandes.orderBy("createdAt").last();
  let ms = now.getTime();
  if (dernier && Date.parse(dernier.createdAt) >= ms) ms = Date.parse(dernier.createdAt) + 1;
  const t = new Date(ms).toISOString();
  const c = CommandeSchema.parse({ id: nouvelId(), texte: texte.slice(0, 500), reponse: reponse.slice(0, 2000), statut, createdAt: t, updatedAt: t });
  await db.commandes.put(c);
  return c;
}

export async function effacerHistorique(db: LevelUpDB) {
  await db.commandes.clear();
}
