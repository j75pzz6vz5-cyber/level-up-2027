/**
 * Préfixe d'adresse quand l'app est servie dans un sous-dossier
 * (ex. GitHub Pages : https://compte.github.io/level-up-2027/).
 * Vide en local et chez Vercel / Cloudflare / Netlify.
 */
export const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

/** Ajoute le préfixe à un chemin absolu de fichier public (« /icons/… »). */
export const avecBase = (chemin: string) => `${BASE_PATH}${chemin}`;
