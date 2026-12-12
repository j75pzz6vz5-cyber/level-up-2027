/**
 * Course et trail 15 km : allure et programme progressif prudent
 * (3 sorties max par semaine dont une longue, +10 % max par semaine,
 * semaine allégée toutes les 4 semaines).
 */
export function allure(dureeMin: number, distanceKm: number): string | null {
  if (!distanceKm || !dureeMin) return null;
  const sec = Math.round((dureeMin * 60) / distanceKm);
  return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")} /km`;
}

export interface SemaineTrail {
  numero: number;
  sortieLongueKm: number;
  volumeKm: number;
  allegee: boolean;
  conseil: string;
}

const arrondi = (x: number) => Math.round(x * 2) / 2;

/** Programme du point de départ (plus longue sortie actuelle, km) jusqu'à 15 km. */
export function planTrail(departKm: number, cibleKm = 15, maxSemaines = 40): SemaineTrail[] {
  const semaines: SemaineTrail[] = [];
  let longue = Math.max(2, departKm);
  for (let n = 1; n <= maxSemaines; n++) {
    const allegee = n % 4 === 0;
    const sl = allegee ? arrondi(longue * 0.8) : arrondi(longue);
    const volume = arrondi(sl * 2.2);
    semaines.push({
      numero: n,
      sortieLongueKm: Math.min(sl, cibleKm),
      volumeKm: Math.min(volume, arrondi(cibleKm * 2.2)),
      allegee,
      conseil:
        longue < 5
          ? "Alterne course et marche si besoin (ex. 4 min / 1 min)."
          : allegee
            ? "Semaine plus légère : récupère."
            : "2 sorties faciles + 1 sortie longue lente.",
    });
    if (!allegee && sl >= cibleKm) break;
    if (!allegee) longue = Math.min(cibleKm, longue * 1.1 < longue + 0.5 ? longue + 0.5 : longue * 1.1);
  }
  return semaines;
}
