// Petit serveur local pour tester la version finale (dossier out/) : npm run preview
// Ouvre ensuite http://localhost:4173
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { extname, join, normalize } from "node:path";

const RACINE = "out";
const PORT = Number(process.env.PORT ?? 4173);
const TYPES = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css",
  ".json": "application/json", ".webmanifest": "application/manifest+json", ".png": "image/png",
  ".svg": "image/svg+xml", ".ico": "image/x-icon", ".txt": "text/plain; charset=utf-8",
  ".woff2": "font/woff2", ".woff": "font/woff",
};

createServer(async (req, res) => {
  try {
    const chemin = decodeURIComponent(new URL(req.url, "http://x").pathname);
    let fichier = normalize(join(RACINE, chemin));
    if (!fichier.startsWith(RACINE)) throw new Error("interdit");
    if ((await stat(fichier).catch(() => null))?.isDirectory()) fichier = join(fichier, "index.html");
    const contenu = await readFile(fichier);
    res.writeHead(200, {
      "Content-Type": TYPES[extname(fichier)] ?? "application/octet-stream",
      "Cache-Control": fichier.endsWith("sw.js") ? "no-cache" : "public, max-age=0",
    });
    res.end(contenu);
  } catch {
    const page404 = await readFile(join(RACINE, "404.html")).catch(() => "Page introuvable");
    res.writeHead(404, { "Content-Type": "text/html; charset=utf-8" });
    res.end(page404);
  }
}).listen(PORT, () => console.log(`Level Up 2027 : http://localhost:${PORT}`));
