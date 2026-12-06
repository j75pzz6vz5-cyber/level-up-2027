import { joursEntre, depuisCle } from "./dates";
import { etatObjectif, rythmeHebdo } from "./goals";
import type { Day, Goal, Step } from "./schemas";

/**
 * Alertes et suggestions de « Mon Jour », calculées localement à partir
 * de tes vraies données (aucune IA, aucun service externe).
 * Le coach ne modifie jamais rien : il propose, tu décides.
 */
export interface Message {
  id: string;
  ton: "danger" | "attention" | "info";
  texte: string;
  lien?: string;
}

export interface EntreeCoach {
  now: Date;
  goals: Goal[];
  steps: Map<string, Step[]>;
  jour: Day | null;
  dernierExport: string | null;
  initialiseLe: string | null;
}

function fmt(n: number): string {
  return new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 }).format(n);
}

export function alertes({ now, goals, steps, dernierExport, initialiseLe }: EntreeCoach): Message[] {
  const out: Message[] = [];
  for (const g of goals) {
    const e = etatObjectif(g, steps.get(g.id) ?? [], now);
    if (e === "echeance_depassee") {
      out.push({ id: `echu-${g.id}`, ton: "danger", texte: `« ${g.titre} » a dépassé son échéance : prolonge-le, ajuste-le ou mets-le en pause.`, lien: "/objectifs/" });
    } else if (e === "a_completer" && g.type === "quantitatif" && g.valeurDepart === null) {
      out.push({ id: `depart-${g.id}`, ton: "attention", texte: `Renseigne ton point de départ pour « ${g.titre} ».`, lien: "/objectifs/" });
    }
  }
  const ref = dernierExport ?? initialiseLe;
  if (ref) {
    const jours = joursEntre(new Date(ref), now);
    if ((dernierExport === null && jours >= 3) || jours >= 14) {
      out.push({
        id: "sauvegarde",
        ton: "attention",
        texte: dernierExport ? `Dernière sauvegarde il y a ${jours} jours : pense à en exporter une nouvelle.` : "Tu n'as encore jamais exporté de sauvegarde de tes données.",
        lien: "/parametres/",
      });
    }
  }
  return out;
}

export function suggestions({ now, goals, steps, jour }: EntreeCoach, max = 4): Message[] {
  const out: Message[] = [];
  const h = now.getHours();
  if (!jour?.demarreLe && h < 15) out.push({ id: "matin", ton: "info", texte: "Commence ta journée : choisis tes 3 priorités." });
  if (h >= 18 && !jour?.soir) out.push({ id: "soir", ton: "info", texte: "Prends deux minutes pour ton bilan du soir." });

  const actifs = goals.filter((g) => g.statut === "actif").sort((a, b) => b.importance - a.importance);

  for (const g of actifs) {
    if (etatObjectif(g, steps.get(g.id) ?? [], now) !== "en_retard") continue;
    const r = rythmeHebdo(g, now);
    out.push({
      id: `retard-${g.id}`,
      ton: "attention",
      texte: r !== null ? `« ${g.titre} » est en retard : vise ${fmt(r)} ${g.unite} par semaine pour tenir l'échéance.` : `« ${g.titre} » est en retard sur le rythme prévu.`,
      lien: "/objectifs/",
    });
  }

  const sansEtapes = actifs.filter((g) => g.type === "jalons" && (steps.get(g.id)?.length ?? 0) === 0);
  for (const g of sansEtapes.slice(0, 2)) {
    out.push({ id: `etapes-${g.id}`, ton: "info", texte: `Découpe « ${g.titre} » en étapes concrètes.`, lien: "/objectifs/" });
  }

  const proches = actifs.filter((g) => {
    const j = joursEntre(now, depuisCle(g.echeance));
    return j >= 0 && j <= 14 && etatObjectif(g, steps.get(g.id) ?? [], now) !== "atteint";
  });
  for (const g of proches) {
    out.push({ id: `proche-${g.id}`, ton: "attention", texte: `Échéance de « ${g.titre} » dans ${joursEntre(now, depuisCle(g.echeance))} jours.`, lien: "/objectifs/" });
  }

  return out.slice(0, max);
}
