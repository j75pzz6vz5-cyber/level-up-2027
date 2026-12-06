/**
 * Outils de dates. Tout est calculé sur la date LOCALE de l'appareil
 * (fuseau de l'utilisateur), jamais sur une date codée en dur.
 * Les fonctions prennent `now` en paramètre pour être testables.
 */

const MS_PAR_JOUR = 86_400_000;

/** Numéro de jour stable (indépendant de l'heure d'été) pour une date locale. */
export function numeroJour(date: Date): number {
  return Math.floor(
    Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / MS_PAR_JOUR,
  );
}

/** Nombre de jours calendaires entre deux dates locales (b - a). */
export function joursEntre(a: Date, b: Date): number {
  return numeroJour(b) - numeroJour(a);
}

/** Clé de jour « AAAA-MM-JJ » en heure locale. */
export function cleJour(date: Date): string {
  const a = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const j = String(date.getDate()).padStart(2, "0");
  return `${a}-${m}-${j}`;
}

/** Transforme une clé « AAAA-MM-JJ » en Date locale (à minuit). */
export function depuisCle(cle: string): Date {
  const [a, m, j] = cle.split("-").map(Number);
  return new Date(a, m - 1, j);
}

export function ajouterJours(date: Date, n: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + n);
}

export function joursDansAnnee(annee: number): number {
  return Date.UTC(annee + 1, 0, 1) / MS_PAR_JOUR - Date.UTC(annee, 0, 1) / MS_PAR_JOUR;
}

const formatLong = new Intl.DateTimeFormat("fr-FR", {
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
});
const formatCourt = new Intl.DateTimeFormat("fr-FR", {
  day: "numeric",
  month: "short",
  year: "numeric",
});

export function dateLongue(date: Date): string {
  const t = formatLong.format(date);
  return t.charAt(0).toUpperCase() + t.slice(1);
}

export function dateCourte(date: Date): string {
  return formatCourt.format(date);
}
