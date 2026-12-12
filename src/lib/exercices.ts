/**
 * Bibliothèque d'exercices. `materiel` = équipements TOUS nécessaires
 * (vide = poids du corps, toujours possible). Chaque groupe musculaire a
 * au moins une variante sans matériel.
 */
export const GROUPES = ["pectoraux", "dos", "epaules", "biceps", "triceps", "jambes", "abdominaux"] as const;
export type Groupe = (typeof GROUPES)[number];

export const LIBELLE_GROUPE: Record<Groupe, string> = {
  pectoraux: "Pectoraux",
  dos: "Dos",
  epaules: "Épaules",
  biceps: "Biceps",
  triceps: "Triceps",
  jambes: "Jambes",
  abdominaux: "Abdominaux",
};

export interface Exercice {
  id: string;
  nom: string;
  groupe: Groupe;
  secondaires: string[];
  materiel: string[];
  technique: string;
  /** Polyarticulaire (prioritaire en début de séance). */
  base: boolean;
  /** Exercice tenu en secondes (gainage). */
  isometrique?: boolean;
  difficulte: 1 | 2 | 3;
  variantes: string;
}

export const EQUIPEMENTS_INITIAUX = [
  { id: "halteres", nom: "Haltères", type: "Poids libres", poids: [2, 4, 6, 8, 10, 12, 14, 16, 18, 20], actif: true },
  { id: "banc", nom: "Banc réglable", type: "Banc", poids: [], actif: true },
  { id: "barre_longue", nom: "Barre longue et disques", type: "Poids libres", poids: [], actif: true },
  { id: "supports_barre", nom: "Supports de barre (banc CB-306)", type: "Station", poids: [], actif: true },
  { id: "barre_traction", nom: "Barre de traction (tour)", type: "Barre", poids: [], actif: true },
  { id: "station_dips", nom: "Barres de dips (tour)", type: "Station", poids: [], actif: true },
  { id: "chaise_romaine", nom: "Chaise romaine (relevés de jambes, tour)", type: "Station", poids: [], actif: true },
  { id: "elastiques", nom: "Élastiques", type: "Accessoire", poids: [], actif: true },
  { id: "tapis", nom: "Tapis de sol", type: "Accessoire", poids: [], actif: true },
  { id: "banc_lombaires", nom: "Banc à lombaires", type: "Station", poids: [], actif: false },
] as const;

/** Version du matériel par défaut : sert à mettre à jour une seule fois les données déjà créées. */
export const VERSION_MATERIEL = "photo-2026-12-12";

const E = (
  id: string,
  nom: string,
  groupe: Groupe,
  materiel: string[],
  technique: string,
  o: Partial<Pick<Exercice, "secondaires" | "base" | "isometrique" | "difficulte" | "variantes">> = {},
): Exercice => ({
  id,
  nom,
  groupe,
  materiel,
  technique,
  secondaires: o.secondaires ?? [],
  base: o.base ?? false,
  isometrique: o.isometrique,
  difficulte: o.difficulte ?? 1,
  variantes: o.variantes ?? "",
});

export const EXERCICES: Exercice[] = [
  // Pectoraux
  E("dc_halteres", "Développé couché haltères", "pectoraux", ["halteres", "banc"], "Allongé sur le banc, omoplates serrées, descends les haltères au niveau de la poitrine puis pousse vers le haut sans claquer les coudes.", { base: true, secondaires: ["Triceps", "Épaules"], variantes: "Développé incliné (banc relevé)." }),
  E("dc_incline", "Développé incliné haltères", "pectoraux", ["halteres", "banc"], "Banc incliné à 30°. Pousse les haltères au-dessus du haut de la poitrine, descente contrôlée.", { base: true, secondaires: ["Épaules", "Triceps"], difficulte: 2 }),
  E("ecarte_halteres", "Écarté couché haltères", "pectoraux", ["halteres", "banc"], "Bras légèrement fléchis, ouvre en arc de cercle jusqu'à sentir l'étirement, puis referme.", { variantes: "Au sol sur le tapis pour limiter l'amplitude." }),
  E("dc_sol", "Développé au sol haltères", "pectoraux", ["halteres", "tapis"], "Allongé sur le tapis, pousse les haltères ; les coudes touchent le sol à chaque répétition.", { base: true, secondaires: ["Triceps"] }),
  E("pompes", "Pompes", "pectoraux", [], "Corps gainé en planche, mains un peu plus larges que les épaules, poitrine près du sol puis pousse.", { base: true, secondaires: ["Triceps", "Épaules"], variantes: "Sur les genoux (plus facile), pieds surélevés (plus difficile)." }),
  E("pompes_elastique", "Pompes avec élastique", "pectoraux", ["elastiques"], "Élastique passé dans le dos, tenu sous les mains : la résistance augmente en haut du mouvement.", { base: true, difficulte: 2 }),
  E("dc_barre", "Développé couché barre", "pectoraux", ["barre_longue", "banc", "supports_barre"], "Barre posée sur les supports, prise un peu plus large que les épaules. Descends la barre au bas des pectoraux, coudes à 45°, puis pousse. Seul, ne va jamais jusqu'à l'échec.", { base: true, secondaires: ["Triceps", "Épaules"], difficulte: 2 }),
  E("dips", "Dips aux barres", "pectoraux", ["station_dips"], "Bras tendus sur les barres, buste légèrement penché en avant, descends jusqu'à 90° aux coudes puis remonte.", { base: true, secondaires: ["Triceps", "Épaules"], difficulte: 2, variantes: "Élastique sous les genoux pour t'aider." }),
  // Dos
  E("rowing_halteres", "Rowing haltère un bras", "dos", ["halteres", "banc"], "Un genou et une main sur le banc, dos plat, tire l'haltère vers la hanche en serrant l'omoplate.", { base: true, secondaires: ["Biceps"] }),
  E("rowing_penche", "Rowing buste penché haltères", "dos", ["halteres"], "Buste penché à 45°, dos plat, tire les deux haltères vers le bas du ventre.", { base: true, secondaires: ["Biceps", "Lombaires"], difficulte: 2 }),
  E("tractions", "Tractions", "dos", ["barre_traction"], "Prise un peu plus large que les épaules, monte le menton au-dessus de la barre, descente lente.", { base: true, secondaires: ["Biceps"], difficulte: 3, variantes: "Négatives (descente lente) si tu débutes." }),
  E("rowing_barre", "Rowing barre", "dos", ["barre_longue"], "Buste penché à 45°, dos plat, tire la barre vers le nombril en serrant les omoplates.", { base: true, secondaires: ["Biceps", "Lombaires"], difficulte: 2 }),
  E("tractions_elastique", "Tractions assistées élastique", "dos", ["barre_traction", "elastiques"], "Élastique accroché à la barre, sous un pied ou un genou : il t'aide à monter. Prends un élastique moins fort quand ça devient facile.", { base: true, secondaires: ["Biceps"] }),
  E("tirage_elastique", "Tirage élastique", "dos", ["elastiques"], "Élastique fixé devant toi, tire vers la poitrine en serrant les omoplates.", { base: true, secondaires: ["Biceps"] }),
  E("extension_lombaire", "Extensions lombaires", "dos", ["banc_lombaires"], "Hanches calées sur le banc à lombaires, descends le buste dos plat puis remonte dans l'alignement.", { secondaires: ["Fessiers", "Ischios"] }),
  E("superman", "Superman", "dos", [], "Allongé sur le ventre, lève bras et jambes ensemble, tiens 2 s, redescends.", { secondaires: ["Lombaires"], variantes: "Alterner bras droit / jambe gauche." }),
  E("rowing_inverse_table", "Rowing inversé sous une table", "dos", [], "Allongé sous une table solide, tire ta poitrine vers le bord, corps gainé.", { base: true, secondaires: ["Biceps"], difficulte: 2 }),
  // Épaules
  E("dev_militaire", "Développé épaules haltères", "epaules", ["halteres"], "Assis ou debout, pousse les haltères au-dessus de la tête sans cambrer.", { base: true, secondaires: ["Triceps"] }),
  E("dev_militaire_barre", "Développé militaire barre", "epaules", ["barre_longue"], "Debout, barre devant les clavicules, gainage serré, pousse la barre au-dessus de la tête sans cambrer.", { base: true, secondaires: ["Triceps"], difficulte: 2 }),
  E("elevation_laterale", "Élévations latérales", "epaules", ["halteres"], "Bras légèrement fléchis, monte les haltères sur les côtés jusqu'à l'horizontale.", { variantes: "Avec élastique sous les pieds." }),
  E("oiseau", "Oiseau (arrière d'épaule)", "epaules", ["halteres"], "Buste penché, ouvre les bras sur les côtés en serrant les omoplates.", { secondaires: ["Haut du dos"] }),
  E("pike_pushup", "Pompes piquées", "epaules", [], "Fesses en l'air (V inversé), descends la tête vers le sol entre les mains puis pousse.", { base: true, secondaires: ["Triceps"], difficulte: 2 }),
  E("elevation_elastique", "Élévations latérales élastique", "epaules", ["elastiques"], "Élastique sous les pieds, monte les bras sur les côtés jusqu'à l'horizontale.", {}),
  // Biceps
  E("curl_halteres", "Curl haltères", "biceps", ["halteres"], "Coudes collés au corps, monte les haltères sans balancer le buste.", { variantes: "Alterné, ou en supination progressive." }),
  E("curl_barre", "Curl barre", "biceps", ["barre_longue"], "Debout, coudes collés au corps, monte la barre sans balancer le buste.", {}),
  E("curl_marteau", "Curl marteau", "biceps", ["halteres"], "Prise neutre (pouces vers le haut), monte sans bouger les coudes.", { secondaires: ["Avant-bras"] }),
  E("curl_elastique", "Curl élastique", "biceps", ["elastiques"], "Élastique sous les pieds, fléchis les coudes sans les décoller du corps.", {}),
  E("curl_serviette", "Curl isométrique serviette", "biceps", [], "Pied sur une serviette tenue à deux mains, tire vers le haut en résistant avec la jambe.", { isometrique: true, variantes: "Curl avec un sac à dos chargé." }),
  // Triceps
  E("extension_nuque", "Extension nuque haltère", "triceps", ["halteres"], "Haltère tenu à deux mains derrière la tête, tends les bras vers le plafond, coudes fixes.", {}),
  E("dips_triceps", "Dips triceps aux barres", "triceps", ["station_dips"], "Buste bien droit, coudes vers l'arrière : descends jusqu'à 90° puis remonte.", { base: true, secondaires: ["Pectoraux"], difficulte: 2 }),
  E("kickback", "Kickback haltère", "triceps", ["halteres", "banc"], "Appui sur le banc, coude collé au corps, tends le bras vers l'arrière.", {}),
  E("dips_banc", "Dips sur banc", "triceps", ["banc"], "Mains sur le bord du banc, descends les fesses en fléchissant les coudes puis remonte.", { base: true, secondaires: ["Pectoraux"], variantes: "Sur une chaise stable." }),
  E("pompes_serrees", "Pompes mains serrées", "triceps", [], "Mains sous les épaules, coudes le long du corps.", { base: true, secondaires: ["Pectoraux"], difficulte: 2 }),
  // Jambes
  E("squat_gobelet", "Squat gobelet", "jambes", ["halteres"], "Haltère tenu contre la poitrine, descends en gardant le dos droit et les talons au sol.", { base: true, secondaires: ["Fessiers"] }),
  E("squat_barre", "Squat barre", "jambes", ["barre_longue", "supports_barre"], "Barre sur le haut du dos (prise sur les supports), pieds largeur d'épaules, descends cuisses parallèles au sol, dos droit, remonte. Commence à vide pour apprendre le geste.", { base: true, secondaires: ["Fessiers", "Lombaires"], difficulte: 3 }),
  E("sdt_roumain_barre", "Soulevé de terre roumain barre", "jambes", ["barre_longue"], "Jambes presque tendues, fais glisser la barre le long des cuisses dos plat, remonte en poussant les hanches.", { base: true, secondaires: ["Ischios", "Fessiers", "Lombaires"], difficulte: 2 }),
  E("fentes_halteres", "Fentes haltères", "jambes", ["halteres"], "Grand pas en avant, genou arrière près du sol, pousse sur le talon avant pour revenir.", { base: true, secondaires: ["Fessiers"] }),
  E("sdt_roumain", "Soulevé de terre roumain haltères", "jambes", ["halteres"], "Jambes presque tendues, descends les haltères le long des cuisses dos plat, remonte en poussant les hanches.", { base: true, secondaires: ["Ischios", "Fessiers", "Lombaires"], difficulte: 2 }),
  E("split_squat_bulgare", "Squat bulgare", "jambes", ["banc"], "Pied arrière posé sur le banc, descends sur la jambe avant.", { base: true, secondaires: ["Fessiers"], difficulte: 2, variantes: "Avec haltères pour plus de charge." }),
  E("squat", "Squat au poids du corps", "jambes", [], "Pieds largeur d'épaules, descends comme pour t'asseoir, dos droit, remonte.", { base: true, secondaires: ["Fessiers"], variantes: "Squat sauté pour le cardio." }),
  E("fentes", "Fentes au poids du corps", "jambes", [], "Grand pas en avant, genou arrière près du sol, reviens.", { base: true, secondaires: ["Fessiers"] }),
  E("pont_fessier", "Pont fessier", "jambes", ["tapis"], "Allongé, pieds au sol, monte le bassin en serrant les fessiers.", { secondaires: ["Ischios"] }),
  E("mollets", "Extensions mollets", "jambes", [], "Sur une marche, monte sur la pointe des pieds puis descends lentement.", { variantes: "Sur une jambe ou avec haltères." }),
  // Abdominaux
  E("planche", "Planche", "abdominaux", [], "Sur les avant-bras, corps aligné de la tête aux talons, respire calmement.", { isometrique: true, variantes: "Planche latérale." }),
  E("crunch", "Crunch", "abdominaux", ["tapis"], "Allongé, genoux fléchis, enroule le haut du dos vers les genoux.", {}),
  E("releve_jambes", "Relevés de jambes", "abdominaux", ["tapis"], "Allongé, mains sous les fesses, monte les jambes tendues à la verticale, descends lentement.", { difficulte: 2 }),
  E("russian_twist", "Rotations russes", "abdominaux", ["tapis"], "Assis, buste incliné, pieds décollés si possible, tourne d'un côté à l'autre.", { variantes: "Avec un haltère." }),
  E("sit_up_chaise", "Relevés de buste au banc à lombaires", "abdominaux", ["banc_lombaires"], "Pieds calés, descends le buste jusqu'à l'horizontale puis remonte.", { difficulte: 2 }),
  E("releve_genoux_chaise", "Relevés de genoux à la chaise romaine", "abdominaux", ["chaise_romaine"], "Dos contre le coussin, avant-bras sur les appuis, monte les genoux vers la poitrine sans balancer, descends lentement.", { base: true, difficulte: 2, variantes: "Jambes tendues pour plus de difficulté." }),
  E("releve_jambes_suspendu", "Relevés de jambes suspendu", "abdominaux", ["barre_traction"], "Suspendu à la barre, monte les genoux (puis les jambes tendues) sans te balancer.", { difficulte: 3 }),
  E("mountain_climbers", "Mountain climbers", "abdominaux", [], "En position de pompe, ramène les genoux vers la poitrine en alternant, rythme soutenu.", { secondaires: ["Cardio"] }),
];

export const exerciceParId = new Map(EXERCICES.map((e) => [e.id, e]));

export const estFaisable = (e: Exercice, actifs: Set<string>) => e.materiel.every((m) => actifs.has(m));

/** Meilleure alternative faisable pour le même groupe (de préférence même type). */
export function alternative(e: Exercice, actifs: Set<string>, exclus: Set<string> = new Set()): Exercice | null {
  const candidats = EXERCICES.filter((x) => x.groupe === e.groupe && x.id !== e.id && !exclus.has(x.id) && estFaisable(x, actifs));
  candidats.sort(
    (a, b) =>
      Number(b.base === e.base) - Number(a.base === e.base) ||
      b.materiel.length - a.materiel.length ||
      Math.abs(a.difficulte - e.difficulte) - Math.abs(b.difficulte - e.difficulte),
  );
  return candidats[0] ?? null;
}
