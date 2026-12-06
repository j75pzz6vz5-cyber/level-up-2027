import type { MetadataRoute } from "next";

export const dynamic = "force-static";

/** Fiche d'installation de l'app (écran d'accueil iPhone, bureau Windows/Mac). */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Level Up 2027",
    short_name: "Level Up",
    description: "Ton assistant personnel de progression.",
    lang: "fr",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#090B10",
    theme_color: "#090B10",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
