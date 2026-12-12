import { depuisCle, joursEntre } from "./dates";
import type { VieItem } from "./schemas";

/** Vie personnelle : petits calculs purs. */

export const LIBELLE_TYPE_VIE: Record<VieItem["type"], string> = {
  voyage: "Voyages",
  experience: "Expériences",
  bucket: "À faire une fois",
  relation: "Relations",
  souvenir: "Souvenirs",
};

/** Relations dont le dernier contact dépasse la fréquence voulue (jamais contactée = à contacter). */
export function relationsAContacter(items: VieItem[], now: Date): { item: VieItem; jours: number | null }[] {
  return items
    .filter((i) => i.type === "relation" && i.frequenceJours)
    .map((i) => ({ item: i, jours: i.date ? joursEntre(depuisCle(i.date), now) : null }))
    .filter((x) => x.jours === null || x.jours >= x.item.frequenceJours!)
    .sort((a, b) => (b.jours ?? 9999) - (a.jours ?? 9999));
}

/** Prochains voyages / expériences prévus (date à venir), du plus proche au plus lointain. */
export function prochainsPrevus(items: VieItem[], now: Date): { item: VieItem; dans: number }[] {
  return items
    .filter((i) => (i.type === "voyage" || i.type === "experience") && i.statut === "prevu" && i.date)
    .map((i) => ({ item: i, dans: joursEntre(now, depuisCle(i.date!)) }))
    .filter((x) => x.dans >= 0)
    .sort((a, b) => a.dans - b.dans);
}
