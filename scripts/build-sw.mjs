// Après `next build`, crée out/sw.js : le « service worker » qui garde une copie
// de toute l'application sur l'appareil pour qu'elle marche en mode avion.
// Il liste tous les fichiers générés et change de version à chaque build.
import { createHash } from "node:crypto";
import { readdir, readFile, writeFile } from "node:fs/promises";
import { join, relative, sep } from "node:path";

const OUT = "out";
const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

async function lister(dossier) {
  const res = [];
  for (const e of await readdir(dossier, { withFileTypes: true })) {
    const p = join(dossier, e.name);
    if (e.isDirectory()) res.push(...(await lister(p)));
    else res.push(p);
  }
  return res;
}

const fichiers = (await lister(OUT))
  .map((p) => relative(OUT, p).split(sep).join("/"))
  .filter((f) => f !== "sw.js" && !f.endsWith(".map") && f !== "404/index.html");

const hash = createHash("sha256");
for (const f of fichiers.sort()) hash.update(f).update(await readFile(join(OUT, f)));
const version = hash.digest("hex").slice(0, 12);

// « objectifs/index.html » est servi à l'adresse « /objectifs/ ».
const urls = fichiers.map((f) => BASE + "/" + f.replace(/(^|\/)index\.html$/, "$1"));

const sw = `// Généré automatiquement par scripts/build-sw.mjs — ne pas modifier.
const VERSION = ${JSON.stringify(version)};
const CACHE = "level-up-" + VERSION;
const FICHIERS = ${JSON.stringify(urls)};
const BASE = ${JSON.stringify(BASE)};

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE).then((c) => c.addAll(FICHIERS)).then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((cles) => Promise.all(cles.filter((k) => k.startsWith("level-up-") && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // ex. Supabase plus tard : jamais mis en cache ici

  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    let chemin = url.pathname;
    if (req.mode === "navigate" && !chemin.endsWith("/") && !chemin.includes(".")) chemin += "/";
    const trouve = await cache.match(chemin, { ignoreSearch: true });
    if (trouve) return trouve;
    try {
      return await fetch(req);
    } catch (e) {
      if (req.mode === "navigate") {
        const accueil = await cache.match(BASE + "/");
        if (accueil) return accueil;
      }
      throw e;
    }
  })());
});
`;

await writeFile(join(OUT, "sw.js"), sw);
console.log(`sw.js : ${urls.length} fichiers mis en cache (version ${version})`);
