import type { NextConfig } from "next";

/**
 * Level Up 2027 — configuration Next.js.
 *
 * `output: "export"` produit un site 100 % statique (dossier `out/`) :
 * aucun serveur à faire tourner, hébergeable gratuitement n'importe où
 * (Cloudflare Pages, Vercel, Netlify…). Toutes les données vivent dans
 * le navigateur (IndexedDB) ; la synchro Supabase se fera aussi côté client.
 */
const basePath = process.env.NEXT_PUBLIC_BASE_PATH || undefined;

const nextConfig: NextConfig = {
  output: "export",
  basePath,
  trailingSlash: true,
  images: { unoptimized: true },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
